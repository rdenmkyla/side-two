import { useCallback, useEffect, useState } from 'react'
import { CallbackPage } from './pages/CallbackPage'
import { CollectionPage } from './pages/CollectionPage'
import { HomePage } from './pages/HomePage'

export default function App() {
  const [path, setPath] = useState(() => window.location.pathname)

  useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname)
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const goHome = useCallback(() => {
    window.history.replaceState({}, '', '/')
    setPath('/')
  }, [])

  const openCollection = useCallback(() => {
    window.history.pushState({}, '', '/koleksi')
    setPath('/koleksi')
  }, [])

  const backHome = useCallback(() => {
    window.history.replaceState({}, '', '/')
    setPath('/')
  }, [])

  if (path === '/callback') {
    return <CallbackPage onDone={goHome} />
  }

  if (path === '/koleksi') {
    return <CollectionPage onBack={backHome} />
  }

  return <HomePage onOpenCollection={openCollection} />
}