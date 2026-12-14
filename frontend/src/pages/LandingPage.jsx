import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../store/authStore.jsx'

function portalPath(role) {
  if (role === 'ADMIN') return '/admin'
  if (role === 'BANK_MANAGEMENT') return '/bank'
  return '/customer'
}

const NAV = [
  { label: 'Orbit Payments', to: '/orbit-payments' },
  { label: 'Accounts', href: '#accounts' },
  { label: 'Transfers', href: '#transfers' },
  { label: 'UPI', href: '#upi' },
  { label: 'Cards', href: '#card' },
  { label: 'Banks', href: '#banks' },
  { label: 'Security', href: '#security' },
  { label: 'Support', href: '#support' },
]

function Mark({ className = 'text-white' }) {
  return (
    <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true" className={className}>
      <circle cx="8" cy="9" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="8" cy="9" r="1.7" fill="currentColor" />
    </svg>
  )
}

function Chevron() {
  return (
    <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true" className="translate-y-[1px]">
      <path
        d="M1.4 1.4 L6.4 7 L1.4 12.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Cta({ to, href, children, dark = false, size = 'lg' }) {
  const className = `inline-flex items-center gap-[0.4em] hover:underline ${
    size === 'lg' ? 'text-[19px] sm:text-[21px] tracking-[-0.016em]' : 'text-[17px] tracking-[-0.014em]'
  } ${dark ? 'text-[#2997ff]' : 'text-[#0066cc]'}`
  const inner = (
    <>
      <span>{children}</span>
      <Chevron />
    </>
  )
  if (to) {
    return (
      <Link to={to} className={className}>
        {inner}
      </Link>
    )
  }
  return (
    <a href={href} className={className}>
      {inner}
    </a>
  )
}

function Hero({ id, theme, title, subtitle, links, height, children, footnote }) {
  const skin =
    theme === 'dark'
      ? 'bg-black text-white'
      : theme === 'gray'
        ? 'bg-[#f5f5f7] text-[#1d1d1f]'
        : 'bg-white text-[#1d1d1f]'

  return (
    <section id={id} className={`relative overflow-hidden text-center scroll-mt-11 ${skin} ${height}`}>
      <div className="relative z-10 px-5 pt-11 md:pt-[54px]">
        <h2 className="text-[32px] sm:text-[40px] lg:text-[56px] font-semibold leading-[1.07] tracking-[-0.2px] lg:tracking-[-0.28px]">
          {title}
        </h2>
        <p className="mt-1 text-[19px] sm:text-[21px] lg:text-[28px] font-normal leading-[1.14] tracking-[0.012em]">
          {subtitle}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 sm:gap-x-[36px]">
          {links}
        </div>
        {footnote && (
          <p className="mx-auto mt-4 max-w-[520px] px-6 text-[12px] leading-[1.33] text-[#86868b]">
            {footnote}
          </p>
        )}
      </div>
      {children}
    </section>
  )
}

function OrbitCard() {
  return (
    <div className="absolute left-1/2 top-[248px] sm:top-[268px] w-[min(640px,86%)] -translate-x-1/2">
      <div className="mx-auto aspect-[1.7/1] rounded-[22px] bg-[linear-gradient(160deg,#3a3a3c_0%,#1d1d1f_42%,#0a0a0a_100%)] text-white shadow-[0_40px_80px_rgba(0,0,0,0.16)] px-7 sm:px-10 py-7 sm:py-8 flex flex-col justify-between text-left">
        <div className="flex items-center justify-between">
          <span className="text-[18px] sm:text-[22px] font-semibold tracking-[-0.02em]">OrbitPay</span>
          <span className="text-[12px] sm:text-[14px] text-white/70">Debit</span>
        </div>
        <div>
          <div className="h-8 w-11 rounded-[6px] bg-[linear-gradient(135deg,#d7d7dc,#8e8e93)] mb-6" />
          <p className="text-[16px] sm:text-[22px] tracking-[0.18em] text-white/90">4412 ···· ···· 9081</p>
          <div className="mt-4 flex items-end justify-between text-[12px] sm:text-[13px] text-white/65">
            <span>MEMBER</span>
            <span>VERIFIED</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function TransferStage() {
  return (
    <div className="absolute inset-x-0 bottom-0 top-[210px] sm:top-[230px] flex items-start justify-center px-6">
      <div className="w-full max-w-[520px] rounded-[28px] bg-[#2c2c2e] px-8 py-9 text-left">
        <p className="text-[12px] text-white/50">To savings · just now</p>
        <p className="mt-2 text-[44px] sm:text-[64px] font-semibold tracking-[-0.03em] leading-none text-white">
          ₹24,000
        </p>
        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5 text-[15px]">
          <span className="text-white/70">Completed</span>
          <span className="text-[#32d74b]">Sent</span>
        </div>
      </div>
    </div>
  )
}

function PhoneStage() {
  return (
    <div className="absolute left-1/2 bottom-[-120px] w-[280px] sm:w-[320px] -translate-x-1/2">
      <div className="rounded-[46px] bg-[#1d1d1f] p-[10px] shadow-[0_40px_80px_rgba(0,0,0,0.16)]">
        <div className="relative h-[560px] overflow-hidden rounded-[36px] bg-[#f5f5f7] text-[#1d1d1f] text-left">
          <div className="mx-auto mt-3 h-[22px] w-[96px] rounded-full bg-[#1d1d1f]" />
          <div className="px-6 pt-8">
            <p className="text-[13px] text-[#6e6e73]">OrbitPay</p>
            <p className="mt-1 text-[28px] font-semibold tracking-[-0.03em] leading-none">₹12,480</p>
            <p className="mt-2 text-[13px] text-[#6e6e73]">priya@orbit</p>
            <div className="mt-6 rounded-2xl bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
              <p className="text-[12px] text-[#6e6e73]">Pay</p>
              <p className="text-[17px] font-medium">Arjun Mehta</p>
            </div>
            <div className="mt-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
              <p className="text-[12px] text-[#6e6e73]">Request</p>
              <p className="text-[17px] font-medium">₹1,250</p>
            </div>
            <div className="mt-8">
              <div className="h-12 rounded-full bg-[#0071e3] text-white text-[17px] flex items-center justify-center">
                Pay
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AccountStack() {
  const rows = [
    ['Everyday', '₹84,210.00'],
    ['Savings', '₹2,40,000.00'],
    ['Pending', '1 request'],
  ]
  return (
    <div className="absolute inset-x-0 bottom-8 px-6 sm:px-10">
      <div className="mx-auto max-w-[440px] space-y-2.5">
        {rows.map(([name, value]) => (
          <div
            key={name}
            className="flex items-center justify-between rounded-2xl bg-white px-5 py-4 text-left shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
          >
            <span className="text-[17px]">{name}</span>
            <span className="text-[17px] font-medium tabular-nums">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function BankStage() {
  return (
    <div className="absolute inset-x-0 bottom-8 px-6">
      <div className="mx-auto max-w-[400px] rounded-[22px] bg-[#f5f5f7] px-5 py-5 text-left">
        <p className="text-[12px] text-[#6e6e73]">Institution</p>
        <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] leading-tight">Your bank, listed.</p>
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-white px-4 py-3">
          <span className="text-[15px]">Branch proof</span>
          <span className="text-[13px] text-[#248a3d]">Approved</span>
        </div>
        <div className="mt-2 flex items-center justify-between rounded-2xl bg-white px-4 py-3">
          <span className="text-[15px]">Customer form</span>
          <span className="text-[13px] text-[#6e6e73]">Ready</span>
        </div>
      </div>
    </div>
  )
}

function SecurityStage() {
  return (
    <div className="absolute inset-x-0 bottom-12 flex flex-col items-center">
      <svg width="92" height="112" viewBox="0 0 92 112" fill="none" aria-hidden="true">
        <rect x="18" y="48" width="56" height="46" rx="12" stroke="white" strokeWidth="3" />
        <path d="M30 48 V34 a16 16 0 0 1 32 0 V48" stroke="white" strokeWidth="3" strokeLinecap="round" />
        <circle cx="46" cy="70" r="4" fill="white" />
        <path d="M46 76 v8" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <p className="mt-5 text-[17px] text-white/70">This browser tab only.</p>
    </div>
  )
}

function OrbitPaymentsStage() {
  return (
    <div className="absolute inset-x-0 bottom-0 top-[235px] sm:top-[255px] flex items-start justify-center px-6">
      <div className="w-full max-w-[460px] rounded-[28px] bg-[#1c1c1e] border border-white/10 p-6 text-left shadow-[0_32px_70px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-[13px] font-medium text-white/80">Messages · Orbit Payments</span>
          <span className="text-[11px] font-medium text-[#32d74b]">Offline SMS Ready</span>
        </div>
        <div className="mt-4 space-y-2.5 text-[14px]">
          <div className="ml-auto max-w-[60%] rounded-2xl rounded-br-sm bg-[#0071e3] px-3.5 py-2 text-white">
            Banking
          </div>
          <div className="mr-auto max-w-[88%] rounded-2xl rounded-bl-sm bg-[#2c2c2e] px-4 py-3 text-white/90 text-[13px] leading-relaxed">
            <p className="font-semibold text-[#2997ff]">USERNAME: Account Holder</p>
            <p className="text-white/70">PHONE NO.: Registered Mobile</p>
            <p className="mt-1.5 text-white/85">1. Balance · 2. Send Money · 3. Mini-Statements · 4. PIN Change</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LandingPage() {
  const { token, user } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const signedIn = Boolean(token)
  const enterTo = signedIn ? portalPath(user?.role) : '/login'
  const enterLabel = signedIn ? 'Open' : 'Sign in'

  const closeMenu = () => setMenuOpen(false)

  return (
    <div id="top" className="min-h-screen bg-white text-[#1d1d1f] antialiased">
      <header className="sticky top-0 z-50 h-11 bg-black/80 text-white backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-full max-w-[1024px] items-center justify-between gap-6 px-[18px] sm:px-[22px]">
          <Link to="/" aria-label="OrbitPay" className="text-white/90 hover:text-white shrink-0" onClick={closeMenu}>
            <Mark />
          </Link>

          <nav aria-label="Primary" className="hidden md:flex flex-1 items-center justify-between">
            {NAV.map((item) =>
              item.to ? (
                <Link
                  key={item.to}
                  to={item.to}
                  className="text-[12px] tracking-[-0.12px] text-white/80 hover:text-white"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-[12px] tracking-[-0.12px] text-white/80 hover:text-white"
                >
                  {item.label}
                </a>
              )
            )}
            <Link to={enterTo} className="text-[12px] tracking-[-0.12px] text-white/80 hover:text-white">
              {enterLabel}
            </Link>
          </nav>

          <div className="md:hidden flex items-center gap-4">
            <Link to={enterTo} className="text-[12px] text-white/80 hover:text-white" onClick={closeMenu}>
              {enterLabel}
            </Link>
            <button
              type="button"
              className="text-white/80 hover:text-white"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
                  <path d="M1 1.5 H17 M1 7 H17 M1 12.5 H17" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="md:hidden fixed inset-x-0 top-11 bottom-0 z-40 bg-black text-white px-8 pt-4 overflow-y-auto">
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV.map((item) =>
              item.to ? (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={closeMenu}
                  className="py-3.5 text-[21px] font-semibold tracking-[-0.02em] border-b border-white/10"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className="py-3.5 text-[21px] font-semibold tracking-[-0.02em] border-b border-white/10"
                >
                  {item.label}
                </a>
              )
            )}
            <Link to={enterTo} onClick={closeMenu} className="py-3.5 text-[21px] font-semibold tracking-[-0.02em]">
              {enterLabel}
            </Link>
          </nav>
        </div>
      )}

      <main>
        <Hero
          id="card"
          theme="light"
          title="OrbitPay"
          subtitle="Banking, simplified."
          height="h-[640px] sm:h-[700px] lg:h-[760px]"
          links={
            <>
              <Cta to={enterTo}>{signedIn ? 'Open OrbitPay' : 'Sign in'}</Cta>
              {!signedIn && <Cta to="/login?mode=register">Create account</Cta>}
              <Cta to="/orbit-payments">Orbit Payments</Cta>
            </>
          }
          footnote="Accounts are opened with approved banks on the OrbitPay network."
        >
          <OrbitCard />
        </Hero>

        <Hero
          id="orbit-payments"
          theme="dark"
          title="Orbit Payments"
          subtitle="Offline payments through messages."
          height="h-[580px] sm:h-[640px] lg:h-[680px]"
          links={
            <>
              <Cta to="/orbit-payments" dark>
                Open Orbit Payments
              </Cta>
              <Cta to="/orbit-payments?action=click-me" dark>
                Click me
              </Cta>
            </>
          }
          footnote="Send 'Banking' via your default messaging app to check balances, send money, view mini-statements, or change PIN."
        >
          <OrbitPaymentsStage />
        </Hero>

        <Hero
          id="transfers"
          theme="dark"
          title="Transfers"
          subtitle="Send it. It’s done."
          height="h-[580px] sm:h-[640px] lg:h-[700px]"
          links={
            <>
              <Cta to="/login?role=CUSTOMER" dark>
                Learn more
              </Cta>
              <Cta to={enterTo} dark>
                {signedIn ? 'Open' : 'Sign in'}
              </Cta>
            </>
          }
        >
          <TransferStage />
        </Hero>

        <Hero
          id="upi"
          theme="light"
          title="UPI"
          subtitle="Pay anyone. Keep the record."
          height="h-[640px] sm:h-[720px] lg:h-[780px]"
          links={
            <>
              <Cta to="/login?role=CUSTOMER">Learn more</Cta>
              <Cta to={enterTo}>{signedIn ? 'Open' : 'Try it'}</Cta>
            </>
          }
        >
          <PhoneStage />
        </Hero>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-white">
          <Hero
            id="accounts"
            theme="gray"
            title="Accounts"
            subtitle="Every balance, in one view."
            height="h-[580px]"
            links={
              <Cta to="/login?role=CUSTOMER" size="md">
                Learn more
              </Cta>
            }
          >
            <AccountStack />
          </Hero>

          <Hero
            id="banks"
            theme="dark"
            title="Banks"
            subtitle="List your institution."
            height="h-[580px]"
            links={
              <Cta to="/login?role=BANK_MANAGEMENT&mode=register" dark size="md">
                Get started
              </Cta>
            }
          >
            <BankStage />
          </Hero>

          <Hero
            id="security"
            theme="dark"
            title="Security"
            subtitle="A session that stays put."
            height="h-[580px]"
            links={
              <Cta href="#support" dark size="md">
                Learn more
              </Cta>
            }
          >
            <SecurityStage />
          </Hero>

          <Hero
            id="institutions"
            theme="gray"
            title="For admins"
            subtitle="Review every bank."
            height="h-[580px]"
            links={
              <Cta to="/login?role=ADMIN" size="md">
                Sign in
              </Cta>
            }
          >
            <div className="absolute inset-x-0 bottom-10 px-6">
              <div className="mx-auto grid max-w-[440px] grid-cols-3 gap-2.5 text-left">
                {[
                  ['Proof', 'On file'],
                  ['Status', 'Clear'],
                  ['Action', 'Yours'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-white px-3 py-4 shadow-[0_8px_24px_rgba(0,0,0,0.05)]">
                    <p className="text-[12px] text-[#6e6e73]">{label}</p>
                    <p className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </Hero>
        </div>
      </main>

      <footer id="support" className="scroll-mt-11 bg-[#f5f5f7] text-[#6e6e73] text-[12px] leading-[1.33]">
        <div className="mx-auto max-w-[980px] px-5 sm:px-[22px] pt-5 pb-8">
          <p className="pb-4 border-b border-[#d2d2d7]">
            OrbitPay is a role-based banking workspace for customers, bank teams, and administrators.
            Sign in or create an account to get started. Transfers and account opening require verification.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8 py-6 border-b border-[#d2d2d7]">
            <FooterCol
              title="Explore"
              links={[
                ['Orbit Payments', '/orbit-payments'],
                ['Accounts', '#accounts'],
                ['Transfers', '#transfers'],
                ['UPI', '#upi'],
                ['Card', '#card'],
              ]}
            />
            <FooterCol
              title="For banks"
              links={[
                ['List an institution', '/login?role=BANK_MANAGEMENT&mode=register'],
                ['Bank sign in', '/login?role=BANK_MANAGEMENT'],
                ['Approvals', '/login?role=ADMIN'],
              ]}
            />
            <FooterCol
              title="Account"
              links={[
                [signedIn ? 'Open OrbitPay' : 'Sign in', enterTo],
                ['Create account', '/login?mode=register'],
                ['Customer', '/login?role=CUSTOMER'],
              ]}
            />
            <FooterCol
              title="Roles"
              links={[
                ['Customer', '/login?role=CUSTOMER'],
                ['Bank management', '/login?role=BANK_MANAGEMENT'],
                ['Admin', '/login?role=ADMIN'],
              ]}
            />
            <FooterCol
              title="About"
              links={[
                ['Security', '#security'],
                ['Support', '#support'],
                ['Home', '#top'],
              ]}
            />
          </div>

          <div className="pt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p>Copyright © {new Date().getFullYear()} OrbitPay. All rights reserved.</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              <li>
                <a href="#security" className="hover:underline">
                  Privacy
                </a>
              </li>
              <li>
                <a href="#support" className="hover:underline">
                  Terms of Use
                </a>
              </li>
              <li>
                <Link to="/login" className="hover:underline">
                  Sales and Refunds
                </Link>
              </li>
              <li>
                <a href="#top" className="hover:underline">
                  Site Map
                </a>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterCol({ title, links }) {
  return (
    <div>
      <h3 className="text-[12px] font-semibold text-[#1d1d1f] mb-2.5">{title}</h3>
      <ul className="space-y-2">
        {links.map(([label, href]) => (
          <li key={label}>
            {href.startsWith('/') ? (
              <Link to={href} className="hover:underline">
                {label}
              </Link>
            ) : (
              <a href={href} className="hover:underline">
                {label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
