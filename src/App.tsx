import { useCallback, useState } from 'react'
import { CallbackPage } from './pages/CallbackPage'
import { HomePage } from './pages/HomePage'

export default function App() {
  const [path, setPath] = useState(() => window.location.pathname)

  const goHome = useCallback(() => {
    window.history.replaceState({}, '', '/')
    setPath('/')
  }, [])

  if (path === '/callback') {
    return <CallbackPage onDone={goHome} />
  }

  return <HomePage />
}
