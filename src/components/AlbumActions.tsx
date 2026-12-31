import { IconBookmark, IconCheck, IconHeart } from './Icons'

export type AlbumAction = 'like' | 'queue' | 'collection'

type Props = {
  liked: boolean
  queued: boolean
  collected: boolean
  onAction: (action: AlbumAction) => void
}

export function AlbumActions({ liked, queued, collected, onAction }: Props) {
  return (
    <div className="action-row" role="group" aria-label="Album actions">
      <button
        className={`action-btn${liked ? ' action-like' : ''}`}
        type="button"
        aria-pressed={liked}
        onClick={() => onAction('like')}
      >
        <IconHeart size={18} filled={liked} />
        <span>{liked ? 'Liked' : 'Like'}</span>
      </button>
      <button
        className={`action-btn${queued ? ' action-queue' : ''}`}
        type="button"
        aria-pressed={queued}
        onClick={() => onAction('queue')}
      >
        <IconBookmark size={18} filled={queued} />
        <span>{queued ? 'Queued' : 'Queue'}</span>
      </button>
      <button
        className={`action-btn action-wide${collected ? ' action-collection' : ''}`}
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