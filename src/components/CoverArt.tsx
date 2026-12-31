import { useState } from 'react'
import { IconNote } from './Icons'

type Props = {
  src: string | null | undefined
  title: string
  className?: string
  iconSize?: number
  eager?: boolean
}

export function CoverArt({ src, title, className = '', iconSize = 22, eager = false }: Props) {
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null)
  if (!src || brokenSrc === src) {
    return (
      <span className={`${className} cover-fallback`.trim()} aria-hidden="true">
        <IconNote size={iconSize} />
      </span>
    )
  }
  return (
    <img
      className={className}
      src={src}
      alt={`Cover of ${title}`}
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setBrokenSrc(src)}
    />
  )
}