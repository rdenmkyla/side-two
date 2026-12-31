import { useState } from 'react'
import { haptic } from '../lib/toast'
import type { LibraryData } from '../lib/library'

type Props = {
  library: LibraryData
  onConfirm: (genres: string[]) => void
  onSkip: () => void
}

export function OnboardingPage({ library, onConfirm, onSkip }: Props) {
  const [selected, setSelected] = useState<string[]>([])

  function toggle(genre: string) {
    haptic(4)
    setSelected((current) => (current.includes(genre) ? current.filter((item) => item !== genre) : [...current, genre]))
  }

  return (
    <section className="onboarding" aria-labelledby="onboarding-title">
      <div className="onboarding-head">
        <p className="eyebrow">Welcome to Side Two</p>
        <h1 className="page-title" id="onboarding-title">
          What do you listen to?
        </h1>
        <p className="muted">Pick the genres you enjoy most. You can change them anytime in You. Your picks adapt as you like, queue, and collect albums.</p>
      </div>
      <div className="chip-box" role="group" aria-label="Genres">
        {library.genres.map((genre) => {
          const active = selected.includes(genre)
          return (
            <button
              key={genre}
              className={`chip${active ? ' chip-active' : ''}`}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(genre)}
            >
              {genre}
            </button>
          )
        })}
      </div>
      <div className="onboarding-actions">
        <button className="btn btn-primary btn-block" type="button" onClick={() => onConfirm(selected)}>
          Confirm and Continue
        </button>
        <button className="btn btn-ghost btn-block" type="button" onClick={onSkip}>
          Skip for Now
        </button>
      </div>
    </section>
  )
}