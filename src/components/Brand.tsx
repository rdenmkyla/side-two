export function BrandMark() {
  return (
    <svg className="brand-mark" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <defs>
        <linearGradient id="brand-vinyl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f25c9f" />
          <stop offset="1" stopColor="#7c5cf6" />
        </linearGradient>
        <path id="brand-arc" d="M 5.2 15 A 9.8 9.8 0 0 1 24.8 15" />
      </defs>
      <circle cx="15" cy="15" r="14" fill="#111115" />
      <circle cx="15" cy="15" r="10.8" fill="none" stroke="#2b2b32" strokeWidth="0.8" />
      <circle cx="15" cy="15" r="8.5" fill="none" stroke="#2b2b32" strokeWidth="0.7" />
      <circle cx="15" cy="15" r="5.1" fill="url(#brand-vinyl)" />
      <circle cx="15" cy="15" r="1.45" fill="#ffffff" />
      <text fill="#ffffff" fontSize="2.35" fontWeight="800" letterSpacing="0.24">
        <textPath href="#brand-arc" startOffset="50%" textAnchor="middle">SIDE TWO</textPath>
      </text>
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