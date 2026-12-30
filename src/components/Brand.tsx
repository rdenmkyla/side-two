export function BrandMark() {
  return (
    <svg className="brand-mark" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <defs>
        <linearGradient id="brand-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f25c9f" />
          <stop offset="1" stopColor="#7c5cf6" />
        </linearGradient>
      </defs>
      <rect width="28" height="28" rx="9" fill="url(#brand-grad)" />
      <circle cx="14" cy="14" r="7" fill="#ffffff" />
      <circle cx="14" cy="14" r="4.2" fill="none" stroke="#e86aa8" strokeWidth="1.1" opacity="0.75" />
      <circle cx="14" cy="14" r="1.7" fill="#2b1e5c" />
    </svg>
  )
}

export function Brand() {
  return (
    <span className="brand">
      <BrandMark />
      <span className="wordmark">Side Two</span>
    </span>
  )
}