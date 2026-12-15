import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Home,
  Smartphone,
  MessageSquare,
  FileText,
  Landmark,
  Settings,
  Plus,
  Send,
  RefreshCw,
  Download,
  CheckCircle2,
  Clock,
  XCircle,
  Lock,
  Key,
  UserCheck,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Check,
  Copy,
  Eye,
  EyeOff,
  Wifi,
  X,
  LogOut,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../store/authStore.jsx'
import PortalHeader from '../components/PortalHeader.jsx'
import BankingLoader from '../components/BankingLoader.jsx'
import PhotoUploadField from '../components/PhotoUploadField.jsx'
import DocumentUploadField from '../components/DocumentUploadField.jsx'
import { lookupIndianPincode } from '../utils/pincodeLookup.js'
import { exportLedgerPdf } from '../utils/ledgerPdf.js'
import GpayUpiView from '../components/GpayUpiView.jsx'
import BankLogoBadge from '../components/BankLogoBadge.jsx'
import Spinner from '../components/Spinner.jsx'
import { Wallet, Banknote, Zap } from 'lucide-react'
import {
  getApprovedBanks,
  applyForBankAccount,
  getMyBankRequests,
  getMyVirtualCards,
  getMyWallet,
  addTestFunds,
  getLedgerStatement,
  exportLedgerCsv,
  getTransfers,
  getMyProfile,
  updateMyProfile,
  setUserPin,
  setSecurityPin,
  verifySecurityPin,
  setAtmPin,
  changePassword,
  getMyUpiProfile,
} from '../api/customer'
import { notifyPortalNotificationsUpdated } from '../api/notifications'

const SIDEBAR_ITEMS = [
  { id: 'home', label: 'Home', icon: Home, desc: 'Accounts & banks overview' },
  { id: 'upi', label: 'UPI', icon: Smartphone, desc: 'UPI ID, QR, GPay chats & pay' },
  { id: 'statements', label: 'Mini Statements', icon: FileText, desc: 'Ledger passbook & exports' },
  { id: 'account_details', label: 'Account Details', icon: Landmark, desc: 'Linked banks, limits & KYC' },
  { id: 'settings', label: 'Settings', icon: Settings, desc: 'Phone, PIN & password' },
]

function StatusTag({ status }) {
  const raw = String(status || '').trim()
  const s = raw.toUpperCase()
  const label = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : ''
  const dotColor =
    s === 'APPROVED' || s === 'COMPLETED' || s === 'ACTIVE'
      ? 'bg-[#10B981]'
      : s === 'REJECTED' || s === 'FAILED'
      ? 'bg-[#EF4444]'
      : 'bg-[#F59E0B]'

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] px-3 py-1 text-xs font-semibold">
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{label}</span>
    </span>
  )
}

