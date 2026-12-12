export default function BankingLoader({
  title = 'OrbitPay',
  subtitle = 'Loading your accounts…',
  fullPage = true,
}) {
  return (
    <div
      className={`w-full flex items-center justify-center px-4 ${fullPage ? 'min-h-[65vh] py-16' : 'py-14'}`}
    >
      <div className="w-full max-w-sm text-center space-y-5">
        <div className="relative w-10 h-10 mx-auto">
          <div className="absolute inset-0 rounded-full border-2 border-[#d2d2d7]" />
          <div className="absolute inset-0 rounded-full border-2 border-t-[#0071e3] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
        </div>

        <div className="space-y-1">
          <p className="text-[21px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">{title}</p>
          <p className="text-[17px] text-[#6e6e73]">{subtitle}</p>
        </div>

        <div className="w-full h-1 rounded-full bg-[#d2d2d7] overflow-hidden relative">
          <div className="h-full w-2/5 rounded-full bg-[#0071e3] animate-banking-sweep" />
        </div>
      </div>
    </div>
  )
}
