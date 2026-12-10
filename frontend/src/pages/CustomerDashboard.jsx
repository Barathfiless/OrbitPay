import { useState, useEffect, useCallback } from 'react'
import {
  Home,
  Smartphone,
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
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import PortalHeader from '../components/PortalHeader.jsx'
import BankingLoader from '../components/BankingLoader.jsx'
import PhotoUploadField from '../components/PhotoUploadField.jsx'
import DocumentUploadField from '../components/DocumentUploadField.jsx'
import { lookupIndianPincode } from '../utils/pincodeLookup.js'
import GpayUpiView from '../components/GpayUpiView.jsx'
import Spinner from '../components/Spinner.jsx'
import { Wallet, Banknote, Zap } from 'lucide-react'
import {
  getApprovedBanks,
  applyForBankAccount,
  getMyBankRequests,
  getMyWallet,
  addTestFunds,
  getLedgerStatement,
  exportLedgerCsv,
  getTransfers,
  getMyProfile,
  updateMyProfile,
  setUserPin,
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
  const styles =
    status === 'APPROVED' || status === 'COMPLETED'
      ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
      : status === 'REJECTED' || status === 'FAILED'
        ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
        : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'

  return (
    <span className={`inline-block text-xs font-semibold uppercase px-3 py-1 rounded-full border ${styles}`}>
      {status}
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

export default function CustomerDashboard() {
  const [activeNav, setActiveNav] = useState('home')
  const [sidebarOpen, setSidebarOpen] = useState(false)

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
  const [selectedBank, setSelectedBank] = useState(null)
  const [formValues, setFormValues] = useState({})
  const [submittingApp, setSubmittingApp] = useState(false)

  // View KYC Details modal in Account Details
  const [expandedRequest, setExpandedRequest] = useState(null)

  // Settings form state
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const [oldPin, setOldPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [savingPin, setSavingPin] = useState(false)

  const [oldPass, setOldPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [savingPass, setSavingPass] = useState(false)

  // Faucet
  const [addingFunds, setAddingFunds] = useState(false)
  const [exportingCsv, setExportingCsv] = useState(false)

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [prof, wlt, banks, reqs, upi] = await Promise.all([
        getMyProfile(),
        getMyWallet(),
        getApprovedBanks(),
        getMyBankRequests(),
        getMyUpiProfile().catch(() => ({ registered: false, profile: null })),
      ])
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
      toast.error(err.response?.data?.message || 'Failed to load customer portal')
    } finally {
      if (!silent) setLoading(false)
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
      if (field.required && !String(formValues[field.name] || '').trim()) {
        toast.error(`Please provide ${field.label}`)
        return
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
      const blob = await exportLedgerCsv()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `orbitpay_mini_statement_${wallet?.id || 'account'}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('Statement CSV downloaded')
    } catch {
      toast.error('Failed to export CSV statement')
    } finally {
      setExportingCsv(false)
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!editName.trim() || editName.trim().length < 2) {
      toast.error('Enter your display name (min 2 characters)')
      return
    }
    setSavingProfile(true)
    try {
      const updated = await updateMyProfile({
        displayName: editName.trim(),
        phoneNumber: editPhone.trim(),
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
      toast.error('Enter your current 4-6 digit PIN')
      return
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      toast.error('New PIN must be 4 to 6 numeric digits')
      return
    }
    setSavingPin(true)
    try {
      await setUserPin(newPin, profile?.pinSet ? oldPin : null)
      toast.success(profile?.pinSet ? 'Transaction PIN updated' : 'Transaction PIN set')
      setOldPin('')
      setNewPin('')
      loadData(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update PIN')
    } finally {
      setSavingPin(false)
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
      <div className="min-h-screen bg-[#F8FAFC]">
        <PortalHeader />
        <BankingLoader
          title="OrbitPay Customer Portal"
          subtitle="Loading bank accounts, UPI workspace, and ledger statements..."
        />
      </div>
    )
  }

  const currentNavMeta = SIDEBAR_ITEMS.find((i) => i.id === activeNav) || SIDEBAR_ITEMS[0]

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <PortalHeader onToggleSidebar={() => setSidebarOpen((v) => !v)} />

      <div className="flex-1 flex relative">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* LEFT SIDEBAR NAVIGATION (5 OPTIONS) */}
        <aside
          className={`fixed lg:sticky top-16 left-0 z-30 h-[calc(100vh-4rem)] w-72 bg-white border-r border-[#E5E7EB] flex flex-col justify-between transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
            }`}
        >
          <div className="p-5 space-y-5 overflow-y-auto">
            {/* Dark Institutional Account Summary Tile */}
            <div className="p-4 rounded-xl bg-[#02070B] text-white space-y-3 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] whitespace-nowrap">
                  Wallet Balance
                </p>
                <span
                  className={`inline-flex items-center whitespace-nowrap flex-shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${upiProfile
                      ? 'bg-[#0FA89A] text-[#031F1C]'
                      : 'bg-white/10 text-[#2DD4BF] border border-[#0FA89A]/30'
                    }`}
                >
                  {upiProfile ? 'UPI Active' : 'UPI Unlinked'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center flex-shrink-0">
                  <Wallet size={20} className="text-[#2DD4BF]" />
                </div>
                <div className="min-w-0">
                  <p className="text-2xl font-bold text-white tabular-nums leading-tight">
                    {wallet?.formattedBalance || '₹0.00'}
                  </p>
                  <p className="text-xs text-white/65 truncate mt-0.5">
                    {upiProfile ? upiProfile.upiId : profile?.paymentId}
                  </p>
                </div>
              </div>
            </div>

            {/* 5 Customer Navigation Items */}
            <nav aria-label="Customer Sidebar" className="space-y-1.5">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive = activeNav === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id)
                      setSidebarOpen(false)
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition-all ${isActive
                        ? 'bg-[#1C48F2] text-white shadow-sm'
                        : 'text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]'
                      }`}
                  >
                    <Icon
                      size={18}
                      className={isActive ? 'text-white' : 'text-[#6B7280]'}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold leading-tight">
                        {item.label}
                      </p>
                      <p
                        className={`text-xs truncate mt-0.5 ${isActive ? 'text-white/80' : 'text-[#6B7280]'
                          }`}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </button>
                )
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-[#E5E7EB] text-xs text-[#6B7280] flex items-center justify-between">
            <span>OrbitPay Customer</span>
            <button
              type="button"
              onClick={() => loadData(true)}
              className="inline-flex items-center gap-1 text-[#1C48F2] font-semibold hover:underline"
            >
              <RefreshCw size={12} />
              Refresh
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT WORKSPACE */}
        <main className="flex-1 min-w-0 px-4 sm:px-8 py-8 max-w-6xl w-full mx-auto space-y-6">
          {/* Page Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111827]">
                {currentNavMeta.label}
              </h1>
              <p className="text-base text-[#4B5563] mt-1">
                {profile?.displayName} • {profile?.email}
                {approvedAccounts[0]
                  ? ` • Active Account ${approvedAccounts[0].accountNumber} (${approvedAccounts[0].bankName})`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleAddFunds}
                disabled={addingFunds}
                className="btn-secondary text-sm py-2 px-4"
              >
                {addingFunds ? (
                  <Spinner size={14} />
                ) : (
                  <Banknote size={16} className="text-[#059669]" />
                )}
                <span>Add ₹1,000 Test Funds</span>
              </button>
              {activeNav !== 'upi' && (
                <button
                  type="button"
                  onClick={() => setActiveNav('upi')}
                  className="btn-primary text-sm py-2 px-5"
                >
                  <Smartphone size={16} />
                  <span>{upiProfile ? 'Open UPI & GPay' : 'Setup UPI ID'}</span>
                </button>
              )}
            </div>
          </div>

          {/* ─── 1. HOME ──────────────────────────────────────────────────────── */}
          {activeNav === 'home' && (
            <div className="space-y-6">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="panel p-5 flex items-start justify-between gap-3">
                  <div>
                    <p className="section-label">Available Balance</p>
                    <p className="text-2xl sm:text-3xl font-bold text-[#111827] mt-2 tabular-nums">
                      {wallet?.formattedBalance || '₹0.00'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center flex-shrink-0">
                    <Wallet size={20} />
                  </div>
                </div>

                <div className="panel p-5 flex items-start justify-between gap-3">
                  <div>
                    <p className="section-label">Verified Bank Accounts</p>
                    <p className="text-2xl sm:text-3xl font-bold text-[#059669] mt-2 tabular-nums">
                      {approvedAccounts.length}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#1C48F2] flex items-center justify-center flex-shrink-0">
                    <Landmark size={20} />
                  </div>
                </div>

                <div className="panel p-5 flex items-start justify-between gap-3">
                  <div>
                    <p className="section-label">Pending Applications</p>
                    <p className="text-2xl sm:text-3xl font-bold text-[#D97706] mt-2 tabular-nums">
                      {pendingRequests.length}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center flex-shrink-0">
                    <Clock size={20} />
                  </div>
                </div>

                <div className="panel p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="section-label">UPI Status</p>
                    <p className="text-sm sm:text-base font-bold text-[#1C48F2] mt-2 break-all leading-snug">
                      {upiProfile ? upiProfile.upiId : 'Not Created'}
                    </p>
                    {!upiProfile && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('upi')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0FA89A] hover:underline mt-1"
                      >
                        <span>Create UPI ID</span>
                        <ArrowRight size={12} />
                      </button>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center flex-shrink-0">
                    <Zap size={20} />
                  </div>
                </div>
              </div>

              {/* Quick Feature Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveNav('upi')}
                  className="panel p-5 h-full text-left hover:border-[#1C48F2] hover:shadow-sm transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center flex-shrink-0">
                      <Smartphone size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-[#111827] leading-snug">
                        {upiProfile ? 'UPI & GPay Chats' : 'Activate UPI ID'}
                      </p>
                      <p className="text-sm text-[#6B7280] mt-0.5 leading-snug">
                        {upiProfile
                          ? 'Pay contacts, view QR & chat'
                          : 'Link phone & bank to start UPI'}
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={17} className="text-[#1C48F2] flex-shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNav('statements')}
                  className="panel p-5 h-full text-left hover:border-[#1C48F2] hover:shadow-sm transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1C48F2] flex items-center justify-center flex-shrink-0">
                      <FileText size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-[#111827] leading-snug">
                        Mini Statements
                      </p>
                      <p className="text-sm text-[#6B7280] mt-0.5 leading-snug">
                        Credits, debits & CSV export
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={17} className="text-[#1C48F2] flex-shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNav('account_details')}
                  className="panel p-5 h-full text-left hover:border-[#1C48F2] hover:shadow-sm transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#1C48F2] flex items-center justify-center flex-shrink-0">
                      <Landmark size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-[#111827] leading-snug">
                        Account Details
                      </p>
                      <p className="text-sm text-[#6B7280] mt-0.5 leading-snug">
                        Account numbers, limits & KYC
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={17} className="text-[#1C48F2] flex-shrink-0" />
                </button>
              </div>

              {/* My Bank Accounts & Applications Table */}
              <div className="panel overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
                  <p className="section-label">My Bank Accounts & Applications</p>
                  <span className="text-xs text-[#6B7280]">
                    {myRequests.length} total
                  </span>
                </div>
                {myRequests.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6B7280]">
                    No bank accounts yet. Choose any approved partner bank below to submit your KYC application.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs uppercase text-[#6B7280]">
                        <tr>
                          <th className="py-3.5 px-6 font-semibold">Institution</th>
                          <th className="py-3.5 px-6 font-semibold">Account Number</th>
                          <th className="py-3.5 px-6 font-semibold">Status</th>
                          <th className="py-3.5 px-6 font-semibold">Action / Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {myRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-[#F9FAFB]">
                            <td className="py-4 px-6 font-semibold text-[#111827]">
                              {req.bankName}
                            </td>
                            <td className="py-4 px-6 font-semibold text-[#1C48F2]">
                              {req.accountNumber || 'Awaiting Approval'}
                            </td>
                            <td className="py-4 px-6">
                              <StatusTag status={req.status} />
                            </td>
                            <td className="py-4 px-6">
                              {req.status === 'APPROVED' ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveNav('upi')}
                                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1C48F2] hover:underline"
                                >
                                  <span>Open UPI & Payments</span>
                                  <ArrowRight size={14} />
                                </button>
                              ) : req.status === 'REJECTED' ? (
                                <span className="text-sm text-[#DC2626]">{req.rejectionReason}</span>
                              ) : (
                                <span className="text-sm text-[#D97706]">Pending branch review</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Approved Partner Banks Directory */}
              <div className="panel overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#F9FAFB]">
                  <p className="section-label">Approved Partner Banks Directory</p>
                </div>
                {approvedBanks.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6B7280]">
                    No approved banks are published yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB]">
                    {approvedBanks.map((bank) => {
                      const existing = myRequests.find(
                        (r) =>
                          r.bankId === bank.id &&
                          (r.status === 'PENDING' || r.status === 'APPROVED')
                      )
                      return (
                        <div
                          key={bank.id}
                          className="p-6 flex flex-wrap items-center justify-between gap-4 hover:bg-[#F9FAFB]"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-3">
                              <h3 className="text-lg font-semibold text-[#111827]">
                                {bank.bankName}
                              </h3>
                              <StatusTag status={bank.status} />
                            </div>
                            <p className="text-sm text-[#4B5563]">
                              {bank.organizationEmail} • {bank.address}
                            </p>
                          </div>

                          <div>
                            {existing?.status === 'APPROVED' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] px-4 py-2 text-xs font-semibold">
                                <CheckCircle2 size={14} />
                                Active ({existing.accountNumber})
                              </span>
                            ) : existing?.status === 'PENDING' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] px-4 py-2 text-xs font-semibold">
                                <Clock size={14} />
                                Pending Review
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenApply(bank)}
                                className="btn-primary text-sm py-2 px-5"
                              >
                                <Plus size={14} />
                                <span>Open Account</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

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

          {/* ─── 3. MINI STATEMENTS ───────────────────────────────────────────── */}
          {activeNav === 'statements' && (
            <div className="space-y-5">
              <div className="panel p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'ALL', label: `All Entries (${statementEntries.length})` },
                    { id: 'CREDIT', label: 'Credits (+)' },
                    { id: 'DEBIT', label: 'Debits (-)' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatementFilter(f.id)}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${statementFilter === f.id
                          ? 'bg-[#1C48F2] text-white'
                          : 'bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827]'
                        }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleDownloadStatement}
                  disabled={exportingCsv}
                  className="btn-secondary text-sm py-2 px-4"
                >
                  {exportingCsv ? <Spinner size={14} /> : <Download size={14} />}
                  <span>Download CSV Statement</span>
                </button>
              </div>

              <div className="panel overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
                  <p className="section-label">Account Mini Statement (Double-Entry Ledger)</p>
                  <span className="text-sm font-semibold text-[#111827] tabular-nums">
                    Balance: {wallet?.formattedBalance || '₹0.00'}
                  </span>
                </div>

                {filteredStatements.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <FileText size={28} className="text-[#9CA3AF] mx-auto" />
                    <p className="text-base font-medium text-[#111827]">
                      No statement entries found
                    </p>
                    <p className="text-sm text-[#6B7280]">
                      Add test funds or make a UPI transfer to record ledger entries.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs uppercase text-[#6B7280]">
                        <tr>
                          <th className="py-3.5 px-6 font-semibold">Date & Time</th>
                          <th className="py-3.5 px-6 font-semibold">Type</th>
                          <th className="py-3.5 px-6 font-semibold">Particulars / Description</th>
                          <th className="py-3.5 px-6 font-semibold">Reference</th>
                          <th className="py-3.5 px-6 font-semibold text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {filteredStatements.map((entry) => {
                          const isCredit = entry.direction === 'CREDIT'
                          return (
                            <tr key={entry.id} className="hover:bg-[#F9FAFB]">
                              <td className="py-4 px-6 text-[#4B5563] whitespace-nowrap">
                                {formatDateTime(entry.createdAt)}
                              </td>
                              <td className="py-4 px-6">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${isCredit
                                      ? 'bg-[#ECFDF5] text-[#047857]'
                                      : 'bg-[#FEF2F2] text-[#DC2626]'
                                    }`}
                                >
                                  {isCredit ? (
                                    <ArrowDownLeft size={12} />
                                  ) : (
                                    <ArrowUpRight size={12} />
                                  )}
                                  {entry.type}
                                </span>
                              </td>
                              <td className="py-4 px-6 font-medium text-[#111827]">
                                {entry.description}
                              </td>
                              <td className="py-4 px-6 text-[#6B7280]">
                                {entry.referenceType} #{entry.referenceId || entry.transactionId}
                              </td>
                              <td
                                className={`py-4 px-6 text-right font-bold tabular-nums ${isCredit ? 'text-[#059669]' : 'text-[#DC2626]'
                                  }`}
                              >
                                {isCredit ? '+' : '-'}
                                {entry.formattedAmount}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── 4. ACCOUNT DETAILS ───────────────────────────────────────────── */}
          {activeNav === 'account_details' && (
            <div className="space-y-6">
              {/* Primary Wallet & Customer Info */}
              <div className="panel p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#111827]">
                      OrbitPay Digital Account Summary
                    </h2>
                    <p className="text-sm text-[#6B7280]">
                      Verified identity, settlement wallet ID, and transaction limits.
                    </p>
                  </div>
                  <StatusTag status={wallet?.status || 'ACTIVE'} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Account Holder</p>
                    <p className="text-base font-bold text-[#111827] mt-1">
                      {profile?.displayName}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Registered Email</p>
                    <p className="text-base font-medium text-[#111827] mt-1">
                      {profile?.email}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Linked Mobile Number</p>
                    <p className="text-base font-semibold text-[#111827] mt-1">
                      {profile?.phoneNumber || upiProfile?.phoneNumber || 'Not linked yet'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">OrbitPay Payment ID</p>
                    <p className="text-base font-semibold text-[#1C48F2] mt-1">
                      {profile?.paymentId}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Active UPI ID</p>
                    <p className="text-base font-semibold text-[#059669] mt-1">
                      {upiProfile?.upiId || 'Not created yet'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Available Wallet Balance</p>
                    <p className="text-xl font-bold text-[#111827] mt-1 tabular-nums">
                      {wallet?.formattedBalance || '₹0.00'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Per-Transaction Limit</p>
                    <p className="text-base font-semibold text-[#111827] mt-1 tabular-nums">
                      ₹{((wallet?.perTxnLimitMinor || 0) / 100).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Daily Settlement Limit</p>
                    <p className="text-base font-semibold text-[#111827] mt-1 tabular-nums">
                      ₹{((wallet?.dailyLimitMinor || 0) / 100).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                    <p className="section-label">Transaction PIN Status</p>
                    <p className="text-base font-semibold text-[#111827] mt-1">
                      {profile?.pinSet ? 'Configured' : 'Not Set'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Linked Bank Accounts & Submitted KYC Details */}
              <div className="panel overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
                  <p className="section-label">Bank Accounts & Submitted KYC Records</p>
                  <span className="text-xs text-[#6B7280]">{myRequests.length} record(s)</span>
                </div>

                {myRequests.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6B7280]">
                    No bank account applications found. Visit Home to open an account with a partner bank.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB]">
                    {myRequests.map((req) => (
                      <div key={req.id} className="p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <h3 className="text-lg font-bold text-[#111827]">
                              {req.bankName}
                            </h3>
                            <StatusTag status={req.status} />
                            {req.accountNumber && (
                              <span className="rounded-full bg-[#EFF6FF] text-[#1C48F2] border border-[#BFDBFE] px-3 py-1 text-xs font-semibold">
                                A/C {req.accountNumber}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRequest(expandedRequest === req.id ? null : req.id)
                            }
                            className="btn-secondary text-xs py-1.5 px-3"
                          >
                            {expandedRequest === req.id ? 'Hide KYC Fields' : 'View KYC Fields'}
                          </button>
                        </div>

                        <p className="text-xs text-[#6B7280]">
                          Submitted on {formatDateTime(req.createdAt)}
                          {req.reviewedAt ? ` • Reviewed on ${formatDateTime(req.reviewedAt)}` : ''}
                        </p>

                        {expandedRequest === req.id && req.formData && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                            {Object.entries(req.formData).map(([key, val]) => {
                              const isImg =
                                typeof val === 'string' && val.startsWith('data:image/')
                              return (
                                <div
                                  key={key}
                                  className="p-3.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]"
                                >
                                  <p className="section-label">{key.replace(/_/g, ' ')}</p>
                                  {isImg ? (
                                    <img
                                      src={val}
                                      alt={key}
                                      className="mt-2 h-24 w-36 object-cover rounded-lg border border-[#E5E7EB]"
                                    />
                                  ) : (
                                    <p className="text-sm font-medium text-[#111827] mt-1 break-words">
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
          )}

          {/* ─── 5. SETTINGS ──────────────────────────────────────────────────── */}
          {activeNav === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Profile & Phone Number Linking */}
              <div className="panel p-6 space-y-5">
                <div className="flex items-center gap-3 border-b border-[#E5E7EB] pb-4">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#1C48F2] flex items-center justify-center">
                    <UserCheck size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">
                      Profile & Mobile Link
                    </h2>
                    <p className="text-sm text-[#6B7280]">
                      Update your full name and mobile number used for bank & UPI verification.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="section-label block mb-1.5">Full Name</label>
                    <input
                      type="text"
                      className="input-field"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="section-label block mb-1.5">Email Address</label>
                    <input
                      type="email"
                      className="input-field bg-[#F9FAFB] text-[#6B7280]"
                      value={profile?.email || ''}
                      disabled
                    />
                  </div>
                  <div>
                    <label className="section-label block mb-1.5">
                      Registered Mobile Number (for UPI)
                    </label>
                    <input
                      type="tel"
                      className="input-field"
                      placeholder="Enter 10-digit mobile number"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="btn-primary w-full py-2.5 text-sm font-semibold"
                  >
                    {savingProfile ? <Spinner size={16} color="white" /> : 'Save Profile & Mobile'}
                  </button>
                </form>
              </div>

              {/* Transaction / UPI PIN */}
              <div className="panel p-6 space-y-5">
                <div className="flex items-center gap-3 border-b border-[#E5E7EB] pb-4">
                  <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
                    <Key size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">
                      Transaction & UPI PIN
                    </h2>
                    <p className="text-sm text-[#6B7280]">
                      {profile?.pinSet
                        ? 'Your 4-6 digit PIN is active. Verify your current PIN to change it.'
                        : 'Set a 4-6 digit PIN to authorize UPI payments & transfers.'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSavePin} className="space-y-4">
                  {profile?.pinSet && (
                    <div>
                      <label className="section-label block mb-1.5">Current PIN</label>
                      <input
                        type="password"
                        maxLength={6}
                        className="input-field"
                        placeholder="Enter current PIN"
                        value={oldPin}
                        onChange={(e) => setOldPin(e.target.value)}
                        required
                      />
                    </div>
                  )}
                  <div>
                    <label className="section-label block mb-1.5">
                      {profile?.pinSet ? 'New PIN (4-6 digits)' : 'Set PIN (4-6 digits)'}
                    </label>
                    <input
                      type="password"
                      maxLength={6}
                      className="input-field"
                      placeholder="••••"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPin}
                    className="btn-primary w-full py-2.5 text-sm font-semibold"
                  >
                    {savingPin ? (
                      <Spinner size={16} color="white" />
                    ) : profile?.pinSet ? (
                      'Update Transaction PIN'
                    ) : (
                      'Set Transaction PIN'
                    )}
                  </button>
                </form>
              </div>

              {/* Change Login Password */}
              <div className="panel p-6 space-y-5 lg:col-span-2">
                <div className="flex items-center gap-3 border-b border-[#E5E7EB] pb-4">
                  <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center">
                    <Lock size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">Security Password</h2>
                    <p className="text-sm text-[#6B7280]">
                      Update your OrbitPay customer portal login password.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleChangePassword}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
                >
                  <div>
                    <label className="section-label block mb-1.5">Current Password</label>
                    <input
                      type="password"
                      className="input-field"
                      placeholder="Current password"
                      value={oldPass}
                      onChange={(e) => setOldPass(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="section-label block mb-1.5">New Password</label>
                    <input
                      type="password"
                      className="input-field"
                      placeholder="Minimum 6 characters"
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPass}
                    className="btn-secondary py-2.5 px-5 text-sm font-semibold"
                  >
                    {savingPass ? <Spinner size={15} /> : 'Change Password'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ─── APPLY FOR BANK ACCOUNT MODAL ──────────────────────────────────── */}
      {selectedBank && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#E5E7EB] shadow-2xl">
            <div className="px-6 py-4 bg-[#02070B] text-white flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Open Account — {selectedBank.bankName}</h2>
                <p className="text-xs text-white/75">{selectedBank.address}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBank(null)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitApplication} className="p-6 overflow-y-auto space-y-4">
              {(selectedBank.formSchema || []).map((field) => {
                if (field.type === 'document' || field.type === 'file') {
                  return (
                    <DocumentUploadField
                      key={field.name}
                      label={field.label}
                      required={field.required}
                      value={formValues[field.name] || ''}
                      onChange={(val) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: val }))
                      }
                      helperText={field.placeholder || 'Upload PDF or Image (PNG/JPG, max 2 MB)'}
                    />
                  )
                }
                if (field.type === 'photo') {
                  return (
                    <PhotoUploadField
                      key={field.name}
                      label={`${field.label}${field.required ? ' *' : ''}`}
                      value={formValues[field.name] || ''}
                      onChange={(val) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: val }))
                      }
                      hint="Upload or capture customer photo"
                    />
                  )
                }
                if (field.type === 'select' && field.options?.length) {
                  return (
                    <div key={field.name}>
                      <label className="section-label block mb-1.5">
                        {field.label}
                        {field.required ? ' *' : ''}
                      </label>
                      <select
                        className="input-field"
                        value={formValues[field.name] || ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                        }
                      >
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                }
                if (field.type === 'textarea') {
                  return (
                    <div key={field.name}>
                      <label className="section-label block mb-1.5">
                        {field.label}
                        {field.required ? ' *' : ''}
                      </label>
                      <textarea
                        rows={3}
                        className="input-field"
                        placeholder={field.placeholder || ''}
                        value={formValues[field.name] || ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                        }
                      />
                    </div>
                  )
                }
                return (
                  <div key={field.name}>
                    <label className="section-label block mb-1.5">
                      {field.label}
                      {field.required ? ' *' : ''}
                    </label>
                    <input
                      type={field.type === 'date' ? 'date' : field.type === 'tel' ? 'tel' : 'text'}
                      className="input-field"
                      placeholder={field.placeholder || ''}
                      value={formValues[field.name] || ''}
                      onChange={async (e) => {
                        const val = e.target.value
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
                              }))
                            }
                          }
                        }
                      }}
                    />
                  </div>
                )
              })}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setSelectedBank(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApp}
                  className="btn-primary px-6 font-semibold"
                >
                  {submittingApp ? (
                    <Spinner size={16} color="white" />
                  ) : (
                    <>
                      <span>Submit KYC Application</span>
                      <Send size={14} />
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
