export type Page = 'home' | 'rekomendasi' | 'explore' | 'collection' | 'callback'

import { IconHeadphones, IconHome, IconSearch, IconStack } from './Icons'

type Props = {
  page: Page
  onNavigate: (page: Exclude<Page, 'callback'>) => void
}

const ITEMS: { id: Exclude<Page, 'callback'>; label: string; icon: (active: boolean) => React.ReactNode }[] = [
  { id: 'home', label: 'Beranda', icon: (active) => <IconHome size={20} className={active ? 'nav-active-icon' : ''} /> },
  { id: 'rekomendasi', label: 'Rekomendasi', icon: (active) => <IconHeadphones size={20} className={active ? 'nav-active-icon' : ''} /> },
  { id: 'explore', label: 'Jelajah', icon: (active) => <IconSearch size={20} className={active ? 'nav-active-icon' : ''} /> },
  { id: 'collection', label: 'Koleksi', icon: (active) => <IconStack size={20} className={active ? 'nav-active-icon' : ''} /> },
]

export function Navbar({ page, onNavigate }: Props) {
  return (
    <nav className="navbar" aria-label="Navigasi utama">
      {ITEMS.map((item) => {
        const active = page === item.id
        return (
          <button
            key={item.id}
            className={`nav-item${active ? ' nav-item-active' : ''}`}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            {item.icon(active)}
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
