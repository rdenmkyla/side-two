import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Brand } from '../components/Brand'
import { AlbumSheet } from '../components/AlbumSheet'
import { CoverArt } from '../components/CoverArt'
import {
  IconChevronRight,
  IconHeart,
  IconSearch,
  IconSparkle,
  IconThumbDown,
  IconTrophy,
  IconUser,
} from '../components/Icons'
import { formatDate } from '../lib/catalog'
import {
  bestMatches,
  buildTaste,
  emptyProfile,
  hasTaste,
  loadLibrary,
  normalizeText,
  readProfile,
  reasonFor,
  recommendAlbums,
  writeProfile,
  type LibraryAlbum,
  type LibraryData,
  type Profile,
  type ScoredAlbum,
} from '../lib/recommend'
import { haptic, showToast } from '../lib/toast'
import { useOverlayBack } from '../lib/useBack'

type Tab = 'for-you' | 'best' | 'profile'

const TABS: { id: Tab; label: string; icon: (active: boolean) => React.ReactNode }[] = [
  { id: 'for-you', label: 'Untukmu', icon: (active) => <IconSparkle size={18} className={active ? 'nav-active-icon' : ''} /> },
  { id: 'best', label: 'Terbaik', icon: (active) => <IconTrophy size={18} className={active ? 'nav-active-icon' : ''} /> },
  { id: 'profile', label: 'Selera', icon: (active) => <IconUser size={18} className={active ? 'nav-active-icon' : ''} /> },
]

type Props = {
  tab: Tab
  onTab: (tab: Tab) => void
}

