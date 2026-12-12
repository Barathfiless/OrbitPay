export function CashBundleIcon({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Back stack */}
      <rect x="4" y="13" width="28" height="16" rx="3.5" fill="#15803D" />
      {/* Front banknote */}
      <rect x="3" y="8" width="28" height="16" rx="3.5" fill="#22C55E" stroke="#166534" strokeWidth="1.2" />
      {/* Inner border */}
      <rect x="6" y="11" width="22" height="10" rx="2" fill="#4ADE80" fillOpacity="0.45" stroke="#16A34A" strokeWidth="1" strokeDasharray="2 1.5" />
      {/* Gold center band / coin badge */}
      <circle cx="17" cy="16" r="4.5" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.1" />
      <text
        x="17"
        y="18.3"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="800"
        fill="#713F12"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        $
      </text>
      {/* Cute sparkle */}
      <path d="M31 4L31.9 6.1L34 7L31.9 7.9L31 10L30.1 7.9L28 7L30.1 6.1L31 4Z" fill="#FACC15" />
    </svg>
  )
}

export function GoldCoinIcon({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Bottom stacked coin */}
      <ellipse cx="18" cy="25" rx="11" ry="4.5" fill="#D97706" />
      <path d="M7 21.5V25C7 27.5 11.9 29.5 18 29.5C24.1 29.5 29 27.5 29 25V21.5" fill="#F59E0B" />
      {/* Top main coin */}
      <circle cx="18" cy="15" r="10.5" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.4" />
      <circle cx="18" cy="15" r="7.5" fill="#FEF08A" stroke="#EAB308" strokeWidth="1" />
      <text
        x="18"
        y="18.5"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill="#92400E"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        ₹
      </text>
      <path d="M29 5L29.7 6.8L31.5 7.5L29.7 8.2L29 10L28.3 8.2L26.5 7.5L28.3 6.8L29 5Z" fill="#38BDF8" />
    </svg>
  )
}

export function UpiPayIcon({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="4" width="28" height="28" rx="9" fill="#EEF2FF" />
      <path d="M19.5 7L10 20H17.5L16 29L26 16H18.5L19.5 7Z" fill="#F97316" />
      <path d="M21 9.5L14 19.5H19L18 26.5L24.5 17H19.5L21 9.5Z" fill="#0FA89A" fillOpacity="0.9" />
    </svg>
  )
}

export function VerifiedBankIcon({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 5L5 12H31L18 5Z" fill="#0071E3" />
      <rect x="7" y="13.5" width="3.5" height="12" rx="1" fill="#6F8DF7" />
      <rect x="13" y="13.5" width="3.5" height="12" rx="1" fill="#6F8DF7" />
      <rect x="19.5" y="13.5" width="3.5" height="12" rx="1" fill="#6F8DF7" />
      <rect x="25.5" y="13.5" width="3.5" height="12" rx="1" fill="#6F8DF7" />
      <rect x="5" y="26.5" width="26" height="3.5" rx="1.5" fill="#02070B" />
      {/* Green verified badge */}
      <circle cx="28" cy="26" r="6" fill="#22C55E" stroke="#FFFFFF" strokeWidth="1.5" />
      <path d="M25.5 26L27.2 27.7L30.8 24.1" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function StatementBookIcon({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="4" width="24" height="28" rx="4" fill="#EFF6FF" stroke="#0071E3" strokeWidth="1.5" />
      <rect x="10" y="9" width="16" height="3" rx="1.5" fill="#0071E3" />
      <rect x="10" y="15" width="11" height="2.5" rx="1.25" fill="#6F8DF7" />
      <rect x="10" y="20" width="13" height="2.5" rx="1.25" fill="#6F8DF7" />
      <circle cx="25" cy="25" r="5" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.1" />
      <text
        x="25"
        y="27"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="800"
        fill="#713F12"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        $
      </text>
    </svg>
  )
}

export function ChatMoneyIcon({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6 9C6 6.8 7.8 5 10 5H26C28.2 5 30 6.8 30 9V21C30 23.2 28.2 25 26 25H14L8 30V25C6.9 24.4 6 22.8 6 21V9Z"
        fill="#0FA89A"
      />
      <circle cx="18" cy="15" r="6" fill="#FACC15" stroke="#FFFFFF" strokeWidth="1.2" />
      <text
        x="18"
        y="17.6"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fill="#713F12"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        $
      </text>
    </svg>
  )
}
