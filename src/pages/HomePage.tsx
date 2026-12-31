import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlbumDetailPage } from './AlbumDetailPage'
import { BestPage } from './BestPage'
import { ForYouPage } from './ForYouPage'
import { YouPage } from './YouPage'
import type { AlbumAction } from '../components/AlbumActionButtons'
import { Brand, BrandMark } from '../components/Brand'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { IconSparkle, IconTrophy, IconUser } from '../components/Icons'
import {
  emptyProfile,
  loadLibrary,
  readProfile,
  writeProfile,
  type LibraryAlbum,
  type LibraryData,
  type Profile,
} from '../lib/recommend'
import { haptic, showToast } from '../lib/toast'

type Tab = 'for-you' | 'best' | 'you'

type Props = {
  path: string
  onNavigate: (path: string) => void
  onBack: () => void
}

type ConfirmState = {
  title: string
  message?: string
  confirmLabel?: string
  tone?: 'default' | 'danger'
  onConfirm: () => void
}

const NAV_ITEMS: { id: Tab; path: string; label: string; icon: (active: boolean) => React.ReactNode }[] = [
  { id: 'for-you', path: '/', label: 'For You', icon: (active) => <IconSparkle size={18} className={active ? 'nav-active-icon' : ''} /> },
  { id: 'best', path: '/best', label: 'Best', icon: (active) => <IconTrophy size={18} className={active ? 'nav-active-icon' : ''} /> },
  { id: 'you', path: '/you', label: 'You', icon: (active) => <IconUser size={18} className={active ? 'nav-active-icon' : ''} /> },
]

function todayLabel(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(date)
  } catch {
    return ''
  }
}