function AlbumCard({
  item,
  onOpen,
  onLike,
  onDislike,
  onHide,
  liked,
  disliked,
}: {
  item: ScoredAlbum
  onOpen: () => void
  onLike: () => void
  onDislike: () => void
  onHide: () => void
  liked: boolean
  disliked: boolean
}) {
  const { album } = item
  const meta = [album.year, album.kind === 'ep' ? 'EP' : 'Album', album.genres.slice(0, 2).join(', ')]
    .filter(Boolean)
    .join(' \u00b7 ')
  return (
    <li className="rec-card">
      <button className="rec-main" type="button" onClick={onOpen} aria-label={`Buka ${album.title} oleh ${album.artist}`}>
        <CoverArt
          coverUrl={album.coverUrl}
          title={album.title}
          className="rec-cover"
          width={96}
          height={96}
        />
        <span className="rec-body">
          {album.bestRank ? <span className="rec-rank">#{album.bestRank} Terbaik</span> : null}
          <span className="rec-title">{album.title}</span>
          <span className="rec-artist">{album.artist}</span>
          <span className="rec-meta">{meta}</span>
          <span className="rec-reason">{item.reason}</span>
        </span>
      </button>
      <div className="rec-actions">
        <button
          className={`rec-action${liked ? ' rec-action-like' : ''}`}
          type="button"
          onClick={onLike}
          aria-pressed={liked}
          aria-label={liked ? `Batal suka ${album.title}` : `Suka ${album.title}`}
          title="Suka"
        >
          <IconHeart size={18} filled={liked} />
          <span>Suka</span>
        </button>
        <button
          className={`rec-action${disliked ? ' rec-action-dislike' : ''}`}
          type="button"
          onClick={onDislike}
          aria-pressed={disliked}
          aria-label={disliked ? `Batal tidak suka ${album.title}` : `Tidak suka ${album.title}`}
          title="Tidak suka"
        >
          <IconThumbDown size={18} filled={disliked} />
          <span>Tidak</span>
        </button>
        <button className="rec-action" type="button" onClick={onHide} aria-label={`Sembunyikan ${album.title}`}>
          <IconChevronRight size={18} />
          <span>Sembunyi</span>
        </button>
      </div>
    </li>
  )
}

function AlbumGrid({
  items,
  onOpen,
  emptyTitle,
  emptyText,
}: {
  items: ScoredAlbum[]
  onOpen: (album: LibraryAlbum) => void
  emptyTitle: string
  emptyText: string
}) {
  if (items.length === 0) {
    return (
      <div className="empty">
        <h2 className="empty-title">{emptyTitle}</h2>
        <p className="empty-text">{emptyText}</p>
      </div>
    )
  }
  return (
    <ul className="rec-grid">
      {items.map((item) => (
        <li key={item.album.id}>
          <button
            className="rec-tile"
            type="button"
            onClick={() => onOpen(item.album)}
            aria-label={`Buka ${item.album.title} oleh ${item.album.artist}`}
          >
            <CoverArt coverUrl={item.album.coverUrl} title={item.album.title} className="rec-tile-cover" width={160} height={160} />
            {item.album.bestRank ? <span className="rec-tile-rank">#{item.album.bestRank}</span> : null}
            <span className="rec-tile-title">{item.album.title}</span>
            <span className="rec-tile-artist">{item.album.artist}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function HomePage({ tab, onTab }: Props) {
  const [date] = useState(() => new Date())
  const [library, setLibrary] = useState<LibraryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [profile, setProfile] = useState<Profile>(() => readProfile())
  const [openAlbum, setOpenAlbum] = useState<LibraryAlbum | null>(null)
  const [artistQuery, setArtistQuery] = useState('')
  const [genreQuery, setGenreQuery] = useState('')
  const [bestVisible, setBestVisible] = useState(60)
  const artistInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const data = await loadLibrary()
        if (cancelled) return
        setLibrary(data)
      } catch {
        if (cancelled) return
        setError('Katalog belum bisa dimuat. Periksa koneksi lalu coba lagi.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [retryTick])

  const saveProfile = useCallback((next: Profile) => {
    setProfile(next)
    writeProfile(next)
  }, [])

  const forYou = useMemo(
    () => (library ? recommendAlbums(library, profile, date, 12) : []),
    [library, profile, date],
  )
  const best = useMemo(
    () => (library ? bestMatches(library, profile, date) : []),
    [library, profile, date],
  )

  const likedSet = useMemo(() => new Set(profile.liked), [profile.liked])
  const dislikedSet = useMemo(() => new Set(profile.disliked), [profile.disliked])
  const chosenGenreSet = useMemo(() => new Set(profile.genres), [profile.genres])

  function toggleLike(album: LibraryAlbum) {
    haptic(6)
    const liked = likedSet.has(album.id)
    const next: Profile = {
      ...profile,
      liked: liked ? profile.liked.filter((id) => id !== album.id) : [...profile.liked, album.id],
      disliked: profile.disliked.filter((id) => id !== album.id),
      skipped: profile.skipped.filter((id) => id !== album.id),
    }
    saveProfile(next)
    if (!liked) showToast(`Disukai: ${album.title}`)
  }

  function toggleDislike(album: LibraryAlbum) {
    haptic(6)
    const disliked = dislikedSet.has(album.id)
    const next: Profile = {
      ...profile,
      disliked: disliked ? profile.disliked.filter((id) => id !== album.id) : [...profile.disliked, album.id],
      liked: profile.liked.filter((id) => id !== album.id),
      skipped: profile.skipped.filter((id) => id !== album.id),
    }
    saveProfile(next)
    if (!disliked) showToast(`Tidak disukai: ${album.title}`)
  }

  function hideAlbum(album: LibraryAlbum) {
    haptic(6)
    if (profile.skipped.includes(album.id)) return
    saveProfile({ ...profile, skipped: [...profile.skipped, album.id] })
    showToast('Disembunyikan dari rekomendasi')
  }

  function toggleArtist(name: string) {
    haptic(6)
    const key = normalizeText(name)
    const exists = profile.artists.some((item) => normalizeText(item) === key)
    saveProfile({
      ...profile,
      artists: exists ? profile.artists.filter((item) => normalizeText(item) !== key) : [...profile.artists, name],
    })
  }

  function toggleGenre(name: string) {
    haptic(6)
    saveProfile({
      ...profile,
      genres: chosenGenreSet.has(name) ? profile.genres.filter((item) => item !== name) : [...profile.genres, name],
    })
  }

  function removeLiked(id: string) {
    saveProfile({ ...profile, liked: profile.liked.filter((item) => item !== id) })
  }

  function resetProfile() {
    haptic(6)
    saveProfile(emptyProfile())
    showToast('Selera direset')
  }

  function finishOnboarding(target: Tab = 'for-you') {
    saveProfile({ ...profile, onboarded: true })
    haptic(8)
    onTab(target)
  }

  const closeAlbum = useCallback(() => setOpenAlbum(null), [])
  const requestAlbumBack = useOverlayBack(Boolean(openAlbum), closeAlbum)

  const onboarding = !profile.onboarded
  const artistSuggestions = useMemo(() => {
    if (!library) return []
    const query = normalizeText(artistQuery)
    const chosen = new Set(profile.artists.map((name) => normalizeText(name)))
    const pool = library.topArtists.filter((item) => !chosen.has(normalizeText(item.name)))
    const filtered = query
      ? pool.filter((item) => normalizeText(item.name).includes(query))
      : pool
    return filtered.slice(0, 12)
  }, [library, artistQuery, profile.artists])
  const genreSuggestions = useMemo(() => {
    if (!library) return []
    const query = normalizeText(genreQuery)
    return library.genres
      .filter((genre) => !chosenGenreSet.has(genre))
      .filter((genre) => (query ? normalizeText(genre).includes(query) : true))
      .slice(0, 18)
  }, [library, genreQuery, chosenGenreSet])
  const sheetReason = useMemo(() => {
    if (!openAlbum || !library) return undefined
    return reasonFor(openAlbum, buildTaste(profile, library.byId))
  }, [openAlbum, library, profile])
  const likedAlbums = useMemo(
    () => (library ? profile.liked.map((id) => library.byId.get(id)).filter((album): album is LibraryAlbum => Boolean(album)) : []),
    [library, profile.liked],
  )

  const todayLabel = formatDate(date)

  if (loading) {
    return (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main scroll-main" aria-busy="true">
          <div className="skeleton home-skeleton-hero" />
          <div className="skeleton home-skeleton-line" />
          <div className="rec-grid">
            {[0, 1, 2, 3].map((item) => (
              <div className="skeleton rec-tile-skeleton" key={item} />
            ))}
          </div>
        </main>
      </div>
    )
  }

  if (error || !library) {
    return (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main scroll-main">
          <div className="empty" role="alert">
            <h1 className="empty-title">Katalog belum termuat</h1>
            <p className="empty-text">{error ?? 'Katalog belum bisa dimuat.'}</p>
            <button className="btn btn-primary" type="button" onClick={() => setRetryTick((n) => n + 1)}>
              Coba lagi
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (onboarding) {
    return (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main scroll-main">
          <section className="onboarding" aria-labelledby="onboarding-title">
            <p className="eyebrow">Mulai dari sini</p>
            <h1 className="page-title" id="onboarding-title">
              Musik apa yang kamu dengar?
            </h1>
            <p className="muted">
              Pilih genre atau artis yang kamu suka. Rekomendasi dan 500 album terbaik akan disesuaikan dengan seleramu.
            </p>

            <div className="pick-section">
              <h2 className="section-title">Genre</h2>
              <div className="chip-wrap">
                {library.genres.map((genre) => {
                  const active = chosenGenreSet.has(genre)
                  return (
                    <button
                      key={genre}
                      className={`chip${active ? ' chip-active' : ''}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleGenre(genre)}
                    >
                      {genre}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="pick-section">
              <h2 className="section-title">Artis</h2>
              <div className="search-box">
                <IconUser size={18} />
                <input
                  ref={artistInputRef}
                  className="search-input"
                  type="search"
                  value={artistQuery}
                  onChange={(event) => setArtistQuery(event.target.value)}
                  placeholder="Cari artis yang kamu dengar"
                  aria-label="Cari artis"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              {profile.artists.length > 0 && (
                <div className="chip-wrap">
                  {profile.artists.map((artist) => (
                    <button key={artist} className="chip chip-active" type="button" onClick={() => toggleArtist(artist)}>
                      {artist} &times;
                    </button>
                  ))}
                </div>
              )}
              <div className="chip-wrap">
                {artistSuggestions.map((item) => (
                  <button key={item.name} className="chip" type="button" onClick={() => toggleArtist(item.name)}>
                    {item.name}
                  </button>
                ))}
                {artistSuggestions.length === 0 && <p className="muted">Artis tidak ditemukan. Coba nama lain.</p>}
              </div>
            </div>

            <button className="btn btn-primary btn-block onboarding-go" type="button" onClick={() => finishOnboarding('for-you')}>
              Lihat rekomendasi
            </button>
            <button className="btn btn-secondary btn-block" type="button" onClick={() => finishOnboarding('best')}>
              Lewati dulu, lihat album terbaik
            </button>
          </section>
        </main>
      </div>
    )
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        <span className="today-date">{todayLabel}</span>
      </header>

      <main className="main scroll-main">
        {tab === 'for-you' && (
          <section className="home-section" aria-labelledby="for-you-title">
            <div className="today-head">
              <p className="eyebrow">Berdasarkan musik yang kamu dengar</p>
              <h1 className="page-title" id="for-you-title">
                Untukmu
              </h1>
              {hasTaste(profile) ? (
                <p className="muted">
                  {profile.genres.length + profile.artists.length > 0
                    ? [profile.genres.slice(0, 3).join(', '), profile.artists.slice(0, 3).join(', ')].filter(Boolean).join(' \u00b7 ')
                    : `${profile.liked.length} album disukai`}
                </p>
              ) : (
                <p className="muted">Pilih genre dan artis di tab Selera supaya rekomendasi makin pas.</p>
              )}
            </div>
            {forYou.length === 0 ? (
              <div className="empty">
                <h2 className="empty-title">Belum ada rekomendasi baru</h2>
                <p className="empty-text">Semua kandidat sudah kamu tandai. Reset selera atau pilih album lain di tab Terbaik.</p>
              </div>
            ) : (
              <ul className="rec-list">
                {forYou.map((item) => (
                  <AlbumCard
                    key={item.album.id}
                    item={item}
                    liked={likedSet.has(item.album.id)}
                    disliked={dislikedSet.has(item.album.id)}
                    onOpen={() => setOpenAlbum(item.album)}
                    onLike={() => toggleLike(item.album)}
                    onDislike={() => toggleDislike(item.album)}
                    onHide={() => hideAlbum(item.album)}
                  />
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === 'best' && (
          <section className="home-section" aria-labelledby="best-title">
            <div className="today-head">
              <p className="eyebrow">500 album terbaik</p>
              <h1 className="page-title" id="best-title">
                Terbaik yang pernah ada
              </h1>
              <p className="muted">
                {hasTaste(profile)
                  ? 'Diurutkan sesuai seleramu dari daftar 500 album terbaik.'
                  : `${library.bestSource}. Pilih genre dan artis di tab Selera untuk urutan yang lebih personal.`}
              </p>
            </div>
            <AlbumGrid
              items={best.slice(0, bestVisible)}
              onOpen={setOpenAlbum}
              emptyTitle="Belum ada album terbaik"
              emptyText="Data daftar terbaik belum termuat."
            />
            {best.length > bestVisible && (
              <button className="btn btn-secondary btn-block" type="button" onClick={() => setBestVisible((value) => value + 60)}>
                Tampilkan 60 lagi
              </button>
            )}
          </section>
        )}

        {tab === 'profile' && (
          <section className="home-section" aria-labelledby="profile-title">
            <div className="today-head">
              <p className="eyebrow">Selera kamu</p>
              <h1 className="page-title" id="profile-title">
                Selera
              </h1>
              <p className="muted">Makin sering kamu suka atau tidak suka, makin pas rekomendasinya.</p>
            </div>

            <div className="pick-section">
              <h2 className="section-title">Genre yang kamu suka</h2>
              {profile.genres.length > 0 && (
                <div className="chip-wrap">
                  {profile.genres.map((genre) => (
                    <button key={genre} className="chip chip-active" type="button" onClick={() => toggleGenre(genre)}>
                      {genre} &times;
                    </button>
                  ))}
                </div>
              )}
              <div className="search-box">
                <IconSearch size={18} />
                <input
                  className="search-input"
                  type="search"
                  value={genreQuery}
                  onChange={(event) => setGenreQuery(event.target.value)}
                  placeholder="Cari genre"
                  aria-label="Cari genre"
                  autoComplete="off"
                />
              </div>
              <div className="chip-wrap">
                {genreSuggestions.map((genre) => (
                  <button key={genre} className="chip" type="button" onClick={() => toggleGenre(genre)}>
                    {genre}
                  </button>
                ))}
              </div>
            </div>

            <div className="pick-section">
              <h2 className="section-title">Artis yang kamu dengar</h2>
              {profile.artists.length > 0 && (
                <div className="chip-wrap">
                  {profile.artists.map((artist) => (
                    <button key={artist} className="chip chip-active" type="button" onClick={() => toggleArtist(artist)}>
                      {artist} &times;
                    </button>
                  ))}
                </div>
              )}
              <div className="search-box">
                <IconUser size={18} />
                <input
                  className="search-input"
                  type="search"
                  value={artistQuery}
                  onChange={(event) => setArtistQuery(event.target.value)}
                  placeholder="Cari artis"
                  aria-label="Cari artis"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <div className="chip-wrap">
                {artistSuggestions.map((item) => (
                  <button key={item.name} className="chip" type="button" onClick={() => toggleArtist(item.name)}>
                    {item.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="pick-section">
              <h2 className="section-title">Album yang kamu suka ({likedAlbums.length})</h2>
              {likedAlbums.length === 0 ? (
                <p className="muted">Tandai Suka pada album di tab Untukmu atau Terbaik.</p>
              ) : (
                <ul className="liked-list">
                  {likedAlbums.map((album) => (
                    <li className="liked-row" key={album.id}>
                      <CoverArt coverUrl={album.coverUrl} title={album.title} className="liked-cover" width={48} height={48} />
                      <span className="liked-body">
                        <span className="liked-title">{album.title}</span>
                        <span className="liked-artist">{album.artist}</span>
                      </span>
                      <button
                        className="liked-remove"
                        type="button"
                        onClick={() => removeLiked(album.id)}
                        aria-label={`Hapus ${album.title} dari album disukai`}
                      >
                        &times;
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button className="btn btn-secondary btn-block" type="button" onClick={resetProfile}>
              Reset selera
            </button>
          </section>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navigasi utama">
        {TABS.map((item) => {
          const active = tab === item.id
          return (
            <button
              key={item.id}
              className={`nav-item${active ? ' nav-item-active' : ''}`}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                haptic(6)
                onTab(item.id)
              }}
            >
              {item.icon(active)}
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {openAlbum && (
        <AlbumSheet
          album={openAlbum}
          reason={sheetReason}
          liked={likedSet.has(openAlbum.id)}
          disliked={dislikedSet.has(openAlbum.id)}
          onClose={requestAlbumBack}
          onLike={() => toggleLike(openAlbum)}
          onDislike={() => toggleDislike(openAlbum)}
        />
      )}
    </div>
  )
}

