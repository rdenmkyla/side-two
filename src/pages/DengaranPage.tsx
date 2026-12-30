import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconBookmark, IconCheck, IconNote, IconRefresh } from '../components/Icons'
import { getArtistTopAlbums, getSimilarArtists, type DeezerAlbum } from '../lib/deezer'
import { deezerToCatalog, matchToSpotify, withSearchLink, type AlbumSource, type CatalogAlbum } from '../lib/catalog'
import { getTopArtists } from '../lib/spotifyApi'
import { AuthError, hasStoredSession, startLogin } from '../lib/spotifyAuth'
import {
  forgetSavedAlbum,
  readLibrary,
  readSavedItems,
  rememberSavedAlbum,
  toggleHeard,
  toggleSaved,
  type LibraryState,
} from '../lib/storage'

function describeError(err: unknown): string {
  if (err instanceof AuthError) return err.message
  return 'Terjadi kesalahan. Coba lagi.'
}

function isExpired(err: unknown): boolean {
  return err instanceof AuthError && (err.code === 'NOT_LOGGED_IN' || err.code === 'SESSION_EXPIRED' || err.code === 'FORBIDDEN')
}

function reasonForArtist(artist: string): string {
  return `Karena kamu memutar ${artist}.`
}

export function DengaranPage() {
  const [loggedIn] = useState(() => hasStoredSession())
  const [library, setLibrary] = useState<LibraryState>(() => readLibrary())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [artists, setArtists] = useState<string[]>([])
  const [artistsLoading, setArtistsLoading] = useState(loggedIn)
  const [seedOffset, setSeedOffset] = useState(0)
  const [cards, setCards] = useState<AlbumSource[]>([])
  const [loading, setLoading] = useState(loggedIn)
  const [error, setError] = useState<string | null>(null)
  const [queues, setQueues] = useState<Record<string, CatalogAlbum[]>>({})
  const seqRef = useRef(0)

  const savedIds = useMemo(() => new Set(savedItems.map((item) => item.id)), [savedItems])
  const heardSet = useMemo(() => new Set(library.heard), [library.heard])

  const refreshLibrary = useCallback(() => {
    setLibrary(readLibrary())
    setSavedItems(readSavedItems())
  }, [])

  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false
    ;(async () => {
      try {
        const top = await getTopArtists(10)
        if (cancelled) return
        setArtists(top.map((artist) => artist.name))
      } catch (err) {
        if (cancelled) return
        if (isExpired(err)) setError(describeError(err))
        setArtists([])
      } finally {
        if (!cancelled) setArtistsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loggedIn])

  const loadListening = useCallback(async (artistNames: string[], offset: number) => {
    if (artistNames.length === 0) {
      setCards([])
      setLoading(false)
      return
    }
    const seq = seqRef.current + 1
    seqRef.current = seq
    setLoading(true)
    setError(null)
    try {
      const rotated = [...artistNames.slice(offset), ...artistNames.slice(0, offset)]
      const seeds = rotated.slice(0, 4)
      const groups = await Promise.all(
        seeds.map(async (artist) => {
          try {
            const similar = await getSimilarArtists(artist)
            const albumLists = await Promise.all(
              similar.slice(0, 2).map(async (item) => {
                try {
                  const albums = await getArtistTopAlbums({ id: item.id, name: item.name })
                  return albums.slice(0, 3).map((album) => ({ ...album, artist: album.artist || item.name }))
                } catch {
                  return []
                }
              }),
            )
            const flat = albumLists.flat()
            const unique: DeezerAlbum[] = []
            const seen = new Set<string>()
            for (const album of flat) {
              const key = `${album.id || album.title}|${album.artist}`
              if (seen.has(key)) continue
              seen.add(key)
              unique.push(album)
            }
            const matched = await Promise.all(unique.slice(0, 5).map((album) => matchToSpotify(album)))
            const catalogs: CatalogAlbum[] = []
            unique.slice(0, 5).forEach((album, index) => {
              catalogs.push(matched[index] ?? withSearchLink(deezerToCatalog(album)))
            })
            return { artist, catalogs }
          } catch {
            return { artist, catalogs: [] as CatalogAlbum[] }
          }
        }),
      )
      if (seqRef.current !== seq) return
      const lib = readLibrary()
      const excluded = new Set([...lib.heard, ...lib.disliked])
      const used = new Set<string>()
      const nextCards: AlbumSource[] = []
      const nextQueues: Record<string, CatalogAlbum[]> = {}
      for (const group of groups) {
        const reason = reasonForArtist(group.artist)
        const fresh = group.catalogs.filter((album) => {
          if (excluded.has(album.id) || used.has(album.id)) return false
          if (album.spotifyId && (excluded.has(album.spotifyId) || used.has(album.spotifyId))) return false
          return true
        })
        if (fresh.length === 0) continue
        nextCards.push({ album: fresh[0], reason })
        used.add(fresh[0].id)
        if (fresh[0].spotifyId) used.add(fresh[0].spotifyId)
        nextQueues[reason] = fresh.slice(1)
      }
      setQueues(nextQueues)
      setCards(nextCards)
    } catch (err) {
      if (seqRef.current !== seq) return
      setError(isExpired(err) ? describeError(err) : 'Rekomendasi dari dengaran belum bisa dimuat.')
      setCards([])
    } finally {
      if (seqRef.current === seq) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!loggedIn || artistsLoading || artists.length === 0) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadListening(artists, seedOffset)
    })
    return () => {
      active = false
    }
  }, [loggedIn, artistsLoading, artists, seedOffset, loadListening])

  function handleSave(album: CatalogAlbum) {
    const wasSaved = savedIds.has(album.id)
    toggleSaved(album.id)
    if (wasSaved) forgetSavedAlbum(album.id)
    else rememberSavedAlbum(album)
    refreshLibrary()
  }

  function handleHeard(album: CatalogAlbum) {
    toggleHeard(album.id)
    refreshLibrary()
  }

  function openAlbum(album: CatalogAlbum) {
    if (!heardSet.has(album.id)) {
      toggleHeard(album.id)
      refreshLibrary()
    }
  }

  function swapCard(index: number) {
    const card = cards[index]
    if (!card) return
    const next = queues[card.reason]?.[0]
    if (!next) return
    setQueues((prev) => ({ ...prev, [card.reason]: (prev[card.reason] ?? []).slice(1) }))
    setCards((current) => current.map((item, idx) => (idx === index ? { album: next, reason: card.reason } : item)))
  }

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(describeError(err))
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
      </header>

      <main className="main dengaran">
        <section className="dengaran-head">
          <div>
            <p className="eyebrow">Dari Spotify</p>
            <h1 className="page-title page-title-left">Dari dengaranmu</h1>
            <p className="lead">
              Album dan EP dari artis yang berdekatan dengan musisi yang kamu putar. Label di tiap kartu menunjukkan sumbernya.
            </p>
          </div>
          {loggedIn && (
            <button
              className="btn btn-secondary btn-small"
              type="button"
              onClick={() => setSeedOffset((offset) => (artists.length ? (offset + 1) % artists.length : 0))}
              disabled={loading || artists.length === 0}
            >
              Ganti sumber
            </button>
          )}
        </section>

        {!loggedIn ? (
          <div className="login-prompt">
            <p className="login-prompt-text">
              Masuk dengan Spotify untuk melihat album dan EP dari artis yang kamu putar.
            </p>
            <button className="btn btn-primary btn-small" type="button" onClick={() => void handleLogin()}>
              Masuk dengan Spotify
            </button>
            {loginError && (
              <p className="notice" role="alert">
                {loginError}
              </p>
            )}
          </div>
        ) : loading ? (
          <div className="listen-list" aria-busy="true">
            {[0, 1, 2].map((item) => (
              <div className="listen-card listen-card-skeleton" key={item}>
                <div className="skeleton listen-skeleton-cover" />
                <div className="listen-skeleton-lines">
                  <div className="skeleton card-skeleton-line" />
                  <div className="skeleton card-skeleton-line card-skeleton-line-short" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : cards.length === 0 ? (
          <div className="empty">
            <p className="empty-title">Belum ada album dari dengaranmu</p>
            <p className="empty-text">Coba ganti sumber atau cari musisi di halaman Jelajah.</p>
          </div>
        ) : (
          <div className="listen-list">
            {cards.map((source, index) => {
              const album = source.album
              const artistLine = album.artists.join(', ')
              const meta = [album.year, album.kind === 'ep' ? 'EP' : 'Album', album.genre].filter(Boolean).join(' · ')
              const href = album.spotifyUrl ?? `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${artistLine}`)}`
              const canSwap = (queues[source.reason]?.length ?? 0) > 0
              return (
                <article className="listen-card" key={`${source.reason}-${album.id}`}>
                  <div className="listen-cover-wrap">
                    {album.coverUrl ? (
                      <img className="album-cover" src={album.coverUrl} alt={`Sampul ${album.title} oleh ${artistLine}`} width={320} height={320} loading="lazy" />
                    ) : (
                      <div className="album-cover album-cover-empty" aria-hidden="true">
                        <IconNote size={24} />
                      </div>
                    )}
                  </div>
                  <div className="listen-body">
                    <p className="album-label">{source.reason}</p>
                    <h2 className="album-card-title listen-title">{album.title}</h2>
                    <p className="album-card-artist">{artistLine}</p>
                    <p className="album-card-meta">{meta}</p>
                  </div>
                  <div className="listen-actions">
                    <a
                      className="btn btn-primary btn-small listen-primary"
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => openAlbum(album)}
                    >
                      Buka Spotify
                      <IconArrowUpRight size={15} />
                    </a>
                    <button
                      className={`icon-btn${savedIds.has(album.id) ? ' icon-btn-active' : ''}`}
                      type="button"
                      onClick={() => handleSave(album)}
                      aria-pressed={savedIds.has(album.id)}
                      aria-label={savedIds.has(album.id) ? `Hapus ${album.title} dari koleksi` : `Simpan ${album.title}`}
                      title={savedIds.has(album.id) ? 'Tersimpan' : 'Simpan'}
                    >
                      <IconBookmark size={17} filled={savedIds.has(album.id)} />
                    </button>
                    <button
                      className={`icon-btn${heardSet.has(album.id) ? ' icon-btn-active' : ''}`}
                      type="button"
                      onClick={() => handleHeard(album)}
                      aria-pressed={heardSet.has(album.id)}
                      aria-label={heardSet.has(album.id) ? `${album.title} sudah didengar` : `Tandai ${album.title} sudah didengar`}
                      title="Sudah didengar"
                    >
                      <IconCheck size={17} />
                    </button>
                    <button
                      className="icon-btn"
                      type="button"
                      onClick={() => swapCard(index)}
                      disabled={!canSwap}
                      aria-label={`Ganti ${album.title}`}
                      title="Ganti"
                    >
                      <IconRefresh size={17} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
