import { IconBookmark, IconCheck, IconHeart } from './Icons'

export type AlbumAction = 'like' | 'queue' | 'collection'

type Props = {
  liked: boolean
  queued: boolean
  collected: boolean
  onAction: (action: AlbumAction) => void
  compact?: boolean
}

export function AlbumActionButtons({ liked, queued, collected, onAction, compact = false }: Props) {
  return (
    <div className={`action-row${compact ? ' action-row-compact' : ''}`} role="group" aria-label="Album actions">
      <button
        className={`action-btn${liked ? ' action-btn-like' : ''}`}
        type="button"
        aria-pressed={liked}
        onClick={() => onAction('like')}
      >
        <IconHeart size={18} filled={liked} />
        <span>{liked ? 'Liked' : 'Like'}</span>
      </button>
      <button
        className={`action-btn${queued ? ' action-btn-queue' : ''}`}
        type="button"
        aria-pressed={queued}
        onClick={() => onAction('queue')}
      >
        <IconBookmark size={18} filled={queued} />
        <span>{queued ? 'Queued' : 'Queue'}</span>
      </button>
      <button
        className={`action-btn action-btn-wide${collected ? ' action-btn-collection' : ''}`}
        type="button"
        aria-pressed={collected}
        onClick={() => onAction('collection')}
      >
        <IconCheck size={18} />
        <span>{collected ? 'In Collection' : 'Add to Collection'}</span>
      </button>
    </div>
  )
}