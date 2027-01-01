import { Brand } from './Brand'

export function BootScreen({ leaving }: { leaving: boolean }) {
  return (
    <div className={`boot-screen${leaving ? ' boot-leave' : ''}`} aria-hidden="true">
      <div className="boot-inner">
        <Brand />
        <p className="boot-tagline">One album at a time.</p>
        <div className="boot-progress">
          <span />
        </div>
      </div>
    </div>
  )
}