import { useCallback, useEffect, useState } from 'react'
import { Navbar } from './components/Navbar'
import { CallbackPage } from './pages/CallbackPage'
import { CollectionPage } from './pages/CollectionPage'
import { DengaranPage } from './pages/DengaranPage'
import { ExplorePage } from './pages/ExplorePage'
import { HomePage } from './pages/HomePage'

type Page = 'home' | 'dengaran' | 'explore' | 'collection'

function pageFromPath(path: string): Page | 'callback' {
  if (path === '/callback') return 'callback'
  if (path === '/dengaran') return 'dengaran'
  if (path === '/jelajah' || path === '/explore') return 'explore'
  if (path === '/koleksi') return 'collection'
  return 'home'
}

function pathForPage(page: Page): string {
  if (page === 'dengaran') return '/dengaran'
  if (page === 'explore') return '/jelajah'
  if (page === 'collection') return '/koleksi'
  return '/'
}

export default function App() {
  const [path, setPath] = useState(() => window.location.pathname)

  useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigate = useCallback((page: Page) => {
    const next = pathForPage(page)
    window.history.pushState({}, '', next)
    setPath(next)
    window.scrollTo({ top: 0 })
  }, [])

  const goHome = useCallback(() => {
    window.history.replaceState({}, '', '/')
    setPath('/')
  }, [])

  if (path === '/callback') {
    return <CallbackPage onDone={goHome} />
  }

  const current = pageFromPath(path)
  const active: Page = current === 'callback' ? 'home' : current

  return (
    <div className="app-shell" data-page={active}>
      {active === 'home' && (
        <HomePage onOpenExplore={() => navigate('explore')} onOpenListening={() => navigate('dengaran')} />
      )}
      {active === 'dengaran' && <DengaranPage />}
      {active === 'explore' && <ExplorePage />}
      {active === 'collection' && <CollectionPage onBack={() => navigate('home')} />}
      <Navbar page={active} onNavigate={navigate} />
    </div>
  )
}
