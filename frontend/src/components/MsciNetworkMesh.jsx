export function OrbitLogo({ light = true }) {
  const color = light ? '#FFFFFF' : '#111827'
  return (
    <div className="flex items-center gap-2.5 flex-shrink-0">
      <span
        className="font-bold text-xl tracking-[-0.02em] uppercase"
        style={{ color }}
      >
        ORBITPAY
      </span>
      {/* Intricate circular wireframe globe matching MSCI brand mark */}
      <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
        <circle cx="14" cy="14" r="11" stroke={color} strokeWidth="1.2" strokeOpacity="0.9" />
        <ellipse cx="14" cy="14" rx="5.5" ry="11" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
        <ellipse cx="14" cy="14" rx="11" ry="5.5" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
        <line x1="3" y1="14" x2="25" y2="14" stroke={color} strokeWidth="0.9" strokeOpacity="0.6" />
        <line x1="14" y1="3" x2="14" y2="25" stroke={color} strokeWidth="0.9" strokeOpacity="0.6" />
        <circle cx="14" cy="14" r="2.2" fill="#0FA89A" />
      </svg>
    </div>
  )
}

export default function MsciNetworkMesh() {
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-65"
      viewBox="0 0 1440 520"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <defs>
        <linearGradient id="msciTealLine" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0FA89A" stopOpacity="0.05" />
          <stop offset="50%" stopColor="#14B8A6" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#1C48F2" stopOpacity="0.15" />
        </linearGradient>
      </defs>

      {/* Curved concentric circuit arcs matching MSCI hero mesh */}
      {Array.from({ length: 18 }).map((_, i) => {
        const offset = i * 26
        return (
          <path
            key={`arc-${i}`}
            d={`M ${420 + offset * 0.7} -40 C ${680 + offset} 180, ${760 + offset * 0.5} 360, ${1180 + offset} 560`}
            stroke="url(#msciTealLine)"
            strokeWidth={i % 3 === 0 ? '1.3' : '0.8'}
          />
        )
      })}

      {/* Orthogonal isometric data paths */}
      {Array.from({ length: 10 }).map((_, i) => {
        const y = 60 + i * 44
        return (
          <path
            key={`grid-${i}`}
            d={`M ${560 + i * 24} ${y} L ${820 + i * 18} ${y + 30} L ${1080 + i * 20} ${y - 20} L 1460 ${y + 40}`}
            stroke="#0FA89A"
            strokeOpacity={0.14 + (i % 3) * 0.08}
            strokeWidth="0.9"
          />
        )
      })}

      {/* Node dots */}
      {[
        [760, 140],
        [890, 210],
        [1020, 165],
        [1140, 285],
        [960, 340],
        [1240, 190],
        [1310, 350],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.2" fill="#2DD4BF" fillOpacity="0.65" />
      ))}
    </svg>
  )
}
