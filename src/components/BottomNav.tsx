import { IconSparkle, IconTrophy, IconUser } from './Icons'

export type Tab = 'for-you' | 'best' | 'you'

type Props = {
  active: Tab
  onNavigate: (tab: Tab) => void
}

const ITEMS: { id: Tab; label: string; icon: (active: boolean) => React.ReactNode }[] = [
  { id: 'for-you', label: 'For You', icon: (active) => <IconSparkle size={17} className={active ? 'nav-active' : ''} /> },
  { id: 'best', label: 'Best', icon: (active) => <IconTrophy size={17} className={active ? 'nav-active' : ''} /> },
  { id: 'you', label: 'You', icon: (active) => <IconUser size={17} className={active ? 'nav-active' : ''} /> },
]

export function BottomNav({ active, onNavigate }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {ITEMS.map((item) => {
        const isActive = active === item.id
        return (
          <button
            key={item.id}
            className={`nav-item${isActive ? ' nav-item-active' : ''}`}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            {item.icon(isActive)}
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}