export function HomePage({ path, onNavigate, onBack }: Props) {
  const [date] = useState(() => new Date())
  const [library, setLibrary] = useState<LibraryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [profile, setProfile] = useState<Profile>(() => readProfile())
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [onboardingGenres, setOnboardingGenres] = useState<string[]>([])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const [data] = await Promise.all([
          loadLibrary(),
          new Promise((resolve) => window.setTimeout(resolve, 450)),
        ])
        if (cancelled) return
        setLibrary(data)
      } catch {
        if (cancelled) return
        setError('Could not load the catalog. Check your connection and try again.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [retryTick])

  const updateProfile = useCallback((updater: (previous: Profile) => Profile) => {
    setProfile((previous) => {
      const next = updater(previous)
      writeProfile(next)
      return next
    })
  }, [])

  const albumId = path.startsWith('/album/') ? decodeURIComponent(path.slice('/album/'.length)) : null
  const activeAlbum = useMemo(
    () => (albumId && library ? library.byId.get(albumId) : undefined),
    [albumId, library],
  )
  const activeTab: Tab = path === '/best' ? 'best' : path === '/you' ? 'you' : 'for-you'

  const likedSet = useMemo(() => new Set(profile.liked), [profile.liked])
  const queueSet = useMemo(() => new Set(profile.queue), [profile.queue])
  const collectionSet = useMemo(() => new Set(profile.collection), [profile.collection])

  function applyAction(album: LibraryAlbum, action: AlbumAction) {
    updateProfile((previous) => {
      if (action === 'like') {
        const active = previous.liked.includes(album.id)
        return {
          ...previous,
          liked: active ? previous.liked.filter((id) => id !== album.id) : [...previous.liked, album.id],
          disliked: active ? previous.disliked : previous.disliked.filter((id) => id !== album.id),
          skipped: active ? previous.skipped : previous.skipped.filter((id) => id !== album.id),
        }
      }
      if (action === 'queue') {
        const active = previous.queue.includes(album.id)
        return {
          ...previous,
          queue: active ? previous.queue.filter((id) => id !== album.id) : [...previous.queue, album.id],
          disliked: active ? previous.disliked : previous.disliked.filter((id) => id !== album.id),
          skipped: active ? previous.skipped : previous.skipped.filter((id) => id !== album.id),
        }
      }
      const active = previous.collection.includes(album.id)
      return {
        ...previous,
        collection: active ? previous.collection.filter((id) => id !== album.id) : [...previous.collection, album.id],
        queue: active ? previous.queue : previous.queue.filter((id) => id !== album.id),
        disliked: active ? previous.disliked : previous.disliked.filter((id) => id !== album.id),
        skipped: active ? previous.skipped : previous.skipped.filter((id) => id !== album.id),
      }
    })
  }

  function requestAction(album: LibraryAlbum, action: AlbumAction) {
    haptic(6)
    const active =
      action === 'like' ? likedSet.has(album.id) : action === 'queue' ? queueSet.has(album.id) : collectionSet.has(album.id)
    const label = action === 'like' ? 'Liked' : action === 'queue' ? 'Queue' : 'Collection'
    const title = active
      ? action === 'like'
        ? 'Remove from Liked Albums?'
        : action === 'queue'
          ? 'Remove from Queue?'
          : 'Remove from Collection?'
      : action === 'like'
        ? 'Like This Album?'
        : action === 'queue'
          ? 'Add to Queue?'
          : 'Add to Collection?'
    const message = active
      ? `"${album.title}" by ${album.artist} will be removed from ${label.toLowerCase()}.`
      : action === 'collection'
        ? `Mark "${album.title}" by ${album.artist} as listened and add it to your collection?`
        : action === 'queue'
          ? `Add "${album.title}" by ${album.artist} to your queue to listen later?`
          : `Add "${album.title}" by ${album.artist} to your liked albums for better recommendations?`
    setConfirm({
      title,
      message,
      confirmLabel: 'Confirm',
      tone: active ? 'danger' : 'default',
      onConfirm: () => {
        setConfirm(null)
        applyAction(album, action)
        haptic(6)
        const verb = active ? 'Removed from' : action === 'collection' ? 'Added to' : 'Added to'
        const noun = action === 'like' ? 'Liked' : action === 'queue' ? 'Queue' : 'Collection'
        showToast(`${verb} ${noun}`)
      },
    })
  }

  function requestReset() {
    haptic(6)
    setConfirm({
      title: 'Reset Taste and History?',
      message: 'This will clear your selected genres, liked albums, queue, and collection.',
      confirmLabel: 'Reset',
      tone: 'danger',
      onConfirm: () => {
        setConfirm(null)
        updateProfile(() => emptyProfile())
        setOnboardingGenres([])
        showToast('Profile reset')
      },
    })
  }

  function finishOnboarding(genres: string[], target: string) {
    haptic(6)
    updateProfile((previous) => ({ ...previous, genres, onboarded: true }))
    setOnboardingGenres([])
    onNavigate(target)
  }

  function updateGenres(genres: string[]) {
    updateProfile((previous) => ({ ...previous, genres }))
    haptic(6)
    showToast('Genres updated')
  }

  function openAlbum(album: LibraryAlbum) {
    haptic(6)
    onNavigate(`/album/${encodeURIComponent(album.id)}`)
  }

  const confirmDialog = confirm ? (
    <ConfirmDialog
      title={confirm.title}
      message={confirm.message}
      confirmLabel={confirm.confirmLabel}
      tone={confirm.tone}
      onConfirm={confirm.onConfirm}
      onCancel={() => setConfirm(null)}
    />
  ) : null

  if (loading) {
    return (
      <div className="boot-screen" role="status" aria-label="Loading Side Two">
        <div className="boot-mark">
          <BrandMark />
        </div>
        <div className="boot-wordmark">Side Two</div>
        <p className="boot-tagline">Curating your next listen</p>
        <div className="boot-bar" aria-hidden="true">
          <span />
        </div>
      </div>
    )
  }

  if (error || !library) {
    return (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main">
          <div className="empty" role="alert">
            <h1 className="empty-title">Unable to Load Catalog</h1>
            <p className="empty-text">{error ?? 'The catalog could not be loaded.'}</p>
            <button className="btn btn-primary" type="button" onClick={() => setRetryTick((value) => value + 1)}>
              Try Again
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (albumId) {
    if (!activeAlbum) {
      return (
        <div className="shell">
          <header className="topbar">
            <button className="icon-btn" type="button" onClick={onBack} aria-label="Back">
              Back
            </button>
            <Brand />
          </header>
          <main className="main">
            <div className="empty">
              <h1 className="empty-title">Album Not Found</h1>
              <p className="empty-text">This album is no longer available in the catalog.</p>
              <button className="btn btn-primary" type="button" onClick={onBack}>
                Go Back
              </button>
            </div>
          </main>
          {confirmDialog}
        </div>
      )
    }
    return (
      <>
        <AlbumDetailPage
          album={activeAlbum}
          liked={likedSet.has(activeAlbum.id)}
          queued={queueSet.has(activeAlbum.id)}
          collected={collectionSet.has(activeAlbum.id)}
          onAction={(action) => requestAction(activeAlbum, action)}
          onBack={onBack}
        />
        {confirmDialog}
      </>
    )
  }

  if (!profile.onboarded) {
    const selectedGenres = onboardingGenres
    return (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main onboarding-main">
          <section className="page-section onboarding" aria-labelledby="onboarding-title">
            <div className="page-head">
              <div>
                <p className="eyebrow">Welcome to Side Two</p>
                <h1 className="page-title" id="onboarding-title">
                  What music do you listen to?
                </h1>
              </div>
            </div>
            <p className="muted">
              Choose the genres you enjoy most. Your recommendations will adapt as you like, queue, and collect albums.
            </p>
            <div className="chip-wrap onboarding-chips">
              {library.genres.map((genre) => {
                const active = selectedGenres.includes(genre)
                return (
                  <button
                    key={genre}
                    className={`chip${active ? ' chip-active' : ''}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      haptic(4)
                      setOnboardingGenres((current) =>
                        current.includes(genre) ? current.filter((item) => item !== genre) : [...current, genre],
                      )
                    }}
                  >
                    {genre}
                  </button>
                )
              })}
            </div>
            <div className="onboarding-actions">
              <button
                className="btn btn-primary btn-block"
                type="button"
                onClick={() => finishOnboarding(selectedGenres, '/')}
              >
                Confirm and Continue
              </button>
              <button className="btn btn-secondary btn-block" type="button" onClick={() => finishOnboarding([], '/best')}>
                Skip for Now
              </button>
            </div>
          </section>
        </main>
      </div>
    )
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        <span className="today-date">{todayLabel(date)}</span>
      </header>

      <main className="main page-main">
        {activeTab === 'for-you' && (
          <ForYouPage
            library={library}
            profile={profile}
            date={date}
            onOpenAlbum={openAlbum}
            onAction={requestAction}
          />
        )}
        {activeTab === 'best' && (
          <BestPage library={library} profile={profile} date={date} onOpenAlbum={openAlbum} />
        )}
        {activeTab === 'you' && (
          <YouPage
            library={library}
            profile={profile}
            onUpdateGenres={updateGenres}
            onAction={requestAction}
            onRequestReset={requestReset}
            onOpenAlbum={openAlbum}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              className={`nav-item${active ? ' nav-item-active' : ''}`}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(item.path)}
            >
              {item.icon(active)}
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {confirmDialog}
    </div>
  )
}