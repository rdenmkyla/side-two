export function BrandMark() {
  return (
    <svg className="brand-mark" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <defs>
        <linearGradient id="brand-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f25c9f" />
          <stop offset="1" stopColor="#7c5cf6" />
        </linearGradient>
      </defs>
      <rect width="34" height="34" rx="11" fill="url(#brand-grad)" />
      <circle cx="17" cy="17" r="10.5" fill="#ffffff" />
      <circle cx="17" cy="17" r="7.6" fill="none" stroke="#7c5cf6" strokeWidth="1.1" opacity="0.45" />
      <circle cx="17" cy="17" r="5" fill="none" stroke="#7c5cf6" strokeWidth="1.1" opacity="0.35" />
      <circle cx="17" cy="17" r="2.6" fill="#101012" />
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
