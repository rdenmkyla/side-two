export function BrandMark() {
  return (
    <svg className="brand-mark" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="brand-vinyl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f25c9f" />
          <stop offset="1" stopColor="#7c5cf6" />
        </linearGradient>
        <path id="brand-arc" d="M 5.6 16 A 10.4 10.4 0 0 1 26.4 16" />
      </defs>
      <circle cx="16" cy="16" r="15" fill="#111115" />
      <circle cx="16" cy="16" r="11.4" fill="none" stroke="#2b2b32" strokeWidth="0.8" />
      <circle cx="16" cy="16" r="8.8" fill="none" stroke="#2b2b32" strokeWidth="0.7" />
      <circle cx="16" cy="16" r="5.6" fill="url(#brand-vinyl)" />
      <circle cx="16" cy="16" r="1.6" fill="#ffffff" />
      <text fill="#ffffff" fontSize="2.6" fontWeight="800" letterSpacing="0.16" fontFamily="'Plus Jakarta Sans', sans-serif">
        <textPath href="#brand-arc" startOffset="50%" textAnchor="middle">SIDE TWO</textPath>
      </text>
      <circle
        cx="16"
        cy="16"
        r="14.7"
        fill="none"
        stroke="#8b5cf6"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeDasharray="7 20"
        transform="rotate(-80 16 16)"
      />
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
