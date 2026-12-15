import React from 'react'

const BANK_THEMES = [
  { bg: '#0F172A', fg: '#E5C16C', border: '#1E293B' },
  { bg: '#1D4ED8', fg: '#FFFFFF', border: '#1E40AF' },
  { bg: '#047857', fg: '#FFFFFF', border: '#065F46' },
  { bg: '#7C2D12', fg: '#FED7AA', border: '#9A3412' },
  { bg: '#4C1D95', fg: '#EDE9FE', border: '#5B21B6' },
  { bg: '#9F1239', fg: '#FFE4E6', border: '#BE123C' },
]

function hashCode(str = '') {
  let h = 0
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

function getShortCode(name = '') {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return 'BK'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

export default function BankLogoBadge({ bankName = '', bankLogo = '', size = 24, className = '' }) {
  const upper = String(bankName || '').toUpperCase()
  const style = { width: size, height: size, minWidth: size, minHeight: size }

  if (bankLogo) {
    return (
      <img
        src={bankLogo}
        alt={bankName || 'Bank Logo'}
        title={bankName || 'Partner Bank'}
        style={style}
        className={`rounded-full object-cover shadow-sm border border-black/[0.08] flex-shrink-0 ${className}`}
      />
    )
  }

  // State Bank of India (SBI) — classic blue keyhole circle
  if (upper.includes('STATE BANK') || /\bSBI\b/.test(upper)) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-full overflow-hidden shadow-sm border border-[#1E3A8A]/20 flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <circle cx="16" cy="16" r="16" fill="#00B5EF" />
          <circle cx="16" cy="16" r="13" fill="#1A4B9C" />
          <circle cx="16" cy="13.5" r="3.4" fill="#FFFFFF" />
          <rect x="14.7" y="16" width="2.6" height="12.5" rx="1" fill="#FFFFFF" />
        </svg>
      </span>
    )
  }

  // HDFC Bank — classic navy/red geometric square
  if (upper.includes('HDFC')) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-lg overflow-hidden shadow-sm border border-[#004C8F]/20 flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <rect width="32" height="32" rx="6" fill="#FFFFFF" />
          <rect x="4" y="4" width="24" height="24" rx="2" fill="#ED232A" />
          <rect x="8.5" y="8.5" width="15" height="15" fill="#FFFFFF" />
          <rect x="12" y="12" width="8" height="8" fill="#004C8F" />
          <rect x="14.5" y="3" width="3" height="26" fill="#FFFFFF" opacity="0.22" />
        </svg>
      </span>
    )
  }

  // ICICI Bank — classic orange/maroon stylized emblem
  if (upper.includes('ICICI')) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-full overflow-hidden shadow-sm border border-[#F37E20]/30 flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <circle cx="16" cy="16" r="16" fill="#9E1B32" />
          <path d="M9 22 C9 13, 14 9, 22 9 C18 13, 17 17, 17 23 Z" fill="#F37E20" />
          <circle cx="20.5" cy="11.5" r="2.2" fill="#FFD166" />
        </svg>
      </span>
    )
  }

  // Axis Bank — classic burgundy A-triangle
  if (upper.includes('AXIS')) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-lg overflow-hidden shadow-sm border border-[#97144D]/25 flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <rect width="32" height="32" rx="7" fill="#97144D" />
          <path d="M16 6 L25 24 L20.2 24 L16 15.2 L11.8 24 L7 24 Z" fill="#FFFFFF" />
          <path d="M13.5 20.5 L18.5 20.5 L17 24 L15 24 Z" fill="#F4A261" />
        </svg>
      </span>
    )
  }

  // Kotak Mahindra Bank
  if (upper.includes('KOTAK')) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-full overflow-hidden shadow-sm flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <circle cx="16" cy="16" r="16" fill="#003874" />
          <circle cx="12.5" cy="16" r="5" fill="none" stroke="#ED1C24" strokeWidth="2.6" />
          <circle cx="19.5" cy="16" r="5" fill="none" stroke="#FFFFFF" strokeWidth="2.6" />
        </svg>
      </span>
    )
  }

  // Canara Bank
  if (upper.includes('CANARA')) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-lg overflow-hidden shadow-sm flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <rect width="32" height="32" rx="7" fill="#00AEEF" />
          <polygon points="16,5 25,24 7,24" fill="#FFD200" />
          <polygon points="16,11 21,22 11,22" fill="#005BAA" />
        </svg>
      </span>
    )
  }

  // Punjab National Bank (PNB)
  if (upper.includes('PUNJAB') || /\bPNB\b/.test(upper)) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-lg overflow-hidden shadow-sm flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <rect width="32" height="32" rx="7" fill="#A20A3A" />
          <circle cx="16" cy="16" r="8.5" fill="none" stroke="#F7B500" strokeWidth="2.4" />
          <text x="16" y="19.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#FFFFFF">
            PNB
          </text>
        </svg>
      </span>
    )
  }

  // Bank of Baroda (BOB)
  if (upper.includes('BARODA') || /\bBOB\b/.test(upper)) {
    return (
      <span
        style={style}
        title={bankName}
        className={`inline-flex items-center justify-center rounded-lg overflow-hidden shadow-sm flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <rect width="32" height="32" rx="7" fill="#F26522" />
          <text x="16" y="20" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF">
            BoB
          </text>
        </svg>
      </span>
    )
  }

  // OrbitPay / Super Admin / Governance
  if (
    upper.includes('ORBITPAY') ||
    upper.includes('GENPAY') ||
    upper.includes('ADMIN') ||
    upper.includes('GOVERNANCE')
  ) {
    return (
      <span
        style={style}
        title={bankName || 'OrbitPay Governance'}
        className={`inline-flex items-center justify-center rounded-full overflow-hidden shadow-sm border border-[#C59B42]/40 flex-shrink-0 ${className}`}
      >
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <circle cx="16" cy="16" r="16" fill="#0B1221" />
          <circle cx="16" cy="16" r="11" fill="none" stroke="#E5C16C" strokeWidth="1.6" />
          <path d="M16 8 L22 11.5 V17 C22 21 19 23.5 16 25 C13 23.5 10 21 10 17 V11.5 Z" fill="#E5C16C" />
          <circle cx="16" cy="16" r="2.2" fill="#0B1221" />
        </svg>
      </span>
    )
  }

  // Deterministic branded monogram crest for any other partner bank
  const theme = BANK_THEMES[hashCode(upper) % BANK_THEMES.length]
  const code = getShortCode(bankName)
  return (
    <span
      style={{
        ...style,
        backgroundColor: theme.bg,
        color: theme.fg,
        borderColor: theme.border,
        fontSize: Math.max(9, Math.round(size * 0.36)),
      }}
      title={bankName || 'Partner Bank'}
      className={`inline-flex items-center justify-center rounded-full font-extrabold tracking-tight border shadow-sm flex-shrink-0 ${className}`}
    >
      {code}
    </span>
  )
}
