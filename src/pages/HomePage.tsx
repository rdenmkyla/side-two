import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlbumCard } from '../components/AlbumCard'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconRefresh } from '../components/Icons'
import { CURATED_ALBUMS, curatedAlbumAt } from '../data/curated'
import { getArtistTopAlbums, getSimilarArtists, lookupAlbum, type DeezerAlbum } from '../lib/deezer'
import { matchToSpotify, withSearchLink, deezerToCatalog, type AlbumSource, type CatalogAlbum } from '../lib/catalog'
import { getTopArtists } from '../lib/spotifyApi'
import { hasStoredSession, isSpotifyConfigured, startLogin, AuthError } from '../lib/spotifyAuth'
import {
  readLibrary,
  readSavedItems,
  rememberSavedAlbum,
  forgetSavedAlbum,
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

function toDeezerLike(album: DeezerAlbum): DeezerAlbum {
  return album
}

function reasonForArtist(artist: string): string {
  return `Karena kamu memutar ${artist}.`
}

type HomeProps = { onOpenExplore: () => void }

export function HomePage({ onOpenExplore }: HomeProps) {
  const [loggedIn] = useState(() => hasStoredSession())
  const [library, setLibrary] = useState<LibraryState>(() => readLibrary())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [dailyOffset, setDailyOffset] = useState(0)
  const [dailyAlbum, setDailyAlbum] = useState<CatalogAlbum | null>(null)
  const [dailyLoading, setDailyLoading] = useState(true)
  const [dailyError, setDailyError] = useState<string | null>(null)
  const [fromListening, setFromListening] = useState<AlbumSource[]>([])
  const listeningQueues = useRef<Record<string, CatalogAlbum[]>>({})
  const [listeningLoading, setListeningLoading] = useState(loggedIn)
  const [listeningError, setListeningError] = useState<string | null>(null)
  const [artists, setArtists] = useState<string[]>([])
  const [listeningSeedOffset, setListeningSeedOffset] = useState(0)
  const listeningSeq = useRef(0)
  const [artistsLoading, setArtistsLoading] = useState(loggedIn)

  const dateLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
    } catch {
      return ''
    }
  }, [])

  const refreshLibrary = useCallback(() => {
    setLibrary(readLibrary())
    setSavedItems(readSavedItems())
  }, [])

  const loadDaily = useCallback(async (offset: number) => {
    setDailyLoading(true)
    setDailyError(null)
    const curated = curatedAlbumAt(offset)
    try {
      const found = await lookupAlbum(curated.title, curated.artist)
      const matched = await matchToSpotify(found)
      const catalog = matched ?? withSearchLink(deezerToCatalog(found))
      setDailyAlbum(catalog)
    } catch {
      setDailyError('Best Album of All Time belum bisa dimuat. Coba lagi.')
      setDailyAlbum(null)
    } finally {
      setDailyLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadDaily(dailyOffset)
    })
    return () => {
      active = false
    }
  }, [dailyOffset, loadDaily])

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
        if (isExpired(err)) {
          setListeningError(describeError(err))
        }
        setArtists([])
      } finally {
        if (!cancelled) setArtistsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loggedIn])

  const loadListening = useCallback(
    async (artistNames: string[], seedOffset: number) => {
      if (artistNames.length === 0) {
        setFromListening([])
        setListeningLoading(false)
        return
      }
      const seq = listeningSeq.current + 1
      listeningSeq.current = seq
      setListeningLoading(true)
      setListeningError(null)
      try {
        const rotated = [...artistNames.slice(seedOffset), ...artistNames.slice(0, seedOffset)]
        const seeds = rotated.slice(0, 3)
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
              const matched = await Promise.all(unique.slice(0, 5).map((album) => matchToSpotify(toDeezerLike(album))))
              const catalogs: CatalogAlbum[] = []
              unique.slice(0, 5).forEach((album, index) => {
                const catalog = matched[index] ?? withSearchLink(deezerToCatalog(album))
                catalogs.push(catalog)
              })
              return { artist, catalogs }
            } catch {
              return { artist, catalogs: [] as CatalogAlbum[] }
            }
          }),
        )
        if (listeningSeq.current !== seq) return
        const lib = readLibrary()
        const excluded = new Set([...lib.heard, ...lib.disliked])
        const used = new Set<string>()
        const cards: AlbumSource[] = []
        const queues: Record<string, CatalogAlbum[]> = {}
        for (const group of groups) {
          const reason = reasonForArtist(group.artist)
          const fresh = group.catalogs.filter((album) => {
            if (excluded.has(album.id) || used.has(album.id)) return false
            if (album.spotifyId && (excluded.has(album.spotifyId) || used.has(album.spotifyId))) return false
            return true
          })
          if (fresh.length === 0) continue
          const first = fresh[0]
          cards.push({ album: first, reason })
          used.add(first.id)
          if (first.spotifyId) used.add(first.spotifyId)
          queues[reason] = fresh.slice(1)
        }
        listeningQueues.current = queues
        setFromListening(cards)
      } catch (err) {
        if (listeningSeq.current !== seq) return
        if (isExpired(err)) setListeningError(describeError(err))
        else setListeningError('Rekomendasi dari dengaran belum bisa dimuat.')
        setFromListening([])
      } finally {
        if (listeningSeq.current === seq) setListeningLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    if (!loggedIn || artistsLoading || artists.length === 0) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadListening(artists, listeningSeedOffset)
    })
    return () => {
      active = false
    }
  }, [loggedIn, artistsLoading, artists, listeningSeedOffset, loadListening])

  const savedIds = useMemo(() => new Set(savedItems.map((item) => item.id)), [savedItems])
  const heardSet = useMemo(() => new Set(library.heard), [library.heard])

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

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(describeError(err))
    }
  }

  function nextDaily() {
    setDailyOffset((offset) => (offset + 1) % CURATED_ALBUMS.length)
  }

  function nextListening() {
    if (artists.length === 0) return
    setListeningSeedOffset((offset) => (offset + 1) % artists.length)
  }

  function swapListening(index: number) {
    setFromListening((current) => {
      const card = current[index]
      if (!card) return current
      const queue = listeningQueues.current[card.reason]
      const next = queue?.shift()
      if (!next) return current
      return current.map((item, idx) => (idx === index ? { album: next, reason: card.reason } : item))
    })
  }

  function openAlbum(album: CatalogAlbum) {
    if (!heardSet.has(album.id)) {
      toggleHeard(album.id)
      refreshLibrary()
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        {!loggedIn && (
          <button className="topbar-link" type="button" onClick={() => void handleLogin()}>
            Masuk
          </button>
        )}
      </header>

      <main className="main feed">
        <section className="feed-section" aria-labelledby="daily-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">Rolling Stone 500</p>
              <h2 className="section-title" id="daily-title">
                Best Album of All Time
              </h2>
            </div>
            <p className="section-date">{dateLabel}</p>
          </div>
          {dailyLoading ? (
            <div className="daily-skeleton" aria-busy="true">
              <div className="skeleton daily-skeleton-cover" />
              <div className="skeleton daily-skeleton-line" />
            </div>
          ) : dailyError ? (
            <p className="notice" role="alert">
              {dailyError}
            </p>
          ) : dailyAlbum ? (
            <div className="daily">
              <div className="daily-cover-wrap">
                {dailyAlbum.coverUrl ? (
                  <img
                    className="daily-cover"
                    src={dailyAlbum.coverUrl}
                    alt={`Sampul ${dailyAlbum.title} oleh ${dailyAlbum.artists.join(', ')}`}
                    width={480}
                    height={480}
                  />
                ) : (
                  <div className="daily-cover daily-cover-empty" aria-hidden="true" />
                )}
              </div>
              <div className="daily-body">
                <p className="eyebrow">Peringkat teratas</p>
                <h3 className="daily-title">{dailyAlbum.title}</h3>
                <p className="daily-artist">{dailyAlbum.artists.join(', ')}</p>
                <p className="daily-meta">
                  {[dailyAlbum.year, dailyAlbum.kind === 'ep' ? 'EP' : 'Album', dailyAlbum.genre].filter(Boolean).join(' · ')}
                </p>
                <div className="daily-actions">
                  <a
                    className="btn btn-primary"
                    href={dailyAlbum.spotifyUrl ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => openAlbum(dailyAlbum)}
                  >
                    Buka Spotify
                    <IconArrowUpRight size={16} />
                  </a>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={() => handleSave(dailyAlbum)}
                  >
                    {savedIds.has(dailyAlbum.id) ? 'Tersimpan' : 'Simpan'}
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => handleHeard(dailyAlbum)}>
                    {heardSet.has(dailyAlbum.id) ? 'Sudah didengar' : 'Tandai didengar'}
                  </button>
                  <button className="icon-btn icon-btn-outline" type="button" onClick={nextDaily} aria-label="Ganti album pilihan kurasi" title="Ganti album">
                    <IconRefresh size={17} />
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        <section className="feed-section" aria-labelledby="listening-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">Dari Spotify</p>
              <h2 className="section-title" id="listening-title">
                Dari dengaranmu
              </h2>
            </div>
            {loggedIn && (
              <button className="text-btn" type="button" onClick={nextListening} disabled={listeningLoading || artists.length === 0}>
                Ganti sumber
              </button>
            )}
          </div>

          {!loggedIn ? (
            <div className="login-prompt">
              <p className="login-prompt-text">
                Masuk dengan Spotify untuk melihat album dari artis yang kamu putar.
              </p>
              <button className="btn btn-secondary btn-small" type="button" onClick={() => void handleLogin()}>
                Masuk dengan Spotify
              </button>
              {loginError && (
                <p className="notice" role="alert">
                  {loginError}
                </p>
              )}
              {!isSpotifyConfigured() && (
                <p className="hint">VITE_SPOTIFY_CLIENT_ID belum diatur.</p>
              )}
            </div>
          ) : listeningLoading ? (
            <div className="card-grid" aria-busy="true">
              {[0, 1, 2].map((item) => (
                <div className="card-skeleton" key={item}>
                  <div className="skeleton card-skeleton-cover" />
                  <div className="skeleton card-skeleton-line" />
                  <div className="skeleton card-skeleton-line card-skeleton-line-short" />
                </div>
              ))}
            </div>
          ) : listeningError ? (
            <p className="notice" role="alert">
              {listeningError}
            </p>
          ) : fromListening.length === 0 ? (
            <p className="muted">Belum ada rekomendasi dari dengaranmu. Coba ubah sumber atau buka Jelajah.</p>
          ) : (
            <div className="card-grid">
              {fromListening.map((source) => (
                <AlbumCard
                  key={`${source.reason}-${source.album.id}`}
                  album={source.album}
                  reason={source.reason}
                  saved={savedIds.has(source.album.id)}
                  heard={heardSet.has(source.album.id)}
                  onSave={() => handleSave(source.album)}
                  onHeard={() => handleHeard(source.album)}
                  onOpen={() => openAlbum(source.album)}
                  onChange={() => swapListening(fromListening.indexOf(source))}
                />
              ))}
            </div>
          )}
        </section>

        <section className="feed-section feed-explore" aria-labelledby="explore-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">Jelajah</p>
              <h2 className="section-title" id="explore-title">
                Cari musisi
              </h2>
            </div>
          </div>
          <button className="explore-link" type="button" onClick={onOpenExplore}>
            <span>
              <strong>Jelajah</strong>
              <br />
              Cari musisi dan lihat album/EP serta musisi berdekatan.
            </span>
            <IconArrowUpRight size={18} />
          </button>
        </section>
      </main>
    </div>
  )
}
