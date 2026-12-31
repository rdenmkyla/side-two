import { useState } from 'react'
import { IconNote } from './Icons'

type Props = {
  coverUrl: string | null | undefined
  title: string
  className?: string
  width?: number
  height?: number
  iconSize?: number
  eager?: boolean
}

export function CoverArt({ coverUrl, title, className = '', width = 96, height = 96, iconSize = 24, eager = false }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  if (!coverUrl || failedUrl === coverUrl) {
    return (
      <span className={`${className} cover-fallback`.trim()} aria-hidden="true">
        <IconNote size={iconSize} />
      </span>
    )
  }
  return (
    <img
      className={className}
      src={coverUrl}
      alt={`Sampul ${title}`}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setFailedUrl(coverUrl)}
    />
  )
}