import React from 'react'

/** Monogramme A6 · Art Déco contemporain — trait unique, anneau signature. */
export default function BrandMark({ size = 92, light = false }) {
  const stroke = light ? '#e8d9b8' : '#15283e'
  const accent = light ? '#c6f432' : '#3569f6'
  return (
    <svg className="brand-mark-svg" width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="a6ring" x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
          <stop stopColor={accent} />
          <stop offset="1" stopColor={stroke} stopOpacity=".35" />
        </linearGradient>
      </defs>
      <circle className="bm-ring" cx="60" cy="60" r="54" stroke="url(#a6ring)" strokeWidth="1.2" strokeDasharray="3 6" />
      <path className="bm-arch" d="M28 88V54a32 32 0 0 1 64 0v34" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M38 84 54 44l16 40M44 71h20" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="88" cy="78" r="12" stroke={accent} strokeWidth="2" />
      <path d="M82 78h12M88 72v12" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
