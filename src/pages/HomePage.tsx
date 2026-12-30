import { useCallback, useEffect, useMemo, useState } from 'react'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconBookmark, IconCheck, IconRefresh } from '../components/Icons'
import { CURATED_ALBUMS, curatedAlbumAt } from '../data/curated'
import { lookupAlbum } from '../lib/deezer'
import { deezerToCatalog, matchToSpotify, withSearchLink, type CatalogAlbum } from '../lib/catalog'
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

type HomeProps = {
  onOpenExplore: () => void
  onOpenListening: () => void
}

export function HomePage({ onOpenExplore, onOpenListening }: HomeProps) {
  const [loggedIn] = useState(() => hasStoredSession())
  const [library, setLibrary] = useState<LibraryState>(() => readLibrary())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [dailyOffset, setDailyOffset] = useState(0)
  const [dailyAlbum, setDailyAlbum] = useState<CatalogAlbum | null>(null)
  const [dailyLoading, setDailyLoading] = useState(true)
  const [dailyError, setDailyError] = useState<string | null>(null)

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
      setDailyAlbum(matched ?? withSearchLink(deezerToCatalog(found)))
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

  function openAlbum(album: CatalogAlbum) {
    if (!heardSet.has(album.id)) {
      toggleHeard(album.id)
      refreshLibrary()
    }
  }

  function nextDaily() {
    setDailyOffset((offset) => (offset + 1) % CURATED_ALBUMS.length)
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
        {!loggedIn && (
          <button className="topbar-link" type="button" onClick={() => void handleLogin()}>
            Masuk
          </button>
        )}
      </header>

      <main className="main feed">
        {loginError && (
          <p className="notice" role="alert">
            {loginError}
          </p>
        )}
        <section className="feed-section" aria-labelledby="daily-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">Rolling Stone 500</p>
              <h1 className="section-title section-title-lg" id="daily-title">
                Best Album of All Time
              </h1>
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
                <h2 className="daily-title">{dailyAlbum.title}</h2>
                <p className="daily-artist">{dailyAlbum.artists.join(', ')}</p>
                <p className="daily-meta">
                  {[dailyAlbum.year, dailyAlbum.kind === 'ep' ? 'EP' : 'Album', dailyAlbum.genre].filter(Boolean).join(' · ')}
                </p>
                <div className="daily-actions">
                  <a
                    className="btn btn-primary daily-primary"
                    href={dailyAlbum.spotifyUrl ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => openAlbum(dailyAlbum)}
                  >
                    Buka Spotify
                    <IconArrowUpRight size={16} />
                  </a>
                  <div className="daily-tools">
                    <button
                      className={`icon-btn${savedIds.has(dailyAlbum.id) ? ' icon-btn-active' : ''}`}
                      type="button"
                      onClick={() => handleSave(dailyAlbum)}
                      aria-pressed={savedIds.has(dailyAlbum.id)}
                      aria-label={savedIds.has(dailyAlbum.id) ? `Hapus ${dailyAlbum.title} dari koleksi` : `Simpan ${dailyAlbum.title}`}
                      title={savedIds.has(dailyAlbum.id) ? 'Tersimpan' : 'Simpan'}
                    >
                      <IconBookmark size={18} filled={savedIds.has(dailyAlbum.id)} />
                    </button>
                    <button
                      className={`icon-btn${heardSet.has(dailyAlbum.id) ? ' icon-btn-active' : ''}`}
                      type="button"
                      onClick={() => handleHeard(dailyAlbum)}
                      aria-pressed={heardSet.has(dailyAlbum.id)}
                      aria-label={heardSet.has(dailyAlbum.id) ? `${dailyAlbum.title} sudah didengar` : `Tandai ${dailyAlbum.title} sudah didengar`}
                      title="Sudah didengar"
                    >
                      <IconCheck size={18} />
                    </button>
                    <button
                      className="icon-btn"
                      type="button"
                      onClick={nextDaily}
                      aria-label="Ganti album pilihan kurasi"
                      title="Ganti album"
                    >
                      <IconRefresh size={18} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        <section className="feed-section" aria-labelledby="listening-link-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">Dari Spotify</p>
              <h2 className="section-title" id="listening-link-title">
                Dari dengaranmu
              </h2>
            </div>
          </div>
          <button className="explore-link" type="button" onClick={onOpenListening}>
            <span>
              <strong>Album dari artis yang kamu putar</strong>
              <br />
              Buka halaman khusus untuk melihat album/EP dan sumbernya.
            </span>
            <IconArrowUpRight size={18} />
          </button>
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
