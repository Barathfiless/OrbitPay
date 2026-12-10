import { ShieldCheck } from 'lucide-react'

export default function BankingLoader({
  title = 'OrbitPay Clearing Engine',
  subtitle = 'Synchronizing account & ledger state...',
  fullPage = true,
}) {
  return (
    <div
      className={`w-full flex items-center justify-center px-4 ${fullPage ? 'min-h-[65vh] py-16' : 'py-14'
        }`}
    >
      <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-xl p-8 text-center space-y-5 shadow-sm">
        {/* Animated OrbitPay Banking Emblem */}
        <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-[#E5E7EB]" />
          <div className="absolute inset-0 rounded-full border-2 border-t-[#1C48F2] border-r-[#0FA89A] border-b-transparent border-l-transparent animate-spin" />
          <div className="w-10 h-10 rounded-full bg-[#02070B] flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 28 28" fill="none">
              <circle cx="14" cy="14" r="10" stroke="#FFFFFF" strokeWidth="1.5" />
              <ellipse cx="14" cy="14" rx="5" ry="10" stroke="#0FA89A" strokeWidth="1.2" />
              <line x1="4" y1="14" x2="24" y2="14" stroke="#FFFFFF" strokeWidth="1.1" />
            </svg>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1C48F2]">
            {title}
          </p>
          <p className="text-base font-medium text-[#111827]">{subtitle}</p>
        </div>

        {/* Institutional Banking Sweep Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-[#F3F4F6] overflow-hidden relative">
          <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-[#1C48F2] to-[#0FA89A] animate-banking-sweep" />
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs text-[#6B7280]">
          <ShieldCheck size={14} className="text-[#0FA89A]" />
          <span>ENCRYPTED BANKING SESSION</span>
        </div>
      </div>
    </div>
  )
}
