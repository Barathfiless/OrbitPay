import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { login, register } from '../api/auth'
import { useAuth } from '../store/authStore.jsx'
import Spinner from '../components/Spinner.jsx'
import { OrbitLogo } from '../components/MsciNetworkMesh.jsx'

const ROLES = [
  {
    id: 'CUSTOMER',
    label: 'Customer',
    shortLabel: 'Customer',
    headline: 'Banking, simplified.',
    description: 'Open a verified account and move money with nothing in the way.',
    demoEmail: 'demo@genpay.com',
    canRegister: true,
  },
  {
    id: 'BANK_MANAGEMENT',
    label: 'Bank Management',
    shortLabel: 'Bank',
    headline: 'Your institution. One place.',
    description: 'Submit your bank, set the customer form, and approve accounts.',
    demoEmail: 'bank@genpay.local',
    canRegister: true,
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    shortLabel: 'Admin',
    headline: 'Every bank, clearly reviewed.',
    description: 'Check organization details and location proof, then approve or decline.',
    demoEmail: 'admin@genpay.local',
    canRegister: false,
  },
]

export default function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { login: authLogin } = useAuth()

  const queryRole = searchParams.get('role')
  const initialRole = ROLES.some((r) => r.id === queryRole) ? queryRole : 'CUSTOMER'

  const [selectedRole, setSelectedRole] = useState(initialRole)
  const [authMode, setAuthMode] = useState('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const wantsRegister = searchParams.get('mode') === 'register'
    if (queryRole && ROLES.some((r) => r.id === queryRole)) {
      setSelectedRole(queryRole)
      if (queryRole === 'ADMIN') setAuthMode('login')
      else if (wantsRegister) setAuthMode('register')
    } else if (wantsRegister) {
      setAuthMode('register')
    }
  }, [queryRole, searchParams])

  const activeRole = ROLES.find((r) => r.id === selectedRole) || ROLES[0]

  const handleRoleChange = (roleId) => {
    setSelectedRole(roleId)
    const nextRole = ROLES.find((r) => r.id === roleId)
    if (!nextRole?.canRegister) setAuthMode('login')
    setDisplayName('')
    setEmail('')
    setPassword('')
  }

  const handleFillDemo = () => {
    setAuthMode('login')
    setEmail(activeRole.demoEmail)
    setPassword('Admin@12345')
    toast.success(`Loaded ${activeRole.label} demo credentials`)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (authMode === 'register' && (!displayName.trim() || displayName.trim().length < 2)) {
      toast.error('Enter your full name (at least 2 characters)')
      return
    }
    if (!email.trim() || !password) {
      toast.error('Enter both email and password')
      return
    }
    if (authMode === 'register' && password.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }

    setLoading(true)
    try {
      const data =
        authMode === 'register'
          ? await register({
              displayName: displayName.trim(),
              email: email.trim(),
              password,
              role: selectedRole,
            })
          : await login({
              email: email.trim(),
              password,
              role: selectedRole,
            })
      authLogin(data)
      toast.success(
        authMode === 'register'
          ? `Registered & signed in as ${activeRole.label}`
          : `Signed in as ${activeRole.label}`
      )
      const targetPath =
        selectedRole === 'ADMIN'
          ? '/admin'
          : selectedRole === 'BANK_MANAGEMENT'
            ? '/bank'
            : '/customer'
      navigate(targetPath, { replace: true })
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          'Authentication failed. Check credentials or selected role.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] flex flex-col">
      <header className="h-12 shrink-0 sticky top-0 z-40 bg-black/80 backdrop-blur-xl">
        <div className="h-full max-w-[1200px] mx-auto px-5 sm:px-8 flex items-center justify-between gap-6">
          <OrbitLogo light />
          <nav aria-label="Choose a portal" className="flex items-center gap-5 sm:gap-8">
            {ROLES.map((role) => {
              const isSelected = role.id === selectedRole
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleRoleChange(role.id)}
                  className={`text-[12px] tracking-[-0.01em] transition-opacity ${
                    isSelected ? 'text-white opacity-100' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {role.shortLabel}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2">
        <section className="relative flex items-center bg-black px-6 sm:px-12 lg:px-16 xl:px-24 py-16 lg:py-24 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(0,113,227,0.28),transparent_68%)]"
          />
          <div className="relative max-w-[540px]">
            <p className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white">
              {activeRole.label}
            </p>
            <h1 className="mt-1 text-[40px] sm:text-[56px] font-semibold tracking-[-0.03em] leading-[1.05] text-white">
              {activeRole.headline}
            </h1>
            <p className="mt-4 max-w-[420px] text-[19px] sm:text-[21px] leading-[1.19] text-[#a1a1a6]">
              {activeRole.description}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3 text-[19px] sm:text-[21px]">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className="text-[#2997ff] hover:underline"
              >
                Sign in <span aria-hidden="true">›</span>
              </button>
              {activeRole.canRegister && (
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  className="text-[#2997ff] hover:underline"
                >
                  Create account <span aria-hidden="true">›</span>
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="bg-[#f5f5f7] text-[#1d1d1f] flex flex-col">
          <div className="flex-1 flex items-center justify-center px-6 sm:px-12 py-14">
            <div className="w-full max-w-[420px]">
              <h2 className="text-[32px] sm:text-[40px] font-semibold tracking-[-0.025em] leading-[1.08] text-[#1d1d1f]">
                {authMode === 'register' ? 'Create your account.' : 'Sign in.'}
              </h2>
              <p className="mt-3 text-[17px] leading-[1.47] text-[#6e6e73]">
                Use your {activeRole.label.toLowerCase()} email to continue.
              </p>

              <div
                role="tablist"
                aria-label="Select login role"
                className="mt-8 grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-[#e8e8ed]"
              >
                {ROLES.map((role) => {
                  const isSelected = role.id === selectedRole
                  return (
                    <button
                      key={role.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => handleRoleChange(role.id)}
                      className={`py-2 px-2 rounded-[9px] text-[13px] transition-all ${
                        isSelected
                          ? 'bg-white text-[#1d1d1f] shadow-[0_1px_3px_rgba(0,0,0,0.12)]'
                          : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                      }`}
                    >
                      {role.shortLabel}
                    </button>
                  )
                })}
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {authMode === 'register' && (
                  <div>
                    <label className="block section-label mb-1.5">Name</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder={
                        selectedRole === 'BANK_MANAGEMENT' ? 'Priya Nair' : 'Arjun Mehta'
                      }
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <label className="block section-label mb-1.5">Email</label>
                  <input
                    type="email"
                    className="input-field"
                    placeholder={activeRole.demoEmail}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block section-label mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      className="input-field pr-11"
                      placeholder="Required"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868b] hover:text-[#1d1d1f] p-1"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff size={18} strokeWidth={1.75} /> : <Eye size={18} strokeWidth={1.75} />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-2">
                  {loading ? (
                    <Spinner size={16} color="white" />
                  ) : (
                    <span>{authMode === 'register' ? 'Create account' : 'Sign in'}</span>
                  )}
                </button>
              </form>

              <div className="mt-6 flex items-center justify-between gap-3 text-[14px]">
                <button
                  type="button"
                  onClick={handleFillDemo}
                  className="text-[#0066cc] hover:underline text-left"
                >
                  Use demo account
                </button>
                {activeRole.canRegister && (
                  <button
                    type="button"
                    onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                    className="text-[#0066cc] hover:underline flex-shrink-0"
                  >
                    {authMode === 'login' ? 'Create account' : 'Sign in'}
                  </button>
                )}
              </div>
              <p className="mt-3 text-[12px] leading-[1.4] text-[#86868b]">
                Demo {activeRole.demoEmail}
              </p>
            </div>
          </div>

          <footer className="px-6 sm:px-12 py-5 border-t border-black/[0.08] text-[12px] text-[#6e6e73] flex flex-wrap items-center justify-between gap-2">
            <span>Copyright © {new Date().getFullYear()} OrbitPay. All rights reserved.</span>
            <span>Private session</span>
          </footer>
        </section>
      </div>
    </div>
  )
}
