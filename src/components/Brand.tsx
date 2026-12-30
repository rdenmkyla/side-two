export function BrandMark() {
  return (
    <svg className="brand-mark" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#101012" />
      <circle cx="16" cy="16" r="11.6" fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="0.9" />
      <circle cx="16" cy="16" r="8.6" fill="none" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="0.8" />
      <circle cx="16" cy="16" r="6.2" fill="#f25c9f" />
      <text
        x="16"
        y="19.1"
        textAnchor="middle"
        fontFamily="'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        fontSize="9"
        fontWeight="800"
        fill="#ffffff"
      >
        2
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
