import { IconNote, IconStack } from './Icons'

export type Route = 'today' | 'collection'

type Props = {
  active: Route
  onNavigate: (route: Route) => void
}

export function BottomNav({ active, onNavigate }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <button
        className={`nav-item${active === 'today' ? ' nav-item-active' : ''}`}
        type="button"
        aria-current={active === 'today' ? 'page' : undefined}
        onClick={() => onNavigate('today')}
      >
        <IconNote size={18} />
        <span>For You</span>
      </button>
      <button
        className={`nav-item${active === 'collection' ? ' nav-item-active' : ''}`}
        type="button"
        aria-current={active === 'collection' ? 'page' : undefined}
        onClick={() => onNavigate('collection')}
      >
        <IconStack size={18} />
        <span>Collection</span>
      </button>
    </nav>
  )
}