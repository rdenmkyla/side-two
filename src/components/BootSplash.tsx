import { useEffect, useState } from 'react'
import { BrandMark } from './Brand'

export function BootSplash() {
  const [leaving, setLeaving] = useState(false)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const reduce =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const leaveTimer = window.setTimeout(() => setLeaving(true), reduce ? 80 : 950)
    const hideTimer = window.setTimeout(() => setHidden(true), reduce ? 180 : 1320)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(hideTimer)
    }
  }, [])

  if (hidden) return null

  return (
    <div className={`boot-splash${leaving ? ' boot-splash-leave' : ''}`} aria-hidden="true">
      <div className="boot-splash-inner">
        <span className="boot-splash-ring" />
        <span className="boot-splash-mark">
          <BrandMark />
        </span>
        <span className="boot-splash-word">
          Side<span className="wordmark-dot">·</span>
          <span className="wordmark-two">Two</span>
        </span>
      </div>
      <p className="boot-splash-tag">Your taste, one layer deeper.</p>
    </div>
  )
}
