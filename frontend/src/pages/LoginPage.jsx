import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, User, Landmark, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { login, register } from '../api/auth'
import { useAuth } from '../store/authStore.jsx'
import Spinner from '../components/Spinner.jsx'
import MsciNetworkMesh, { OrbitLogo } from '../components/MsciNetworkMesh.jsx'

const ROLES = [
  {
    id: 'CUSTOMER',
    label: 'Customer',
    shortLabel: 'Customer',
    icon: User,
    headline: 'Open verified bank accounts and transact seamlessly.',
    description:
      'Choose an approved bank, submit your onboarding form, and unlock transfers once verified.',
    demoEmail: 'demo@genpay.com',
    canRegister: true,
  },
  {
    id: 'BANK_MANAGEMENT',
    label: 'Bank Management',
    shortLabel: 'Bank Mgmt',
    icon: Landmark,
    headline: 'Onboard your institution and manage customer accounts.',
    description:
      'Submit bank credentials with branch proof for Super Admin approval, set customer KYC forms, and approve accounts.',
    demoEmail: 'bank@genpay.local',
    canRegister: true,
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    shortLabel: 'Admin',
    icon: ShieldCheck,
    headline: 'Validate institutions and authorize banking partners.',
    description:
      'Inspect submitted organization details and location proof imagery to approve or reject banks.',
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
    if (queryRole && ROLES.some((r) => r.id === queryRole)) {
      setSelectedRole(queryRole)
      if (queryRole === 'ADMIN') setAuthMode('login')
    }
  }, [queryRole])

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
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* LEFT BRAND PANEL (MSCI Obsidian + Subtle Teal Mesh) */}
      <aside className="relative hidden lg:flex lg:col-span-6 msci-hero-bg text-white flex-col justify-between p-12 overflow-hidden">
        <MsciNetworkMesh />

        <div className="relative z-10 flex items-center justify-between">
          <OrbitLogo light />
          <span className="rounded-full bg-[#0FA89A]/15 text-[#2DD4BF] border border-[#0FA89A]/30 px-3.5 py-1 text-xs font-semibold">
            Role-Based Portal
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-6 my-auto">
          <div className="space-y-3">
            <h1 className="text-3xl xl:text-4xl font-semibold tracking-[-0.03em] leading-[1.15] text-white">
              {activeRole.headline}
            </h1>
            <p className="text-base text-white/80 leading-relaxed">
              {activeRole.description}
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            {ROLES.map((role) => {
              const Icon = role.icon
              const isSelected = role.id === selectedRole
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleRoleChange(role.id)}
                  className={`w-full px-4 py-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                    isSelected
                      ? 'bg-white/10 border-[#0FA89A] text-white'
                      : 'bg-white/[0.03] border-white/10 text-white/75 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      size={18}
                      className={isSelected ? 'text-[#2DD4BF]' : 'text-white/50'}
                    />
                    <span className="text-sm font-semibold">{role.label}</span>
                  </div>
                  {isSelected && (
                    <span className="text-xs font-medium text-[#2DD4BF]">
                      Selected
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="relative z-10 text-xs text-white/60 flex items-center justify-between border-t border-white/10 pt-5">
          <span>OrbitPay Digital Banking Network</span>
          <span>Per-Tab Isolated Session</span>
        </div>
      </aside>

      {/* RIGHT LOGIN FORM PANEL */}
      <main className="lg:col-span-6 flex flex-col justify-center px-6 sm:px-12 py-12 bg-white">
        <div className="w-full max-w-[420px] mx-auto space-y-6">
          {/* Mobile Brand Mark */}
          <div className="lg:hidden pb-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <OrbitLogo light={false} />
            <span className="text-xs font-semibold text-[#1C48F2]">
              {activeRole.shortLabel}
            </span>
          </div>

          <div>
            <p className="text-sm font-semibold text-[#1C48F2]">
              {activeRole.label} Portal
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[#111827] mt-1">
              {authMode === 'register'
                ? `Create ${activeRole.label} account`
                : 'Sign in to OrbitPay'}
            </h2>
            <p className="text-sm text-[#4B5563] mt-1.5">
              Choose your role and enter your credentials to continue.
            </p>
          </div>

          {/* Pill Role Switcher */}
          <div
            role="tablist"
            aria-label="Select login role"
            className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB]"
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
                  className={`py-2.5 px-2 rounded-full text-sm font-medium transition-all ${
                    isSelected
                      ? 'bg-[#1C48F2] text-white'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {role.shortLabel}
                </button>
              )
            })}
          </div>

          {/* Credentials Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block section-label mb-1.5">Full Name</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder={
                    selectedRole === 'BANK_MANAGEMENT'
                      ? 'e.g. Priya Nair'
                      : 'e.g. Arjun Mehta'
                  }
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="section-label">Email Address</label>
                <button
                  type="button"
                  onClick={handleFillDemo}
                  className="text-xs font-semibold text-[#0FA89A] hover:text-[#0D9488]"
                >
                  Autofill demo
                </button>
              </div>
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
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#111827] p-1"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-sm font-semibold"
            >
              {loading ? (
                <Spinner size={16} color="white" />
              ) : (
                <>
                  <span>
                    {authMode === 'register'
                      ? `Create ${activeRole.label} Account`
                      : `Sign In as ${activeRole.label}`}
                  </span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-xs sm:text-sm">
            <span className="text-[#6B7280] truncate">
              Demo: {activeRole.demoEmail}
            </span>
            {activeRole.canRegister && (
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                className="font-semibold text-[#1C48F2] hover:underline flex-shrink-0 ml-2"
              >
                {authMode === 'login' ? 'Create account' : 'Sign in'}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
