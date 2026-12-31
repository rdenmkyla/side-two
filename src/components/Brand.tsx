export function BrandMark() {
  return (
    <svg className="brand-mark" width="26" height="26" viewBox="0 0 512 512" aria-hidden="true">
      <circle cx="256" cy="276" r="176" fill="#14233b" />
      <circle cx="256" cy="256" r="176" fill="#27446b" stroke="#8aa9cc" strokeOpacity="0.32" strokeWidth="10" />
      <circle cx="256" cy="256" r="132" fill="none" stroke="#41618c" strokeWidth="12" />
      <circle cx="256" cy="264" r="92" fill="#e3b866" />
      <circle cx="222" cy="244" r="17" fill="#14233b" />
      <circle cx="228" cy="238" r="6" fill="#fff" />
      <path d="M272 246Q290 226 308 246" fill="none" stroke="#14233b" strokeWidth="12" strokeLinecap="round" />
      <path d="M220 284Q256 342 292 284Z" fill="#14233b" stroke="#14233b" strokeWidth="10" strokeLinejoin="round" />
      <path d="M124 208A140 140 0 0 1 200 126" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" opacity=".55" />
    </svg>
  )
}

export function Brand() {
  return (
    <span className="brand">
      <BrandMark />
      <span className="wordmark" aria-label="Side Two">
        <span aria-hidden="true">Side</span>
        <span className="wordmark-dot" aria-hidden="true">
          &middot;
        </span>
        <span className="wordmark-two" aria-hidden="true">
          Two
        </span>
      </span>
    </span>
  )
}