export function BrandMark() {
  return (
    <svg className="brand-mark" width="34" height="34" viewBox="0 0 512 512" aria-hidden="true">
      <rect width="100%" height="100%" fill="#f7f5f0"/><circle cx="256" cy="276" r="176" fill="#14233b"/><circle cx="256" cy="256" r="176" fill="#27446b"/>
<circle cx="256" cy="256" r="132" fill="none" stroke="#41618c" stroke-width="12"/>
<circle cx="256" cy="264" r="92" fill="#e3b866"/>
<circle cx="222" cy="244" r="17" fill="#14233b"/><circle cx="228" cy="238" r="6" fill="#fff"/>
<path d="M272 246Q290 226 308 246" fill="none" stroke="#14233b" stroke-width="12" stroke-linecap="round"/>
<path d="M220 284Q256 342 292 284Z" fill="#14233b" stroke="#14233b" stroke-width="10" stroke-linejoin="round"/>
<path d="M124 208A140 140 0 0 1 200 126" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round" opacity=".55"/>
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