function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function Orbit3DCard({ primaryAccount, virtualCard, profile, showCardSecrets }) {
  const cardRef = useRef(null)
  const glareRef = useRef(null)
  const stateRef = useRef({
    targetX: 0,
    targetY: 0,
    curX: 0,
    curY: 0,
    dragging: false,
    startX: 0,
    startY: 0,
    baseRotX: 0,
    baseRotY: 0,
    rafId: null,
  })

  useEffect(() => {
    const s = stateRef.current
    const tick = () => {
      s.curX += (s.targetX - s.curX) * 0.14
      s.curY += (s.targetY - s.curY) * 0.14
      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(1000px) rotateX(${s.curX.toFixed(3)}deg) rotateY(${s.curY.toFixed(3)}deg)`
      }
      if (
        Math.abs(s.targetX - s.curX) > 0.01 ||
        Math.abs(s.targetY - s.curY) > 0.01 ||
        s.dragging
      ) {
        s.rafId = requestAnimationFrame(tick)
      } else {
        s.rafId = null
      }
    }
    s.ensureTick = () => {
      if (!s.rafId) s.rafId = requestAnimationFrame(tick)
    }
    return () => {
      if (s.rafId) cancelAnimationFrame(s.rafId)
    }
  }, [])

  const updateGlare = (clientX, clientY) => {
    if (!cardRef.current || !glareRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const px = ((clientX - rect.left) / rect.width) * 100
    const py = ((clientY - rect.top) / rect.height) * 100
    glareRef.current.style.background = `radial-gradient(circle at ${px}% ${py}%, rgba(255,255,255,0.22), transparent 60%)`
    glareRef.current.style.opacity = '1'
  }

  const handlePointerDown = (e) => {
    const s = stateRef.current
    s.dragging = true
    s.startX = e.clientX
    s.startY = e.clientY
    s.baseRotX = s.targetX
    s.baseRotY = s.targetY
    e.currentTarget.setPointerCapture?.(e.pointerId)
    s.ensureTick?.()
  }

  const handlePointerMove = (e) => {
    const s = stateRef.current
    if (!cardRef.current) return
    updateGlare(e.clientX, e.clientY)
    if (s.dragging) {
      const dx = e.clientX - s.startX
      const dy = e.clientY - s.startY
      s.targetY = s.baseRotY + dx * 0.45
      s.targetX = Math.max(-45, Math.min(45, s.baseRotX - dy * 0.35))
    } else {
      const rect = cardRef.current.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width - 0.5
      const ny = (e.clientY - rect.top) / rect.height - 0.5
      s.targetY = nx * 24
      s.targetX = -ny * 20
    }
    s.ensureTick?.()
  }

  const handlePointerUpOrLeave = () => {
    const s = stateRef.current
    s.dragging = false
    s.targetX = 0
    s.targetY = 0
    if (glareRef.current) glareRef.current.style.opacity = '0'
    s.ensureTick?.()
  }

  return (
    <div
      ref={cardRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrLeave}
      onPointerCancel={handlePointerUpOrLeave}
      onPointerLeave={handlePointerUpOrLeave}
      style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
      className={`relative overflow-hidden select-none cursor-grab active:cursor-grabbing rounded-2xl p-5 text-white shadow-[0_18px_40px_rgba(0,0,0,0.22)] flex flex-col justify-between aspect-[1.68/1] w-full max-w-[390px] mx-auto transition-colors ${
        virtualCard?.status === 'FROZEN'
          ? 'bg-gradient-to-br from-[#3A3A3C] via-[#2C2C2E] to-[#1C1C1E]'
          : 'bg-gradient-to-br from-[#1C1C1E] via-[#111113] to-[#000000]'
      }`}
    >
      <div
        ref={glareRef}
        style={{ opacity: 0, transition: 'opacity 200ms ease' }}
        className="pointer-events-none absolute inset-0 z-10"
      />

      <div className="flex items-center justify-between relative z-20">
        <span className="text-sm font-semibold tracking-tight">OrbitPay</span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/70 truncate max-w-[170px]">
            {virtualCard?.bankName || primaryAccount?.bankName || 'ORBITPAY PRIVATE'}
          </span>
          {virtualCard?.network && (
            <span className="px-2 py-0.5 rounded bg-white/10 border border-white/20 text-[10px] font-semibold">
              {virtualCard.network}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 my-2 relative z-20">
        <div className="w-9 h-7 rounded-md bg-gradient-to-br from-[#E5E7EB] via-[#D1D5DB] to-[#9CA3AF] opacity-90" />
        <Wifi size={16} className="rotate-90 text-white/65" />
      </div>

      <p className="font-mono text-base sm:text-lg tracking-[0.18em] font-semibold relative z-20">
        {virtualCard?.cardNumber
          ? showCardSecrets
            ? virtualCard.cardNumber.replace(/[^0-9]/g, '').replace(/(.{4})/g, '$1 ').trim()
            : `••••  ••••  ••••  ${virtualCard.cardNumber.slice(-4)}`
          : showCardSecrets
            ? primaryAccount?.accountNumber
              ? primaryAccount.accountNumber.replace(/(.{4})/g, '$1  ').trim()
              : 'Not issued yet'
            : primaryAccount?.accountNumber
              ? `••••  ••••  ${primaryAccount.accountNumber.slice(-4)}`
              : '••••  ••••  ••••  ••••'}
      </p>

      <div className="flex items-end justify-between pt-2 border-t border-white/10 text-xs relative z-20">
        <div>
          <p className="text-[9px] font-mono uppercase tracking-widest text-white/50">
            Cardholder
          </p>
          <p className="font-semibold mt-0.5 truncate max-w-[180px]">
            {virtualCard?.cardHolderName || profile?.displayName || 'Account Holder'}
          </p>
        </div>
        <div className="flex items-end gap-5">
          <div>
            <p className="text-[9px] font-mono uppercase tracking-widest text-white/50">
              EXP
            </p>
            <p className="font-mono font-semibold mt-0.5">
              {virtualCard?.expiryMonth && virtualCard?.expiryYear
                ? `${virtualCard.expiryMonth}/${String(virtualCard.expiryYear).slice(-2)}`
                : '--/--'}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-mono uppercase tracking-widest text-white/50">
              CVV
            </p>
            <p className="font-mono font-semibold mt-0.5">
              {showCardSecrets && virtualCard?.cvv ? virtualCard.cvv : '•••'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function AppleSelectField({ label, required, options, value, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const selectedLabel = value || options[0] || ''

  return (
    <div ref={ref} className="relative">
      <label className="text-xs font-medium text-[#6E6E73] block mb-1.5">
        {label}
        {required ? ' *' : ''}
      </label>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`w-full rounded-xl bg-[#F5F5F7] border px-4 py-2.5 text-sm text-[#1D1D1F] flex items-center justify-between transition-colors ${
          open ? 'bg-white border-[#0071E3]' : 'border-transparent hover:bg-[#ECECEE]'
        }`}
      >
        <span className="font-medium truncate">{selectedLabel}</span>
        <ChevronDown
          size={16}
          className={`text-[#6E6E73] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-white shadow-[0_12px_36px_rgba(0,0,0,0.12)] border border-black/[0.06] p-1.5 space-y-0.5">
          {options.map((opt) => {
            const active = selectedLabel === opt
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onChange(opt)
                  setOpen(false)
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm text-left transition-colors ${
                  active
                    ? 'bg-[#0071E3] text-white font-semibold'
                    : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                }`}
              >
                <span>{opt}</span>
                {active && <Check size={14} strokeWidth={2.5} />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function matchesFieldPattern(pattern, value) {
  if (!pattern || !value) return true
  try {
    return new RegExp(pattern).test(String(value))
  } catch {
    return true
  }
}

function renderBankFormFields(bank, formValues, setFormValues) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {(bank?.formSchema || []).map((field, idx) => {
        const colClass = field.width === 'full' ? 'sm:col-span-2' : 'sm:col-span-1'
        const fieldKey = `${field.name}-${idx}`

        if (field.type === 'section') {
          return (
            <div key={fieldKey} className="sm:col-span-2 pt-2 pb-1.5 border-b border-black/[0.06]">
              <p className="text-[15px] font-semibold text-[#1D1D1F]">{field.label}</p>
              {field.placeholder && (
                <p className="text-xs text-[#6E6E73] mt-0.5">{field.placeholder}</p>
              )}
            </div>
          )
        }
        if (field.type === 'document' || field.type === 'file') {
          return (
            <div key={fieldKey} className={colClass}>
              <DocumentUploadField
                label={field.label}
                required={field.required}
                value={formValues[field.name] || ''}
                onChange={(val) =>
                  setFormValues((prev) => ({ ...prev, [field.name]: val }))
                }
                helperText={field.placeholder || 'Upload PDF or Image (PNG/JPG, max 2 MB)'}
              />
            </div>
          )
        }
        if (field.type === 'photo') {
          return (
            <div key={fieldKey} className={colClass}>
              <PhotoUploadField
                label={`${field.label}${field.required ? ' *' : ''}`}
                value={formValues[field.name] || ''}
                onChange={(val) =>
                  setFormValues((prev) => ({ ...prev, [field.name]: val }))
                }
                hint="Upload or capture customer photo"
              />
            </div>
          )
        }
        if (field.type === 'select' && field.options?.length) {
          return (
            <div key={fieldKey} className={colClass}>
              <AppleSelectField
                label={field.label}
                required={field.required}
                options={field.options}
                value={formValues[field.name] || ''}
                onChange={(val) =>
                  setFormValues((prev) => ({ ...prev, [field.name]: val }))
                }
              />
            </div>
          )
        }
        if (field.type === 'radio' && field.options?.length) {
          const val = formValues[field.name] || ''
          return (
            <div key={fieldKey} className={colClass}>
              <label className="text-xs font-medium text-[#6E6E73] block mb-2">
                {field.label}
                {field.required ? ' *' : ''}
              </label>
              <div className="flex flex-wrap gap-2">
                {field.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setFormValues((prev) => ({ ...prev, [field.name]: opt }))
                    }
                    className={`px-4 py-2 rounded-full text-xs font-medium transition-colors ${
                      val === opt
                        ? 'bg-[#0071E3] text-white'
                        : 'bg-[#ECECEE] text-[#1D1D1F] hover:bg-[#E2E2E6]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )
        }
        if (field.type === 'checkbox') {
          return (
            <div key={fieldKey} className={colClass}>
              <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F5F5F7] cursor-pointer text-sm text-[#1D1D1F]">
                <input
                  type="checkbox"
                  checked={Boolean(formValues[field.name])}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      [field.name]: e.target.checked ? 'Yes' : '',
                    }))
                  }
                  className="accent-[#0071E3] w-4 h-4"
                />
                <span>
                  {field.label}
                  {field.required ? ' *' : ''}
                </span>
              </label>
            </div>
          )
        }
        if (field.type === 'textarea') {
          return (
            <div key={fieldKey} className={colClass}>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1.5">
                {field.label}
                {field.required ? ' *' : ''}
              </label>
              <textarea
                rows={3}
                className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2.5 text-sm text-[#1D1D1F] transition-colors"
                placeholder={field.placeholder || ''}
                value={formValues[field.name] || ''}
                onChange={(e) =>
                  setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                }
              />
            </div>
          )
        }
        const isAutoGeoField = ['state', 'district', 'city', 'taluk'].includes(
          String(field.name || '').toLowerCase()
        )
        const isPan = field.name === 'pan_number'
        const isAadhaar = field.name === 'aadhaar_number'
        const isMobile = field.name === 'mobile_number' || field.type === 'tel'

        // Per-field inline hint shown below the input
        let fieldHint = null
        const currentVal = formValues[field.name] || ''
        if (isPan && currentVal && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(currentVal)) {
          fieldHint = 'Must be 10 characters: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)'
        } else if (isAadhaar) {
          const digits = currentVal.replace(/-/g, '')
          if (currentVal && digits.length !== 12) {
            fieldHint = 'Must be 12 digits in format XXXX-XXXX-XXXX'
          }
        } else if (isMobile && currentVal && !/^[6-9][0-9]{9}$/.test(currentVal)) {
          fieldHint = 'Must be 10 digits starting with 6, 7, 8, or 9'
        } else if (field.pattern && currentVal && !matchesFieldPattern(field.pattern, currentVal)) {
          fieldHint = field.patternMessage || 'Value does not match required format'
        }

        return (
          <div key={fieldKey} className={colClass}>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1.5">
              {field.label}
              {field.required ? ' *' : ''}
            </label>
            <input
              type={
                field.type === 'date'
                  ? 'date'
                  : field.type === 'email'
                  ? 'email'
                  : field.type === 'number'
                  ? 'number'
                  : 'text'
              }
              readOnly={isAutoGeoField}
              disabled={isAutoGeoField}
              maxLength={isPan ? 10 : isAadhaar ? 14 : isMobile ? 10 : undefined}
              className={`w-full rounded-xl border px-4 py-2.5 text-sm transition-colors ${
                isAutoGeoField
                  ? 'bg-[#F5F5F7]/75 text-[#6E6E73] cursor-not-allowed border-transparent'
                  : fieldHint
                  ? 'bg-[#FFF5F5] border-red-300 text-[#1D1D1F] focus:outline-none focus:border-red-400'
                  : 'bg-[#F5F5F7] text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] focus:outline-none border-transparent'
              }`}
              placeholder={isAutoGeoField ? field.label : field.placeholder || ''}
              value={formValues[field.name] || ''}
              onChange={async (e) => {
                if (isAutoGeoField) return
                let val = e.target.value

                if (isPan) {
                  val = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
                } else if (isAadhaar) {
                  const digits = val.replace(/[^0-9]/g, '').slice(0, 12)
                  if (digits.length <= 4) {
                    val = digits
                  } else if (digits.length <= 8) {
                    val = `${digits.slice(0, 4)}-${digits.slice(4)}`
                  } else {
                    val = `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`
                  }
                } else if (isMobile) {
                  val = val.replace(/[^0-9]/g, '').slice(0, 10)
                }

                setFormValues((prev) => ({ ...prev, [field.name]: val }))

                if (field.name.toLowerCase().includes('pincode')) {
                  const pin = val.replace(/[^0-9]/g, '')
                  if (pin.length === 6) {
                    const geo = await lookupIndianPincode(pin)
                    if (geo) {
                      setFormValues((prev) => ({
                        ...prev,
                        [field.name]: pin,
                        state: geo.state,
                        district: geo.district,
                        city: geo.city,
                        taluk: geo.taluk || geo.city,
                      }))
                    }
                  }
                }
              }}
            />
            {fieldHint && (
              <p className="text-[11px] text-red-500 mt-1 ml-1">{fieldHint}</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function CustomerDashboard() {
  const { logout } = useAuth()
  const [activeNav, setActiveNav] = useState('home')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showCardSecrets, setShowCardSecrets] = useState(false)

  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState(null)
  const [wallet, setWallet] = useState(null)
  const [upiProfile, setUpiProfile] = useState(null)
  const [approvedBanks, setApprovedBanks] = useState([])
  const [myRequests, setMyRequests] = useState([])
  const [transfers, setTransfers] = useState([])
  const [statementEntries, setStatementEntries] = useState([])
  const [statementFilter, setStatementFilter] = useState('ALL')

  // Apply Bank Account Modal state
  const [pickedOnboardingBank, setPickedOnboardingBank] = useState(null)
  const [selectedBank, setSelectedBank] = useState(null)
  const [formValues, setFormValues] = useState({})
  const [submittingApp, setSubmittingApp] = useState(false)

  // View KYC Details modal in Account Details
  const [expandedRequest, setExpandedRequest] = useState(null)

  // Settings form state
  const [isEditingSettings, setIsEditingSettings] = useState(false)
  const [showEditPinModal, setShowEditPinModal] = useState(false)
  const [editUnlockPin, setEditUnlockPin] = useState('')
  const [verifyingUnlockPin, setVerifyingUnlockPin] = useState(false)

  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const [oldPin, setOldPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [savingPin, setSavingPin] = useState(false)

  const [oldSecurityPin, setOldSecurityPin] = useState('')
  const [newSecurityPin, setNewSecurityPin] = useState('')
  const [savingSecurityPin, setSavingSecurityPin] = useState(false)

  const [oldAtmPin, setOldAtmPin] = useState('')
  const [newAtmPin, setNewAtmPin] = useState('')
  const [savingAtmPin, setSavingAtmPin] = useState(false)

  const [oldPass, setOldPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [savingPass, setSavingPass] = useState(false)

  // Faucet
  const [addingFunds, setAddingFunds] = useState(false)
  const [exportingCsv, setExportingCsv] = useState(false)
  const [virtualCards, setVirtualCards] = useState([])

  const loadData = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    try {
      const [prof, wlt, banks, reqs, upi, cards] = await Promise.all([
        getMyProfile(),
        getMyWallet(),
        getApprovedBanks(),
        getMyBankRequests(),
        getMyUpiProfile().catch(() => ({ registered: false, profile: null })),
        getMyVirtualCards().catch(() => []),
      ])
      setVirtualCards(Array.isArray(cards) ? cards : [])
      setProfile(prof)
      setEditName(prof?.displayName || '')
      setEditPhone(prof?.phoneNumber || '')
      setWallet(wlt)
      setApprovedBanks(Array.isArray(banks) ? banks : [])
      setMyRequests(Array.isArray(reqs) ? reqs : [])
      setUpiProfile(upi?.registered ? upi.profile : null)

      const [txPage, stmtPage] = await Promise.all([
        getTransfers({ page: 0, size: 30 }),
        getLedgerStatement(0, 40),
      ])
      setTransfers(txPage?.content || [])
      setStatementEntries(stmtPage?.content || [])
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load customer portal', {
        id: 'customer-load-err',
      })
    } finally {
      if (!silent) setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadData(false)
  }, [loadData])

  const approvedAccounts = myRequests.filter((r) => r.status === 'APPROVED')
  const pendingRequests = myRequests.filter((r) => r.status === 'PENDING')

  const handleOpenApply = (bank) => {
    const existing = myRequests.find(
      (r) => r.bankId === bank.id && (r.status === 'PENDING' || r.status === 'APPROVED')
    )
    if (existing) {
      toast.error(`You already have a ${existing.status.toLowerCase()} account at ${bank.bankName}`)
      return
    }
    if (!bank.formSchema || bank.formSchema.length === 0) {
      toast.error(`${bank.bankName} has not published its account creation form yet`)
      return
    }
    const defaults = {}
      ; (bank.formSchema || []).forEach((f) => {
        if (f.type === 'select' && f.options?.length) {
          defaults[f.name] = f.options[0]
        } else {
          defaults[f.name] = ''
        }
      })
    setFormValues(defaults)
    setSelectedBank(bank)
  }

  const handleSubmitApplication = async (e) => {
    e.preventDefault()
    if (!selectedBank) return
    for (const field of selectedBank.formSchema || []) {
      if (field.type === 'section') continue
      if (field.required && !String(formValues[field.name] || '').trim()) {
        toast.error(`Please provide ${field.label}`)
        return
      }
      // PAN: 10-char alphanumeric (5 letters, 4 digits, 1 letter)
      if (field.name === 'pan_number' && formValues.pan_number) {
        if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(formValues.pan_number)) {
          toast.error('PAN Card must be 10 characters: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)')
          return
        }
      }
      // Aadhaar: 12 digits in XXXX-XXXX-XXXX format
      if (field.name === 'aadhaar_number' && formValues.aadhaar_number) {
        const digits = formValues.aadhaar_number.replace(/-/g, '')
        if (!/^\d{12}$/.test(digits)) {
          toast.error('Aadhaar must be 12 digits in format XXXX-XXXX-XXXX')
          return
        }
      }
      // Mobile: 10 digits starting with 6, 7, 8, or 9
      if (field.name === 'mobile_number' && formValues.mobile_number) {
        if (!/^[6-9][0-9]{9}$/.test(formValues.mobile_number)) {
          toast.error('Mobile number must be 10 digits and start with 6, 7, 8, or 9')
          return
        }
      }
      // Custom Regex Pattern from Bank Form Builder
      if (field.pattern && formValues[field.name]) {
        if (!matchesFieldPattern(field.pattern, formValues[field.name])) {
          toast.error(field.patternMessage || `${field.label} does not match required format`)
          return
        }
      }
    }
    setSubmittingApp(true)
    try {
      await applyForBankAccount(selectedBank.id, formValues)
      notifyPortalNotificationsUpdated()
      toast.success(`Account request submitted to ${selectedBank.bankName}`)
      setSelectedBank(null)
      setFormValues({})
      loadData(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit application')
    } finally {
      setSubmittingApp(false)
    }
  }

  const handleAddFunds = async () => {
    setAddingFunds(true)
    try {
      const updated = await addTestFunds()
      setWallet(updated)
      notifyPortalNotificationsUpdated()
      toast.success('₹1,000.00 credited to account')
      loadData(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to credit funds')
    } finally {
      setAddingFunds(false)
    }
  }

  const handleDownloadStatement = async () => {
    setExportingCsv(true)
    try {
      const bankMatch = approvedBanks.find(
        (b) => b.id === primaryAccount?.bankId || b.bankName === primaryAccount?.bankName
      )
      await exportLedgerPdf({
        bankName: primaryAccount?.bankName || 'STATE BANK OF INDIA',
        bankLogo: primaryAccount?.bankLogo || bankMatch?.bankLogo || '',
        customerName: profile?.displayName || 'Customer',
        customerEmail: profile?.email || '',
        accountNumber: primaryAccount?.accountNumber || profile?.paymentId || '',
        phoneNumber: profile?.phoneNumber || upiProfile?.phoneNumber || '',
        accountType: 'Savings Account',
        balanceFormatted: wallet?.formattedBalance || '₹0.00',
        entries: statementEntries,
      })
      toast.success('PDF statement downloaded')
    } catch {
      toast.error('Failed to generate PDF statement')
    } finally {
      setExportingCsv(false)
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    const lockedName = profile?.displayName?.trim()
    const lockedPhone = (profile?.phoneNumber || upiProfile?.phoneNumber || '').trim()
    const nextName = lockedName || editName.trim()
    const nextPhone = lockedPhone || editPhone.trim()

    if (!nextName || nextName.length < 2) {
      toast.error('Enter your display name (min 2 characters)')
      return
    }
    setSavingProfile(true)
    try {
      const updated = await updateMyProfile({
        displayName: nextName,
        phoneNumber: nextPhone,
      })
      setProfile(updated)
      toast.success('Profile and linked mobile number updated')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSavePin = async (e) => {
    e.preventDefault()
    if (profile?.pinSet && !/^\d{4,6}$/.test(oldPin)) {
      toast.error('Enter your current 4 or 6 digit UPI PIN')
      return
    }
    if (!/^(\d{4}|\d{6})$/.test(newPin)) {
      toast.error('UPI Payments PIN must be 4 or 6 numeric digits')
      return
    }
    setSavingPin(true)
    try {
      await setUserPin(newPin, profile?.pinSet ? oldPin : null)
      toast.success(profile?.pinSet ? 'UPI Payments PIN updated' : 'UPI Payments PIN set')
      setOldPin('')
      setNewPin('')
      loadData(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update UPI PIN')
    } finally {
      setSavingPin(false)
    }
  }

  const handleSaveSecurityPin = async (e) => {
    e.preventDefault()
    if (profile?.securityPinSet && !/^(\d{4}|\d{6})$/.test(oldSecurityPin)) {
      toast.error('Enter your current 4 or 6 digit Account Security PIN')
      return
    }
    if (!/^(\d{4}|\d{6})$/.test(newSecurityPin)) {
      toast.error('Account Security PIN must be 4 or 6 numeric digits')
      return
    }
    setSavingSecurityPin(true)
    try {
      await setSecurityPin(newSecurityPin, profile?.securityPinSet ? oldSecurityPin : null)
      toast.success(
        profile?.securityPinSet
          ? 'Account Security PIN updated'
          : 'Account Security PIN set'
      )
      setOldSecurityPin('')
      setNewSecurityPin('')
      loadData(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update Account Security PIN')
    } finally {
      setSavingSecurityPin(false)
    }
  }

  const handleSaveAtmPin = async (e) => {
    e.preventDefault()
    if (profile?.atmPinSet && !/^\d{4}$/.test(oldAtmPin)) {
      toast.error('Enter your current 4-digit ATM Card PIN')
      return
    }
    if (!/^\d{4}$/.test(newAtmPin)) {
      toast.error('ATM Card PIN must be exactly 4 numeric digits')
      return
    }
    setSavingAtmPin(true)
    try {
      await setAtmPin(newAtmPin, profile?.atmPinSet ? oldAtmPin : null)
      toast.success(profile?.atmPinSet ? 'ATM Card PIN updated' : 'ATM Card PIN set')
      setOldAtmPin('')
      setNewAtmPin('')
      loadData(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update ATM Card PIN')
    } finally {
      setSavingAtmPin(false)
    }
  }

  const handleToggleSettingsEdit = () => {
    if (isEditingSettings) {
      setIsEditingSettings(false)
      return
    }
    if (profile?.securityPinSet) {
      setEditUnlockPin('')
      setShowEditPinModal(true)
    } else {
      setIsEditingSettings(true)
    }
  }

  const handleVerifyUnlockPin = async (e) => {
    e.preventDefault()
    if (!/^(\d{4}|\d{6})$/.test(editUnlockPin)) {
      toast.error('Enter your 4 or 6 digit Account Security PIN')
      return
    }
    setVerifyingUnlockPin(true)
    try {
      await verifySecurityPin(editUnlockPin)
      setShowEditPinModal(false)
      setEditUnlockPin('')
      setIsEditingSettings(true)
      toast.success('Settings unlocked for editing')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Incorrect Account Security PIN')
    } finally {
      setVerifyingUnlockPin(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (!oldPass || newPass.length < 6) {
      toast.error('Enter current password and a new password (min 6 characters)')
      return
    }
    setSavingPass(true)
    try {
      await changePassword(oldPass, newPass)
      toast.success('Password changed successfully')
      setOldPass('')
      setNewPass('')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password')
    } finally {
      setSavingPass(false)
    }
  }

  const filteredStatements = statementEntries.filter((entry) => {
    if (statementFilter === 'ALL') return true
    return entry.direction === statementFilter
  })

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f5f7]">
        <PortalHeader />
        <BankingLoader
          title="OrbitPay Customer Portal"
          subtitle="Loading bank accounts, UPI workspace, and ledger statements..."
        />
      </div>
    )
  }

  const currentNavMeta = SIDEBAR_ITEMS.find((i) => i.id === activeNav) || SIDEBAR_ITEMS[0]
  const hourNow = new Date().getHours()
  const greetingPrefix =
    hourNow < 12 ? 'Good morning' : hourNow < 17 ? 'Good afternoon' : 'Good evening'
  const primaryAccount = approvedAccounts[0] || null
  const primaryUpi = upiProfile ? upiProfile.upiId : profile?.paymentId || ''

  const handleCopyUpi = () => {
    if (!primaryUpi) return
    navigator.clipboard?.writeText(primaryUpi)
    toast.success('Copied UPI handle')
  }

  const needsFirstBankAccount = myRequests.length === 0

  if (needsFirstBankAccount) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col">
        <PortalHeader onRefresh={() => loadData(true)} refreshing={refreshing} hideNotifications />

        <main
          className={`w-full mx-auto px-4 sm:px-8 py-10 space-y-8 transition-all duration-500 ${
            selectedBank ? 'max-w-[1360px]' : 'max-w-6xl'
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={logout}
              className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-1.5 transition-colors"
            >
              <span className="w-5 h-5 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                <ChevronLeft size={12} strokeWidth={2.4} />
              </span>
              <span>Back to Login</span>
            </button>
          </div>

          <div className="space-y-1 text-center">
            <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F]">
              Open Your First Bank Account.
            </h1>
          </div>

          <div className="flex flex-col lg:flex-row items-start justify-center">
            {/* Left Half: Available Partner Banks Selector & Select Bank Button */}
            <div
              className={`w-full max-w-xl mx-auto lg:mx-0 space-y-6 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                selectedBank
                  ? 'lg:w-[38%] lg:max-w-none lg:sticky lg:top-20 lg:self-start'
                  : 'lg:w-[576px]'
              }`}
            >
              <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] overflow-hidden">
                <div className="px-6 py-4 border-b border-black/[0.06] flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#6E6E73]">Available Partner Banks</p>
                  <span className="text-xs font-medium text-[#6E6E73]">
                    {approvedBanks.length} available
                  </span>
                </div>
                {approvedBanks.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6E6E73]">
                    No Admin-approved banks are available yet. Please check back once a bank is approved.
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.06]">
                    {approvedBanks.map((bank) => {
                      const isPicked = pickedOnboardingBank?.id === bank.id
                      return (
                        <div
                          key={bank.id}
                          onClick={() => {
                            if (isPicked) {
                              setPickedOnboardingBank(null)
                              if (selectedBank?.id === bank.id) setSelectedBank(null)
                            } else {
                              setPickedOnboardingBank(bank)
                              if (selectedBank && selectedBank.id !== bank.id) {
                                setSelectedBank(null)
                              }
                            }
                          }}
                          className={`p-5 sm:px-6 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                            isPicked ? 'bg-[#F5F5F7]' : 'hover:bg-[#F5F5F7]/60'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <BankLogoBadge bankName={bank.bankName} bankLogo={bank.bankLogo} size={40} />
                            <div className="space-y-0.5 min-w-0">
                              <h3 className="text-base font-bold text-[#1D1D1F]">{bank.bankName}</h3>
                            </div>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-full border-[1.5px] flex items-center justify-center flex-shrink-0 transition-colors ${
                              isPicked
                                ? 'bg-[#0071E3] border-[#0071E3] text-white'
                                : 'border-[#D1D5DB] text-transparent'
                            }`}
                          >
                            <CheckCircle2 size={14} strokeWidth={2.4} />
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Centered Select Bank Button Outside List */}
              {approvedBanks.length > 0 && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={!pickedOnboardingBank}
                    onClick={() => pickedOnboardingBank && handleOpenApply(pickedOnboardingBank)}
                    className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold px-7 py-2.5 inline-flex items-center gap-2 shadow-sm transition-colors"
                  >
                    <span>
                      {pickedOnboardingBank
                        ? `Select Bank - ${pickedOnboardingBank.bankName}`
                        : 'Select Bank'}
                    </span>
                    <span className="w-5 h-5 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                      <ChevronRight size={12} strokeWidth={2.4} />
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Right Half: Bank Management Account Creation Form */}
            <div
              className={`w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                selectedBank
                  ? 'lg:w-[62%] lg:pl-8 mt-8 lg:mt-0 opacity-100 translate-x-0'
                  : 'lg:w-0 lg:pl-0 mt-0 opacity-0 translate-x-6 overflow-hidden max-h-0 pointer-events-none'
              }`}
            >
              {selectedBank && (
                <div className="bg-white rounded-[28px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.05] overflow-hidden">
                  <div className="px-6 py-5 border-b border-black/[0.06] flex items-center gap-3">
                    <BankLogoBadge bankName={selectedBank.bankName} bankLogo={selectedBank.bankLogo} size={36} />
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                        Account Creation Form — {selectedBank.bankName}
                      </h2>
                    </div>
                  </div>
                  <form onSubmit={handleSubmitApplication} className="p-6 space-y-4">
                    {renderBankFormFields(selectedBank, formValues, setFormValues)}

                    <div className="pt-4 flex items-center justify-end border-t border-black/[0.06]">
                      <button
                        type="submit"
                        disabled={submittingApp}
                        className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold py-2.5 px-6 inline-flex items-center gap-2 transition-colors"
                      >
                        {submittingApp ? (
                          <Spinner size={15} color="white" />
                        ) : (
                          <>
                            <span>Submit KYC Application</span>
                            <span className="w-5 h-5 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                              <Send size={10} strokeWidth={2.2} />
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col">
      <PortalHeader
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onRefresh={() => loadData(true)}
        refreshing={refreshing}
      />

      <div className="flex-1 flex relative">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/30 backdrop-blur-[2px] lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* LEFT SIDEBAR NAVIGATION (APPLE-STYLE, COLLAPSIBLE) */}
        <aside
          className={`fixed lg:sticky top-12 left-0 z-30 h-[calc(100vh-3rem)] bg-[#f5f5f7] border-r border-black/[0.08] flex flex-col justify-between transition-all duration-200 flex-shrink-0 overflow-hidden ${
            sidebarOpen
              ? 'w-64 translate-x-0'
              : 'w-64 -translate-x-full lg:translate-x-0 lg:w-0 lg:border-r-0'
          }`}
        >
          <div className="p-4 space-y-5 overflow-y-auto w-64">
            {/* 5 Customer Navigation Items */}
            <nav aria-label="Customer Sidebar" className="space-y-1.5">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive = activeNav === item.id
                const badgeCount =
                  item.id === 'statements'
                    ? statementEntries.length
                    : item.id === 'account_details'
                    ? approvedAccounts.length
                    : 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id)
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        setSidebarOpen(false)
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-left text-[13px] transition-colors ${
                      isActive
                        ? 'bg-[#0071e3] text-white'
                        : 'text-[#1d1d1f] hover:bg-black/[0.05]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon size={16} strokeWidth={1.75} className="flex-shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span
                        className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'text-[#059669] bg-[#ECFDF5]'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-black/[0.06] text-xs text-[#6E6E73] space-y-2.5 w-64">
            <div className="flex items-center justify-between">
              <span>OrbitPay Customer</span>
              <button
                type="button"
                onClick={() => loadData(true)}
                className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] pl-1.5 pr-3 py-1 inline-flex items-center gap-1.5 text-[#1D1D1F] font-semibold transition-colors"
              >
                <span className="w-5 h-5 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                  <RefreshCw size={10} strokeWidth={2.2} className={refreshing ? 'animate-spin' : ''} />
                </span>
                <span>Refresh</span>
              </button>
            </div>
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
            >
              <LogOut size={15} strokeWidth={1.85} />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT WORKSPACE (FLUSH NEXT TO SIDEBAR — NO GAP) */}
        <main className="flex-1 min-w-0 px-5 sm:px-7 py-6 w-full space-y-6">
          {/* Apple-Style Page Header */}
          {activeNav === 'home' ? (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#6E6E73]">
                OrbitPay Private{primaryAccount ? ` • ${primaryAccount.bankName}` : ''}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#1D1D1F]">
                {greetingPrefix}, {profile?.displayName || 'Customer'}.
              </h1>
            </div>
          ) : activeNav !== 'upi' ? (
            <div className="flex flex-wrap items-center justify-between gap-4 pb-2">
              <div>
                <p className="text-xs font-semibold text-[#6E6E73]">
                  {activeNav === 'statements' ? 'Double-Entry Ledger' : 'OrbitPay Customer'}
                </p>
                <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] mt-0.5">
                  {currentNavMeta.label}
                </h1>
              </div>

              {activeNav === 'statements' ? (
                <button
                  type="button"
                  onClick={handleDownloadStatement}
                  disabled={exportingCsv}
                  className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  <span className="w-6 h-6 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                    {exportingCsv ? <Spinner size={12} color="white" /> : <Download size={12} strokeWidth={2.2} />}
                  </span>
                  <span>Download PDF Statement</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleAddFunds}
                    disabled={addingFunds}
                    className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors"
                  >
                    <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                      {addingFunds ? <Spinner size={12} /> : <Plus size={12} strokeWidth={2.3} />}
                    </span>
                    <span>Add ₹1,000 Test Funds</span>
                  </button>
                  {activeNav !== 'upi' && (
                    <button
                      type="button"
                      onClick={() => setActiveNav('upi')}
                      className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors"
                    >
                      <span className="w-6 h-6 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                        <Smartphone size={12} strokeWidth={2.2} />
                      </span>
                      <span>{upiProfile ? 'Open UPI & GPay' : 'Setup UPI ID'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {/* ─── 1. HOME (APPLE.COM HERO CARDS + KPIS) ─────────────────────────── */}
          {activeNav === 'home' && (() => {
            const primaryCard =
              virtualCards.find(
                (c) =>
                  c.bankAccountRequestId === primaryAccount?.id ||
                  c.accountNumber === primaryAccount?.accountNumber
              ) ||
              virtualCards[0] ||
              null
            const isCardFrozen =
              primaryCard?.status === 'FROZEN' || wallet?.status === 'FROZEN'

            return (
            <div className="space-y-6">
              {/* Apple-Style 2-Column Hero Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Left Hero: Centered 3D OrbitPay Virtual Card */}
                <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] flex flex-col justify-between space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#6E6E73]">
                      OrbitPay Virtual Card
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        isCardFrozen ? 'text-[#0071E3]' : 'text-[#059669]'
                      }`}
                    >
                      {isCardFrozen
                        ? 'Frozen'
                        : primaryAccount
                          ? 'Active'
                          : 'Wallet Ready'}
                    </span>
                  </div>

                  {/* Interactive 60fps 3D Hover & Drag Card */}
                  <div className="py-1">
                    <Orbit3DCard
                      primaryAccount={primaryAccount}
                      virtualCard={primaryCard}
                      profile={profile}
                      showCardSecrets={showCardSecrets}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowCardSecrets((v) => !v)}
                      className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors"
                    >
                      <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                        {showCardSecrets ? (
                          <EyeOff size={12} strokeWidth={2.2} />
                        ) : (
                          <Eye size={12} strokeWidth={2.2} />
                        )}
                      </span>
                      <span>{showCardSecrets ? 'Hide Card' : 'Reveal Card'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNav('account_details')}
                      className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors"
                    >
                      <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                        <Landmark size={12} strokeWidth={2.2} />
                      </span>
                      <span>Account Details</span>
                    </button>
                  </div>
                </div>

                {/* Right Hero: Quick Overview & Actions (Balance/Account/UPI kept in Account Details only) */}
                <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] flex flex-col justify-between space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#6E6E73]">
                      OrbitPay Digital Banking
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                      {upiProfile ? 'UPI Ready' : 'Wallet Ready'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center text-center space-y-3 py-4">
                    <BankLogoBadge
                      bankName={primaryAccount?.bankName || 'OrbitPay Workspace'}
                      bankLogo={
                        primaryAccount?.bankLogo ||
                        approvedBanks.find(
                          (b) =>
                            b.id === primaryAccount?.bankId ||
                            b.bankName === primaryAccount?.bankName
                        )?.bankLogo
                      }
                      size={56}
                    />
                    <p className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1D1D1F]">
                      {primaryAccount?.bankName || 'OrbitPay Workspace'}
                    </p>
                    <p className="text-sm text-[#6E6E73] max-w-sm">
                      View your balance, account number, and UPI ID inside Account Details.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-4 border-t border-black/[0.06]">
                      <button
                        type="button"
                        onClick={() => setActiveNav('account_details')}
                        className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-4 pr-2 py-1.5 inline-flex items-center gap-2 transition-colors"
                      >
                        <span>View Account Details</span>
                        <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                          <ChevronRight size={13} strokeWidth={2.4} />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveNav('upi')}
                        className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold pl-4 pr-2 py-1.5 inline-flex items-center gap-2 shadow-sm transition-colors"
                      >
                        <span>{upiProfile ? 'Send Money / UPI' : 'Setup UPI ID'}</span>
                        <span className="w-6 h-6 rounded-full border-[1.5px] border-white/85 text-white flex items-center justify-center">
                          <ChevronRight size={13} strokeWidth={2.4} />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddFunds}
                        disabled={addingFunds}
                        className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors"
                      >
                        <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                          {addingFunds ? <Spinner size={12} /> : <Plus size={12} strokeWidth={2.4} />}
                        </span>
                        <span>Add ₹1,000 Test Funds</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="bg-white rounded-[20px] p-5 shadow-[0_2px_16px_rgba(0,0,0,0.03)] border border-black/[0.04] flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#6E6E73]">Verified Bank Accounts</p>
                    <p className="text-2xl sm:text-3xl font-bold text-[#059669] mt-2 tabular-nums">
                      {approvedAccounts.length}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                    <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                      <Landmark size={14} strokeWidth={2.1} />
                    </span>
                  </div>
                </div>

                <div className="bg-white rounded-[20px] p-5 shadow-[0_2px_16px_rgba(0,0,0,0.03)] border border-black/[0.04] flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#6E6E73]">Pending Applications</p>
                    <p className="text-2xl sm:text-3xl font-bold text-[#D97706] mt-2 tabular-nums">
                      {pendingRequests.length}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                    <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                      <Clock size={14} strokeWidth={2.1} />
                    </span>
                  </div>
                </div>

                <div className="bg-white rounded-[20px] p-5 shadow-[0_2px_16px_rgba(0,0,0,0.03)] border border-black/[0.04] flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#6E6E73]">UPI Status</p>
                    <p className="text-sm sm:text-base font-bold text-[#0071E3] mt-2 leading-snug">
                      {upiProfile ? 'Activated' : 'Not Created'}
                    </p>
                    {!upiProfile && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('upi')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0071E3] hover:underline mt-1"
                      >
                        <span>Create UPI ID</span>
                        <ChevronRight size={13} strokeWidth={2.3} />
                      </button>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                    <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                      <Zap size={14} strokeWidth={2.1} />
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Feature Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveNav('upi')}
                  className="bg-white rounded-[20px] p-5 h-full text-left shadow-[0_2px_16px_rgba(0,0,0,0.03)] border border-black/[0.04] hover:shadow-[0_6px_24px_rgba(0,0,0,0.06)] transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                      <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                        <Smartphone size={14} strokeWidth={2.1} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-[#1D1D1F] leading-snug">
                        {upiProfile ? 'UPI & GPay Chats' : 'Activate UPI ID'}
                      </p>
                      <p className="text-sm text-[#6E6E73] mt-0.5 leading-snug">
                        {upiProfile
                          ? 'Pay contacts, view QR & chat'
                          : 'Link phone & bank to start UPI'}
                      </p>
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                    <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                      <ChevronRight size={13} strokeWidth={2.3} />
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNav('statements')}
                  className="bg-white rounded-[20px] p-5 h-full text-left shadow-[0_2px_16px_rgba(0,0,0,0.03)] border border-black/[0.04] hover:shadow-[0_6px_24px_rgba(0,0,0,0.06)] transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                      <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                        <FileText size={14} strokeWidth={2.1} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-[#1D1D1F] leading-snug">
                        Mini Statements
                      </p>
                      <p className="text-sm text-[#6E6E73] mt-0.5 leading-snug">
                        Credits, debits & CSV export
                      </p>
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                    <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                      <ChevronRight size={13} strokeWidth={2.3} />
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNav('account_details')}
                  className="bg-white rounded-[20px] p-5 h-full text-left shadow-[0_2px_16px_rgba(0,0,0,0.03)] border border-black/[0.04] hover:shadow-[0_6px_24px_rgba(0,0,0,0.06)] transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                      <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                        <Landmark size={14} strokeWidth={2.1} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-[#1D1D1F] leading-snug">
                        Account Details
                      </p>
                      <p className="text-sm text-[#6E6E73] mt-0.5 leading-snug">
                        Account numbers, limits & KYC
                      </p>
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                    <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                      <ChevronRight size={13} strokeWidth={2.3} />
                    </span>
                  </span>
                </button>

                <Link
                  to="/orbit-payments"
                  className="bg-[#1D1D1F] text-white rounded-[20px] p-5 h-full text-left shadow-[0_2px_16px_rgba(0,0,0,0.08)] hover:bg-black transition-all flex items-center justify-between gap-3 md:col-span-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0">
                      <MessageSquare size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold leading-snug">
                        Orbit Payments (Offline SMS Banking)
                      </p>
                      <p className="text-sm text-white/70 mt-0.5 leading-snug">
                        Message &quot;Banking&quot; to check balance, send money, view mini-statements, or change PIN without internet.
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#0071E3] px-4 py-1.5 text-xs font-semibold flex-shrink-0">
                    Open Orbit Payments
                  </span>
                </Link>
              </div>

              {/* My Bank Accounts & Applications Table */}
              <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] overflow-hidden">
                <div className="px-6 py-4 border-b border-black/[0.06] flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#6E6E73]">
                    My Bank Accounts &amp; Applications
                  </p>
                  <span className="text-xs font-medium text-[#6E6E73]">
                    {myRequests.length} total
                  </span>
                </div>
                {myRequests.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6E6E73]">
                    No bank accounts yet. Choose any approved partner bank below to submit your KYC application.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F5F5F7]/70 border-b border-black/[0.06] text-xs text-[#6E6E73]">
                        <tr>
                          <th className="py-3.5 px-6 font-semibold">Institution</th>
                          <th className="py-3.5 px-6 font-semibold">Status</th>
                          <th className="py-3.5 px-6 font-semibold">Action / Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {myRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-[#F5F5F7]/50 transition-colors">
                            <td className="py-4 px-6 font-semibold text-[#1D1D1F]">
                              {req.bankName}
                            </td>
                            <td className="py-4 px-6">
                              <StatusTag status={req.status} />
                            </td>
                            <td className="py-4 px-6">
                              {req.status === 'APPROVED' ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveNav('upi')}
                                  className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-3.5 pr-2 py-1.5 inline-flex items-center gap-2 transition-colors"
                                >
                                  <span>Open UPI &amp; Payments</span>
                                  <span className="w-5 h-5 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                                    <ChevronRight size={11} strokeWidth={2.4} />
                                  </span>
                                </button>
                              ) : req.status === 'REJECTED' ? (
                                <span className="text-sm text-[#DC2626]">{req.rejectionReason}</span>
                              ) : (
                                <span className="text-sm text-[#6E6E73]">Pending branch review</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            )
          })()}

          {/* ─── 2. UPI (GPAY WORKSPACE + FIRST-TIME CREATOR) ───────────────── */}
          {activeNav === 'upi' && (
            <GpayUpiView
              profile={profile}
              wallet={wallet}
              transfers={transfers}
              onOpenBankDirectory={() => setActiveNav('home')}
              onOpenSettings={() => setActiveNav('settings')}
              onDataChanged={() => loadData(true)}
            />
          )}

          {/* ─── 3. MINI STATEMENTS (APPLE / iOS WALLET STYLE) ──────────────── */}
          {activeNav === 'statements' && (
            <div className="space-y-5 max-w-4xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#E8E8ED]/80">
                  {[
                    { id: 'ALL', label: `All Entries (${statementEntries.length})` },
                    { id: 'CREDIT', label: 'Credits (+)' },
                    { id: 'DEBIT', label: 'Debits (−)' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatementFilter(f.id)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                        statementFilter === f.id
                          ? 'bg-white text-[#1D1D1F] shadow-sm'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <span className="text-xs font-medium text-[#6E6E73]">
                  Double-Entry Ledger Passbook
                </span>
              </div>

              <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] overflow-hidden">
                {filteredStatements.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <FileText size={28} className="text-[#86868B] mx-auto" />
                    <p className="text-base font-semibold text-[#1D1D1F]">
                      No statement entries found
                    </p>
                    <p className="text-sm text-[#6E6E73]">
                      Add test funds or make a UPI transfer to record ledger entries.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.06]">
                    {filteredStatements.map((entry) => {
                      const isCredit = entry.direction === 'CREDIT'
                      const typeLabel = String(entry.type || '')
                        .toLowerCase()
                        .replace(/_/g, ' ')
                        .replace(/\b\w/g, (c) => c.toUpperCase())
                      return (
                        <div
                          key={entry.id}
                          className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#F5F5F7]/60 transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                isCredit
                                  ? 'bg-[#ECFDF5] text-[#059669]'
                                  : 'bg-[#F5F5F7] text-[#1D1D1F]'
                              }`}
                            >
                              {isCredit ? (
                                <ArrowDownLeft size={16} strokeWidth={2.2} />
                              ) : (
                                <ArrowUpRight size={16} strokeWidth={2.2} />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#1D1D1F] truncate">
                                {entry.description || typeLabel}
                              </p>
                              <p className="text-xs text-[#6E6E73] mt-0.5">
                                {formatDateTime(entry.createdAt)} • Ref #{entry.referenceId || entry.transactionId}
                              </p>
                            </div>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p
                              className={`text-sm font-bold tabular-nums ${
                                isCredit ? 'text-[#059669]' : 'text-[#1D1D1F]'
                              }`}
                            >
                              {isCredit ? '+' : '−'}
                              {entry.formattedAmount}
                            </p>
                            <p className="text-[11px] font-medium text-[#6E6E73] mt-0.5">
                              {typeLabel}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── 4. ACCOUNT DETAILS (APPLE / iOS GROUPED LIST) ──────────────── */}
          {activeNav === 'account_details' && (
            <div className="space-y-7 max-w-4xl mx-auto">
              {/* Group 1: OrbitPay Digital Account Summary */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1 gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#6E6E73]">
                      OrbitPay Digital Account Summary
                    </p>
                    <p className="text-[11px] text-[#86868B] mt-0.5">
                      Verified identity, settlement wallet ID, and transaction limits.
                    </p>
                  </div>
                  <StatusTag status={wallet?.status || 'ACTIVE'} />
                </div>

                <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] divide-y divide-black/[0.06] overflow-hidden">
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Account Holder</span>
                    <span className="font-semibold text-[#1D1D1F] text-right">
                      {profile?.displayName || '—'}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Registered Email</span>
                    <span className="font-medium text-[#1D1D1F] text-right">
                      {profile?.email || '—'}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Linked Mobile Number</span>
                    <span className="font-medium text-[#1D1D1F] text-right">
                      {profile?.phoneNumber || upiProfile?.phoneNumber || 'Not linked yet'}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">OrbitPay Payment ID</span>
                    <span className="font-medium text-[#0071E3] text-right">
                      {profile?.paymentId || '—'}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Active UPI ID</span>
                    <span
                      className={`font-medium text-right ${
                        upiProfile?.upiId ? 'text-[#059669]' : 'text-[#6E6E73]'
                      }`}
                    >
                      {upiProfile?.upiId || 'Not created yet'}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Available Wallet Balance</span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums text-right">
                      {wallet?.formattedBalance || '₹0.00'}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Per-Transaction Limit</span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums text-right">
                      ₹{((wallet?.perTxnLimitMinor || 0) / 100).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Daily Settlement Limit</span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums text-right">
                      ₹{((wallet?.dailyLimitMinor || 0) / 100).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#6E6E73]">Security PINs</span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          profile?.securityPinSet
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : 'bg-[#F5F5F7] text-[#6E6E73]'
                        }`}
                      >
                        Portal: {profile?.securityPinSet ? 'Set' : 'Not Set'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          profile?.atmPinSet
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : 'bg-[#F5F5F7] text-[#6E6E73]'
                        }`}
                      >
                        ATM: {profile?.atmPinSet ? 'Set' : 'Not Set'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          profile?.pinSet
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : 'bg-[#F5F5F7] text-[#6E6E73]'
                        }`}
                      >
                        UPI: {profile?.pinSet ? 'Set' : 'Not Set'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Group 2: Bank Accounts & Submitted KYC Records */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1 gap-3">
                  <p className="text-xs font-semibold text-[#6E6E73]">
                    Bank Accounts &amp; Submitted KYC Records
                  </p>
                  <span className="text-xs font-medium text-[#6E6E73]">
                    {myRequests.length} record(s)
                  </span>
                </div>

                <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] overflow-hidden">
                  {myRequests.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#6E6E73]">
                      No bank account applications found. Visit Home to open an account with a partner bank.
                    </div>
                  ) : (
                    <div className="divide-y divide-black/[0.06]">
                      {myRequests.map((req) => (
                        <div key={req.id} className="px-6 py-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                              <BankLogoBadge bankName={req.bankName} bankLogo={req.bankLogo} size={40} />
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-base font-bold text-[#1D1D1F]">
                                    {req.bankName}
                                  </h3>
                                  <StatusTag status={req.status} />
                                  {req.accountNumber && (
                                    <span className="rounded-full bg-[#F5F5F7] text-[#1D1D1F] px-3 py-0.5 text-xs font-mono font-semibold">
                                      A/C {req.accountNumber}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#6E6E73]">
                                  Submitted on {formatDateTime(req.createdAt)}
                                  {req.reviewedAt ? ` • Reviewed on ${formatDateTime(req.reviewedAt)}` : ''}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedRequest(expandedRequest === req.id ? null : req.id)
                              }
                              className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors flex-shrink-0"
                            >
                              <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                                {expandedRequest === req.id ? (
                                  <EyeOff size={11} strokeWidth={2.2} />
                                ) : (
                                  <Eye size={11} strokeWidth={2.2} />
                                )}
                              </span>
                              <span>
                                {expandedRequest === req.id ? 'Hide KYC Fields' : 'View KYC Fields'}
                              </span>
                            </button>
                          </div>

                          {expandedRequest === req.id && req.formData && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                              {Object.entries(req.formData).map(([key, val]) => {
                                const isImg =
                                  typeof val === 'string' && val.startsWith('data:image/')
                                return (
                                  <div
                                    key={key}
                                    className="px-4 py-3 rounded-2xl bg-[#F5F5F7]"
                                  >
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73]">
                                      {key.replace(/_/g, ' ')}
                                    </p>
                                    {isImg ? (
                                      <img
                                        src={val}
                                        alt={key}
                                        className="mt-2 h-24 w-36 object-cover rounded-xl border border-black/[0.06]"
                                      />
                                    ) : (
                                      <p className="text-sm font-medium text-[#1D1D1F] mt-1 break-words">
                                        {String(val || '—')}
                                      </p>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── 5. SETTINGS (APPLE GROUPED LIST, NORMAL TEXT STYLE) ─────────── */}
          {activeNav === 'settings' && (() => {
            const isNameLocked = Boolean(profile?.displayName?.trim())
            const currentPhone = (profile?.phoneNumber || upiProfile?.phoneNumber || '').trim()
            const isPhoneLocked = Boolean(currentPhone)

            return (
              <div className="space-y-7 max-w-4xl mx-auto">
                {/* Group 1: OrbitPay Digital Account Summary */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1 gap-3">
                    <p className="text-xs font-semibold text-[#6E6E73]">
                      OrbitPay Digital Account Summary
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveNav('account_details')}
                        className="text-xs font-semibold text-[#0071E3] hover:underline"
                      >
                        View Account Details
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleSettingsEdit}
                        className={`rounded-full text-xs font-semibold px-3.5 py-1 transition-colors ${
                          isEditingSettings
                            ? 'bg-[#1D1D1F] text-white hover:bg-[#333336]'
                            : 'bg-[#0071E3] text-white hover:bg-[#0077ED]'
                        }`}
                      >
                        {isEditingSettings ? 'Done' : 'Edit'}
                      </button>
                    </div>
                  </div>

                  <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] divide-y divide-black/[0.06] overflow-hidden">
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">Account Holder</span>
                      <span className="font-semibold text-[#1D1D1F]">{profile?.displayName || '—'}</span>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">Registered Email</span>
                      <span className="font-medium text-[#1D1D1F]">{profile?.email || '—'}</span>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">Linked Mobile Number</span>
                      <span className="font-medium text-[#1D1D1F]">
                        {currentPhone || 'Not linked yet'}
                      </span>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">OrbitPay Payment ID</span>
                      <span className="font-medium text-[#0071E3]">{profile?.paymentId || '—'}</span>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">Active UPI ID</span>
                      <span className="font-medium text-[#059669]">
                        {upiProfile?.upiId || 'Not created yet'}
                      </span>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">Available Wallet Balance</span>
                      <span className="font-semibold text-[#1D1D1F] tabular-nums">
                        {wallet?.formattedBalance || '₹0.00'}
                      </span>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">Per-Transaction Limit</span>
                      <span className="font-semibold text-[#1D1D1F] tabular-nums">
                        ₹{((wallet?.perTxnLimitMinor || 0) / 100).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-[#6E6E73]">Daily Settlement Limit</span>
                      <span className="font-semibold text-[#1D1D1F] tabular-nums">
                        ₹{((wallet?.dailyLimitMinor || 0) / 100).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Group 2: Sign-In & Authorization */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-[#6E6E73]">
                      Sign-in &amp; Authorization
                    </p>
                    <span className="text-xs text-[#6E6E73]">
                      {isEditingSettings ? 'Edit Mode Active' : 'View Only'}
                    </span>
                  </div>

                  <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] divide-y divide-black/[0.06] overflow-hidden">
                    {/* Full Name (permanently locked once set) */}
                    <form
                      onSubmit={handleSaveProfile}
                      className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">Full Name</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          {isNameLocked
                            ? 'Permanently locked once set for KYC & receipt consistency.'
                            : 'Display name shown on your OrbitPay account and receipts.'}
                        </p>
                      </div>
                      {isNameLocked ? (
                        <div className="inline-flex items-center gap-2 rounded-full bg-[#F5F5F7] px-4 py-2 text-xs font-semibold text-[#1D1D1F]">
                          <Lock size={12} className="text-[#6E6E73]" />
                          <span>{profile?.displayName}</span>
                        </div>
                      ) : isEditingSettings ? (
                        <div className="flex items-center gap-2.5">
                          <input
                            type="text"
                            className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2 text-xs font-medium text-[#1D1D1F] w-52"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            required
                          />
                          <button
                            type="submit"
                            disabled={savingProfile}
                            className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold px-4 py-2 transition-colors"
                          >
                            {savingProfile ? <Spinner size={13} color="white" /> : 'Save'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-[#6E6E73]">Not set yet</span>
                      )}
                    </form>

                    {/* Trusted Mobile Number (permanently locked once set) */}
                    <form
                      onSubmit={handleSaveProfile}
                      className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">Trusted Mobile Number</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          {isPhoneLocked
                            ? 'Permanently locked once verified for bank KYC & UPI.'
                            : 'Verified for bank KYC & UPI activation.'}
                        </p>
                      </div>
                      {isPhoneLocked ? (
                        <div className="inline-flex items-center gap-2 rounded-full bg-[#F5F5F7] px-4 py-2 text-xs font-semibold text-[#1D1D1F]">
                          <Lock size={12} className="text-[#6E6E73]" />
                          <span>{currentPhone}</span>
                        </div>
                      ) : isEditingSettings ? (
                        <div className="flex items-center gap-2.5">
                          <input
                            type="tel"
                            className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2 text-xs font-medium text-[#1D1D1F] w-52"
                            placeholder="Enter 10-digit mobile number"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                          />
                          <button
                            type="submit"
                            disabled={savingProfile}
                            className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold px-5 py-2 transition-colors"
                          >
                            {savingProfile ? <Spinner size={13} color="white" /> : 'Save'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-[#6E6E73]">Not linked yet</span>
                      )}
                    </form>

                    {/* Account Password */}
                    <form
                      onSubmit={handleChangePassword}
                      className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">Account Password</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          Sign-in credential for {profile?.email || 'your account'}.
                        </p>
                      </div>
                      {isEditingSettings ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                          <input
                            type="password"
                            className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2 text-xs font-medium text-[#1D1D1F] w-36"
                            placeholder="Current Password"
                            value={oldPass}
                            onChange={(e) => setOldPass(e.target.value)}
                            required
                          />
                          <input
                            type="password"
                            className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2 text-xs font-medium text-[#1D1D1F] w-36"
                            placeholder="New Password"
                            value={newPass}
                            onChange={(e) => setNewPass(e.target.value)}
                            required
                          />
                          <button
                            type="submit"
                            disabled={savingPass}
                            className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold px-4 py-2 transition-colors"
                          >
                            {savingPass ? <Spinner size={13} /> : 'Update'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-[#6E6E73]">••••••••</span>
                      )}
                    </form>
                  </div>
                </div>

                {/* Group 3: Security (All 3 PINs: Account Security, ATM Card, UPI Payments) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-[#6E6E73]">
                      Security
                    </p>
                    <span className="text-xs text-[#6E6E73]">
                      {[profile?.securityPinSet, profile?.atmPinSet, profile?.pinSet].filter(Boolean).length}/3 PINs Configured
                    </span>
                  </div>

                  <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] divide-y divide-black/[0.06] overflow-hidden">
                    {[
                      {
                        key: 'security',
                        title: 'Customer Portal Security PIN',
                        desc: '4 or 6 digit Web Account Security PIN required to edit portal settings.',
                        isSet: Boolean(profile?.securityPinSet),
                        maxLength: 6,
                        oldVal: oldSecurityPin,
                        setOldVal: setOldSecurityPin,
                        newVal: newSecurityPin,
                        setNewVal: setNewSecurityPin,
                        saving: savingSecurityPin,
                        onSubmit: handleSaveSecurityPin,
                        placeholderNew: '4 or 6 digits',
                      },
                      {
                        key: 'atm',
                        title: 'ATM Card PIN',
                        desc: '4 digit PIN for ATM card withdrawals & POS security.',
                        isSet: Boolean(profile?.atmPinSet),
                        maxLength: 4,
                        oldVal: oldAtmPin,
                        setOldVal: setOldAtmPin,
                        newVal: newAtmPin,
                        setNewVal: setNewAtmPin,
                        saving: savingAtmPin,
                        onSubmit: handleSaveAtmPin,
                        placeholderNew: '4 digits',
                      },
                      {
                        key: 'upi',
                        title: 'UPI Payments PIN',
                        desc: '4 or 6 digit PIN to authorize UPI payments & instant transfers.',
                        isSet: Boolean(profile?.pinSet),
                        maxLength: 6,
                        oldVal: oldPin,
                        setOldVal: setOldPin,
                        newVal: newPin,
                        setNewVal: setNewPin,
                        saving: savingPin,
                        onSubmit: handleSavePin,
                        placeholderNew: '4 or 6 digits',
                      },
                    ].map((pinItem) => (
                      <form
                        key={pinItem.key}
                        onSubmit={pinItem.onSubmit}
                        className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#1D1D1F]">{pinItem.title}</p>
                          <p className="text-xs text-[#6E6E73] mt-0.5">{pinItem.desc}</p>
                        </div>
                        {isEditingSettings ? (
                          <div className="flex flex-wrap items-center gap-2.5">
                            {pinItem.isSet && (
                              <input
                                type="password"
                                inputMode="numeric"
                                maxLength={pinItem.maxLength}
                                className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2 text-xs font-medium text-[#1D1D1F] w-32"
                                placeholder="Current PIN"
                                value={pinItem.oldVal}
                                onChange={(e) => pinItem.setOldVal(e.target.value)}
                                required
                              />
                            )}
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={pinItem.maxLength}
                              className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2 text-xs font-medium text-[#1D1D1F] w-32"
                              placeholder={pinItem.placeholderNew}
                              value={pinItem.newVal}
                              onChange={(e) => pinItem.setNewVal(e.target.value)}
                              required
                            />
                            <button
                              type="submit"
                              disabled={pinItem.saving}
                              className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold px-5 py-2 transition-colors"
                            >
                              {pinItem.saving ? (
                                <Spinner size={13} color="white" />
                              ) : pinItem.isSet ? (
                                'Update PIN'
                              ) : (
                                'Set PIN'
                              )}
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              pinItem.isSet
                                ? 'bg-[#ECFDF5] text-[#059669]'
                                : 'bg-[#F5F5F7] text-[#6E6E73]'
                            }`}
                          >
                            {pinItem.isSet ? 'Configured' : 'Not Set'}
                          </span>
                        )}
                      </form>
                    ))}
                  </div>
                </div>

                {/* Group 4: UPI Settings */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-[#6E6E73]">
                      UPI Settings
                    </p>
                    <span className="text-xs text-[#6E6E73]">
                      {profile?.pinSet ? 'UPI PIN Active' : 'UPI PIN Not Set'}
                    </span>
                  </div>

                  <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] divide-y divide-black/[0.06] overflow-hidden">
                    {/* UPI ID & Activation */}
                    <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">UPI Handle (VPA)</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          {upiProfile?.upiId
                            ? 'Active UPI ID used for instant transfers and QR payments.'
                            : 'Create your UPI ID to send and receive instant payments.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {upiProfile?.upiId ? (
                          <>
                            <span className="rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-semibold px-3.5 py-1.5">
                              {upiProfile.upiId}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyUpi}
                              className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold px-3.5 py-1.5 inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Copy size={12} />
                              <span>Copy</span>
                            </button>
                          </>
                        ) : (
                          <span className="text-xs font-medium text-[#6E6E73]">Not created yet</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveNav('upi')}
                          className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold px-4 py-1.5 transition-colors"
                        >
                          {upiProfile?.upiId ? 'Manage UPI' : 'Setup UPI ID'}
                        </button>
                      </div>
                    </div>

                    {/* Linked Primary Bank Account */}
                    <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">Default UPI Bank Account</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          Primary verified bank account linked to your UPI profile.
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#1D1D1F]">
                        {primaryAccount
                          ? `${primaryAccount.bankName} (•••• ${String(primaryAccount.accountNumber || '').slice(-4)})`
                          : 'No approved bank account'}
                      </span>
                    </div>

                    {/* UPI Transfer Limits */}
                    <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">UPI Transfer Limits</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          Per-transaction and daily settlement caps applied to UPI transfers.
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#1D1D1F] tabular-nums">
                        ₹{((wallet?.perTxnLimitMinor || 0) / 100).toLocaleString('en-IN')} / txn • ₹
                        {((wallet?.dailyLimitMinor || 0) / 100).toLocaleString('en-IN')} / day
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })()}
        </main>
      </div>

      {/* ─── VERIFY ACCOUNT SECURITY PIN MODAL (UNLOCK SETTINGS EDIT) ───────── */}
      {showEditPinModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-md w-full overflow-hidden border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.18)]">
            <div className="px-6 py-5 border-b border-black/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[#F5F5F7] flex items-center justify-center text-[#1D1D1F]">
                  <Lock size={15} />
                </span>
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#1D1D1F]">
                    Verify Account Security PIN
                  </h2>
                  <p className="text-xs text-[#6E6E73]">
                    Enter your 4 or 6 digit Account Security PIN to edit settings.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEditPinModal(false)}
                className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleVerifyUnlockPin} className="p-6 space-y-4">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                className="w-full rounded-2xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-3 text-center text-base font-semibold tracking-[0.35em] text-[#1D1D1F]"
                placeholder="••••••"
                value={editUnlockPin}
                onChange={(e) => setEditUnlockPin(e.target.value)}
                required
              />
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowEditPinModal(false)}
                  className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold py-2.5 px-5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifyingUnlockPin}
                  className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold py-2.5 px-6 inline-flex items-center gap-2 transition-colors"
                >
                  {verifyingUnlockPin ? <Spinner size={14} color="white" /> : 'Unlock Edit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── APPLY FOR BANK ACCOUNT MODAL (APPLE.COM STYLE) ─────────────────── */}
      {selectedBank && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.18)]">
            <div className="px-6 py-5 border-b border-black/[0.06] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                  Open Account — {selectedBank.bankName}
                </h2>
                <p className="text-xs text-[#6E6E73] mt-0.5">{selectedBank.address}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBank(null)}
                className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <span className="w-5 h-5 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  <X size={11} strokeWidth={2.2} />
                </span>
              </button>
            </div>

            <form onSubmit={handleSubmitApplication} className="p-6 overflow-y-auto space-y-4">
              {renderBankFormFields(selectedBank, formValues, setFormValues)}

              <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-black/[0.06]">
                <button
                  type="button"
                  onClick={() => setSelectedBank(null)}
                  className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold py-2.5 px-5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApp}
                  className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold py-2 px-5 inline-flex items-center gap-2 transition-colors"
                >
                  {submittingApp ? (
                    <Spinner size={15} color="white" />
                  ) : (
                    <>
                      <span>Submit KYC Application</span>
                      <span className="w-5 h-5 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                        <Send size={10} strokeWidth={2.2} />
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
