import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Home,
  ShieldCheck,
  Landmark,
  Users,
  Snowflake,
  Settings,
  CheckCircle2,
  XCircle,
  Eye,
  Search,
  PauseCircle,
  PlayCircle,
  Ban,
  Unlock,
  Lock,
  UserCheck,
  ArrowRight,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  RotateCcw,
  Trash2,
  Mail,
  Check,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../store/authStore.jsx'
import PortalHeader from '../components/PortalHeader.jsx'
import BankingLoader from '../components/BankingLoader.jsx'
import MailWorkspace from '../components/MailWorkspace.jsx'
import Spinner from '../components/Spinner.jsx'
import {
  AdminApprovalsView,
  AdminRegisteredBanksView,
  AdminCustomersView,
  AdminFrozenView,
} from '../components/AdminTablesViews.jsx'
import {
  getBankApplications,
  reviewBankApplication,
  getRegisteredBanks,
  setBankServerPaused,
  terminateBank,
  unterminateBank,
  deleteBank,
  getAdminCustomers,
  freezeOrUnfreezeCustomer,
  terminateCustomer,
  unterminateCustomer,
  deleteCustomer,
  getAdminSettings,
  updateAdminSettings,
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword,
} from '../api/admin'
import { notifyPortalNotificationsUpdated } from '../api/notifications'

const ADMIN_NAV = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'approvals', label: 'Bank Approvals & Proof Verification', icon: ShieldCheck },
  { id: 'registered_banks', label: 'Registered Bank', icon: Landmark },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'frozen', label: 'Freezed Account', icon: Snowflake },
  { id: 'mail', label: 'Mail', icon: Mail },
  { id: 'settings', label: 'Settings', icon: Settings },
]

const ADMIN_CARD = 'ios-liquid-card rounded-2xl'
const BTN_BASE =
  'rounded-full ios-liquid-btn disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold transition-all inline-flex items-center justify-center gap-1.5'
const SKY_BTN = `${BTN_BASE} bg-[#0B1221] hover:bg-[#1A253C]`
const GREEN_BTN = `${BTN_BASE} bg-[#059669] hover:bg-[#047857]`
const AMBER_BTN = `${BTN_BASE} bg-[#C59B42] hover:bg-[#B08632]`
const RED_BTN = `${BTN_BASE} bg-[#DC2626] hover:bg-[#B91C1C]`
const TEAL_BLUE_BTN = `${BTN_BASE} bg-[#334155] hover:bg-[#1E293B]`
const INDIGO_BTN = `${BTN_BASE} bg-[#1E293B] hover:bg-[#0F172A]`

function StatusTag({ status }) {
  const isGreen = status === 'APPROVED' || status === 'ACTIVE' || status === 'LIVE'
  const isRed = status === 'REJECTED' || status === 'TERMINATED' || status === 'CLOSED'
  const isBlue = status === 'FROZEN'
  const styles = isGreen
    ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
    : isRed
      ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
      : isBlue
        ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
        : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
  const dotColor = isGreen
    ? 'bg-[#059669]'
    : isRed
      ? 'bg-[#DC2626]'
      : isBlue
        ? 'bg-[#1D4ED8]'
        : 'bg-[#D97706]'

  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap ${styles}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{String(status || '').replace('_', ' ')}</span>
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

export default function AdminDashboard() {
  const { logout } = useAuth()
  const [activeNav, setActiveNav] = useState('home')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [mailUnreadCount, setMailUnreadCount] = useState(0)
  const [banks, setBanks] = useState([])
  const [registeredBanks, setRegisteredBanks] = useState([])
  const [customers, setCustomers] = useState([])
  const [adminProfile, setAdminProfile] = useState(null)
  const [platformSettings, setPlatformSettings] = useState({
    autoFreezeEnabled: true,
    autoFreezeMaxTxns: 5,
    autoFreezeWindowHours: 24,
    autoFreezeDays: 3,
  })

  // Page Filters
  const [approvalStatusFilter, setApprovalStatusFilter] = useState('')
  const [approvalSearch, setApprovalSearch] = useState('')
  const [selectedApprovalIds, setSelectedApprovalIds] = useState([])

  const [regBankSearch, setRegBankSearch] = useState('')
  const [regBankFilter, setRegBankFilter] = useState('ALL')
  const [selectedBankIds, setSelectedBankIds] = useState([])

  const [custSearch, setCustSearch] = useState('')
  const [custBankFilter, setCustBankFilter] = useState('ALL')
  const [custStatusFilter, setCustStatusFilter] = useState('ALL')
  const [selectedCustomerIds, setSelectedCustomerIds] = useState([])

  const [frozenSearch, setFrozenSearch] = useState('')
  const [frozenTypeFilter, setFrozenTypeFilter] = useState('ALL')
  const [frozenBankFilter, setFrozenBankFilter] = useState('ALL')
  const [selectedFrozenIds, setSelectedFrozenIds] = useState([])

  // Modals & Action states
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [rejectTargets, setRejectTargets] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [submittingReject, setSubmittingReject] = useState(false)
  const [reviewingId, setReviewingId] = useState(null)
  const [previewImage, setPreviewImage] = useState(null)
  const [detailBank, setDetailBank] = useState(null)
  const [busyActionId, setBusyActionId] = useState(null)

  // Manual Freeze Modal
  const [freezeTarget, setFreezeTarget] = useState(null)
  const [freezeReason, setFreezeReason] = useState('')
  const [freezeDays, setFreezeDays] = useState('')
  const [submittingFreeze, setSubmittingFreeze] = useState(false)

  // Settings form state
  const [adminDisplayName, setAdminDisplayName] = useState('')
  const [savingAdminProfile, setSavingAdminProfile] = useState(false)
  const [oldPass, setOldPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [savingPass, setSavingPass] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    try {
      const [appsData, regData, custData, settingsData, profData] = await Promise.all([
        getBankApplications(),
        getRegisteredBanks(),
        getAdminCustomers(),
        getAdminSettings(),
        getAdminProfile(),
      ])
      setBanks(Array.isArray(appsData) ? appsData : [])
      setRegisteredBanks(Array.isArray(regData) ? regData : [])
      setCustomers(Array.isArray(custData) ? custData : [])
      if (settingsData) setPlatformSettings(settingsData)
      if (profData) {
        setAdminProfile(profData)
        setAdminDisplayName(profData.displayName || '')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load Super Admin data')
    } finally {
      if (!silent) setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadAll(false)
  }, [loadAll])

  // ─── Actions ───────────────────────────────────────────────────────────────

  const handleReviewBank = async (bankId, approved) => {
    setReviewingId(bankId)
    try {
      await reviewBankApplication(bankId, approved, '')
      notifyPortalNotificationsUpdated()
      toast.success('Institution approved for customer onboarding')
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit review')
    } finally {
      setReviewingId(null)
    }
  }

  const handleSubmitRejectModal = async (e) => {
    e.preventDefault()
    if (!rejectTargets || rejectTargets.length === 0) return
    const desc = rejectionReason.trim()
    if (!desc) {
      toast.error('Please enter a rejection description')
      return
    }
    setSubmittingReject(true)
    try {
      for (const b of rejectTargets) {
        await reviewBankApplication(b.id, false, desc)
      }
      notifyPortalNotificationsUpdated()
      toast.success(
        rejectTargets.length === 1
          ? `Rejected ${rejectTargets[0].bankName} with description`
          : `Rejected ${rejectTargets.length} bank applications`
      )
      setRejectTargets(null)
      setRejectionReason('')
      setSelectedApprovalIds([])
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject bank application')
    } finally {
      setSubmittingReject(false)
    }
  }

  const handleBulkApproveSubmissions = async (targets) => {
    const pending = targets.filter((b) => b.status === 'PENDING_APPROVAL')
    if (pending.length === 0) return
    setBusyActionId('bulk-approve-banks')
    try {
      for (const b of pending) {
        await reviewBankApplication(b.id, true, '')
      }
      notifyPortalNotificationsUpdated()
      toast.success(`Approved ${pending.length} bank submission${pending.length > 1 ? 's' : ''}`)
      setSelectedApprovalIds([])
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk approval failed')
    } finally {
      setBusyActionId(null)
    }
  }

  const handleToggleServerPause = async (bankList) => {
    const targets = (Array.isArray(bankList) ? bankList : [bankList]).filter(
      (b) => b && b.status !== 'TERMINATED'
    )
    if (targets.length === 0) return
    const allPaused = targets.every((b) => b.serverPaused)
    const nextPaused = !allPaused
    setBusyActionId('bulk-pause')
    try {
      for (const bank of targets) {
        await setBankServerPaused(bank.id, nextPaused)
      }
      notifyPortalNotificationsUpdated()
      toast.success(
        nextPaused
          ? `${targets.length === 1 ? targets[0].bankName : `${targets.length} banks`} server paused`
          : `${targets.length === 1 ? targets[0].bankName : `${targets.length} banks`} server resumed`
      )
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update bank server state')
    } finally {
      setBusyActionId(null)
    }
  }

  const handleTerminateBank = (bankList) => {
    const targets = (Array.isArray(bankList) ? bankList : [bankList]).filter(
      (b) => b && b.status !== 'TERMINATED'
    )
    if (targets.length === 0) return
    const names = targets.map((b) => b.bankName).join(', ')
    setConfirmDialog({
      title: 'Terminate Bank',
      message: `Terminate ${names}? Transfers, new accounts, and all linked customers of ${targets.length === 1 ? 'this bank' : 'these banks'
        } will be terminated.`,
      confirmLabel: 'Terminate Bank',
      onConfirm: async () => {
        setBusyActionId('bulk-terminate')
        try {
          for (const bank of targets) {
            await terminateBank(bank.id, 'Terminated by Super Admin')
          }
          notifyPortalNotificationsUpdated()
          toast.success(
            `${targets.length === 1 ? targets[0].bankName : `${targets.length} banks`} terminated`
          )
          setSelectedBankIds([])
          loadAll(true)
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to terminate bank')
        } finally {
          setBusyActionId(null)
          setConfirmDialog(null)
        }
      },
    })
  }

  const handleUnterminateBank = async (bankList) => {
    const targets = (Array.isArray(bankList) ? bankList : [bankList]).filter(
      (b) => b && b.status === 'TERMINATED'
    )
    if (targets.length === 0) return
    setBusyActionId('bulk-unterm-bank')
    try {
      for (const bank of targets) {
        await unterminateBank(bank.id)
      }
      notifyPortalNotificationsUpdated()
      toast.success(
        `Restored ${targets.length === 1 ? targets[0].bankName : `${targets.length} banks`}`
      )
      setSelectedBankIds([])
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to unterminate bank')
    } finally {
      setBusyActionId(null)
    }
  }

  const handleDeleteBank = (bankList) => {
    const targets = (Array.isArray(bankList) ? bankList : [bankList]).filter(
      (b) => b && b.status === 'TERMINATED'
    )
    if (targets.length === 0) return
    const names = targets.map((b) => b.bankName).join(', ')
    setConfirmDialog({
      title: 'Delete Terminated Bank',
      message: `Permanently delete terminated bank(s): ${names}? This cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      onConfirm: async () => {
        setBusyActionId('bulk-delete-bank')
        try {
          for (const bank of targets) {
            await deleteBank(bank.id)
          }
          notifyPortalNotificationsUpdated()
          toast.success(
            `Deleted ${targets.length === 1 ? targets[0].bankName : `${targets.length} terminated bank(s)`}`
          )
          setSelectedBankIds([])
          loadAll(true)
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to delete terminated bank')
        } finally {
          setBusyActionId(null)
          setConfirmDialog(null)
        }
      },
    })
  }

  const handleSubmitFreeze = async (e) => {
    e.preventDefault()
    if (!freezeTarget) return
    setSubmittingFreeze(true)
    try {
      const daysVal = freezeDays ? parseInt(freezeDays, 10) : null
      const targets = Array.isArray(freezeTarget) ? freezeTarget : [freezeTarget]
      for (const c of targets) {
        await freezeOrUnfreezeCustomer(
          c.userId,
          true,
          freezeReason.trim() || 'Manual freeze by Super Admin',
          daysVal && daysVal > 0 ? daysVal : null
        )
      }
      notifyPortalNotificationsUpdated()
      toast.success(
        `Frozen ${targets.length === 1 ? targets[0].displayName : `${targets.length} accounts`}`
      )
      setFreezeTarget(null)
      setFreezeReason('')
      setFreezeDays('')
      setSelectedCustomerIds([])
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to freeze customer account')
    } finally {
      setSubmittingFreeze(false)
    }
  }

  const handleUnfreeze = async (custList) => {
    const targets = (Array.isArray(custList) ? custList : [custList]).filter(
      (c) => c && c.accountStatus === 'FROZEN'
    )
    if (targets.length === 0) return
    setBusyActionId('bulk-unfreeze')
    try {
      for (const cust of targets) {
        await freezeOrUnfreezeCustomer(cust.userId, false)
      }
      notifyPortalNotificationsUpdated()
      toast.success(
        `Restored ${targets.length === 1 ? targets[0].displayName : `${targets.length} accounts`}`
      )
      setSelectedCustomerIds([])
      setSelectedFrozenIds([])
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to unfreeze account')
    } finally {
      setBusyActionId(null)
    }
  }

  const handleTerminateCustomer = (custList) => {
    const targets = (Array.isArray(custList) ? custList : [custList]).filter(
      (c) => c && c.userStatus !== 'TERMINATED'
    )
    if (targets.length === 0) return
    const names = targets.map((c) => c.displayName).join(', ')
    setConfirmDialog({
      title: 'Terminate Customer',
      message: `Terminate ${names}? Selected user(s) will be unable to sign in or transact.`,
      confirmLabel: 'Terminate Customer',
      onConfirm: async () => {
        setBusyActionId('bulk-term-cust')
        try {
          for (const cust of targets) {
            await terminateCustomer(cust.userId, 'Terminated by Super Admin')
          }
          notifyPortalNotificationsUpdated()
          toast.success(
            `Terminated ${targets.length === 1 ? targets[0].displayName : `${targets.length} customers`}`
          )
          setSelectedCustomerIds([])
          loadAll(true)
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to terminate customer')
        } finally {
          setBusyActionId(null)
          setConfirmDialog(null)
        }
      },
    })
  }

  const handleUnterminateCustomer = async (custList) => {
    const targets = (Array.isArray(custList) ? custList : [custList]).filter(
      (c) => c && c.userStatus === 'TERMINATED'
    )
    if (targets.length === 0) return
    setBusyActionId('bulk-unterm-cust')
    try {
      for (const cust of targets) {
        await unterminateCustomer(cust.userId)
      }
      notifyPortalNotificationsUpdated()
      toast.success(
        `Restored ${targets.length === 1 ? targets[0].displayName : `${targets.length} customers`}`
      )
      setSelectedCustomerIds([])
      loadAll(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to unterminate customer')
    } finally {
      setBusyActionId(null)
    }
  }

  const handleDeleteCustomer = (custList) => {
    const targets = (Array.isArray(custList) ? custList : [custList]).filter(
      (c) => c && c.userStatus === 'TERMINATED'
    )
    if (targets.length === 0) return
    const names = targets.map((c) => c.displayName).join(', ')
    setConfirmDialog({
      title: 'Delete Terminated Customer',
      message: `Permanently delete terminated customer(s): ${names}? All associated wallet records will be removed.`,
      confirmLabel: 'Delete Permanently',
      onConfirm: async () => {
        setBusyActionId('bulk-delete-cust')
        try {
          for (const cust of targets) {
            await deleteCustomer(cust.userId)
          }
          notifyPortalNotificationsUpdated()
          toast.success(
            `Deleted ${targets.length === 1 ? targets[0].displayName : `${targets.length} terminated customer(s)`}`
          )
          setSelectedCustomerIds([])
          loadAll(true)
        } catch (err) {
          toast.error(err.response?.data?.message || 'Failed to delete terminated customer')
        } finally {
          setBusyActionId(null)
          setConfirmDialog(null)
        }
      },
    })
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    setSavingSettings(true)
    try {
      const updated = await updateAdminSettings(platformSettings)
      setPlatformSettings(updated)
      toast.success('Auto-freeze governance settings saved')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save settings')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleSaveAdminProfile = async (e) => {
    e.preventDefault()
    if (!adminDisplayName.trim() || adminDisplayName.trim().length < 2) {
      toast.error('Enter a valid display name')
      return
    }
    setSavingAdminProfile(true)
    try {
      const updated = await updateAdminProfile({ displayName: adminDisplayName.trim() })
      setAdminProfile(updated)
      toast.success('Admin profile updated')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setSavingAdminProfile(false)
    }
  }

  const handleChangeAdminPassword = async (e) => {
    e.preventDefault()
    if (!oldPass || newPass.length < 6) {
      toast.error('Enter current password and new password (min 6 chars)')
      return
    }
    setSavingPass(true)
    try {
      await changeAdminPassword(oldPass, newPass)
      toast.success('Admin password updated')
      setOldPass('')
      setNewPass('')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password')
    } finally {
      setSavingPass(false)
    }
  }

  // ─── Derived Metrics & Filtered Lists ──────────────────────────────────────

  const pendingApprovalsCount = banks.filter((b) => b.status === 'PENDING_APPROVAL').length
  const approvedBanksCount = banks.filter((b) => b.status === 'APPROVED').length
  const rejectedBanksCount = banks.filter((b) => b.status === 'REJECTED').length
  const pausedBanksCount = registeredBanks.filter((b) => b.serverPaused && b.status !== 'TERMINATED').length
  const frozenCustomers = useMemo(
    () => customers.filter((c) => c.accountStatus === 'FROZEN'),
    [customers]
  )
  const totalTxnsCount = registeredBanks.reduce((acc, b) => acc + (b.totalTransactions || 0), 0)

  const uniqueBankNames = useMemo(() => {
    const names = new Set()
    registeredBanks.forEach((b) => names.add(b.bankName))
    customers.forEach((c) => {
      if (c.bankName) names.add(c.bankName)
    })
    return Array.from(names).sort()
  }, [registeredBanks, customers])

  const filteredApprovals = banks.filter((b) => {
    if (approvalStatusFilter && b.status !== approvalStatusFilter) return false
    const q = approvalSearch.trim().toLowerCase()
    if (!q) return true
    return (
      b.bankName?.toLowerCase().includes(q) ||
      b.managerName?.toLowerCase().includes(q) ||
      b.managerEmail?.toLowerCase().includes(q) ||
      b.organizationEmail?.toLowerCase().includes(q)
    )
  })

  const filteredRegisteredBanks = registeredBanks.filter((b) => {
    if (regBankFilter === 'ACTIVE' && (b.status !== 'APPROVED' || b.serverPaused)) return false
    if (regBankFilter === 'PAUSED' && (!b.serverPaused || b.status === 'TERMINATED')) return false
    if (regBankFilter === 'TERMINATED' && b.status !== 'TERMINATED') return false
    const q = regBankSearch.trim().toLowerCase()
    if (!q) return true
    return (
      b.bankName?.toLowerCase().includes(q) ||
      b.organizationEmail?.toLowerCase().includes(q) ||
      b.managerName?.toLowerCase().includes(q)
    )
  })

  const filteredCustomers = customers.filter((c) => {
    if (custBankFilter !== 'ALL' && c.bankName !== custBankFilter) return false
    if (custStatusFilter === 'ACTIVE' && (c.userStatus === 'TERMINATED' || c.accountStatus !== 'ACTIVE')) return false
    if (custStatusFilter === 'FROZEN' && c.accountStatus !== 'FROZEN') return false
    if (custStatusFilter === 'TERMINATED' && c.userStatus !== 'TERMINATED') return false
    const q = custSearch.trim().toLowerCase()
    if (!q) return true
    return (
      c.displayName?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.accountNumber?.toLowerCase().includes(q) ||
      c.upiId?.toLowerCase().includes(q) ||
      c.bankName?.toLowerCase().includes(q)
    )
  })

  const filteredFrozen = frozenCustomers.filter((c) => {
    if (frozenBankFilter !== 'ALL' && c.bankName !== frozenBankFilter) return false
    if (frozenTypeFilter === 'AUTO' && c.freezeType !== 'AUTO_3_DAY') return false
    if (frozenTypeFilter === 'MANUAL' && c.freezeType !== 'MANUAL') return false
    const q = frozenSearch.trim().toLowerCase()
    if (!q) return true
    return (
      c.displayName?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.upiId?.toLowerCase().includes(q) ||
      c.bankName?.toLowerCase().includes(q) ||
      c.freezeReason?.toLowerCase().includes(q)
    )
  })

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FB]">
        <PortalHeader
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onRefresh={() => loadAll(true)}
          refreshing={refreshing}
        />
        <BankingLoader
          title="OrbitPay Super Admin"
          subtitle="Loading registered banks, customer controls, and freeze rules..."
        />
      </div>
    )
  }

  const currentNav = ADMIN_NAV.find((n) => n.id === activeNav) || ADMIN_NAV[0]

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col">
      <PortalHeader
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onRefresh={() => loadAll(true)}
        refreshing={refreshing}
      />

      <div className="flex-1 flex relative">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ADMIN iOS LIQUID GLASS OBSIDIAN SIDEBAR */}
        <aside
          className={`fixed lg:sticky top-16 left-0 z-30 h-[calc(100vh-4rem)] ios-liquid-dark text-white border-r border-white/10 flex flex-col justify-between transition-all duration-200 ${sidebarOpen
            ? 'w-72 translate-x-0'
            : 'w-20 -translate-x-full lg:translate-x-0'
            }`}
        >
          <div className={`p-3.5 space-y-3 overflow-y-auto ${sidebarOpen ? '' : 'px-2.5'}`}>
            {/* 6 Index Options — iOS Liquid Glass Active Pill */}
            <nav aria-label="Super Admin Sidebar" className="space-y-1.5">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon
                const isActive = activeNav === item.id
                const badge =
                  item.id === 'approvals' && pendingApprovalsCount > 0
                    ? pendingApprovalsCount
                    : item.id === 'frozen' && frozenCustomers.length > 0
                      ? frozenCustomers.length
                      : item.id === 'mail' && mailUnreadCount > 0
                        ? mailUnreadCount
                        : null

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id)
                      if (window.innerWidth < 1024) setSidebarOpen(false)
                    }}
                    title={!sidebarOpen ? item.label : undefined}
                    className={`group relative w-full flex items-center rounded-2xl text-left transition-all ${sidebarOpen ? 'gap-3 px-4 py-3' : 'justify-center py-3 px-2'
                      } ${isActive
                        ? 'ios-liquid-pill-active text-[#E5C16C]'
                        : 'text-white/80 border border-transparent hover:bg-white/[0.06] hover:text-white'
                      }`}
                  >
                    <Icon
                      size={19}
                      className={`flex-shrink-0 transition-colors ${isActive
                        ? 'text-[#E5C16C]'
                        : 'text-white/75 group-hover:text-[#E5C16C]'
                        }`}
                    />
                    {sidebarOpen && (
                      <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                        <span className="text-sm font-medium leading-snug">
                          {item.label}
                        </span>
                        {badge !== null && (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${isActive
                              ? 'bg-[#C59B42] text-[#0B1221]'
                              : 'bg-white/15 text-[#E5C16C]'
                              }`}
                          >
                            {badge}
                          </span>
                        )}
                      </div>
                    )}
                    {!sidebarOpen && badge !== null && (
                      <span className="absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full bg-[#C59B42]" />
                    )}
                  </button>
                )
              })}
            </nav>
          </div>

          {/* Red Sign Out Button in Sidebar */}
          <div className="p-4 border-t border-white/20">
            <button
              type="button"
              onClick={logout}
              className={`${RED_BTN} w-full py-2.5 ${sidebarOpen ? 'px-4 text-sm' : 'px-0'}`}
              title="Sign Out"
            >
              <LogOut size={15} className="text-white" />
              {sidebarOpen && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT AREA (REDUCED GAP FROM SIDEBAR) */}
        <main className="flex-1 min-w-0 px-3 sm:px-5 py-6 w-full space-y-5">
          {['home', 'settings'].includes(activeNav) && (
            <div className="pb-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111827]">
                {currentNav.label}
              </h1>
            </div>
          )}

          {/* ─── 1. HOME (CLEAN BORDERLESS CARDS, NO DARK BLUE/GREEN) ────────── */}
          {activeNav === 'home' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={`${ADMIN_CARD} p-5 flex items-start justify-between gap-3`}>
                  <div>
                    <p className="section-label">Registered Banks</p>
                    <p className="text-3xl font-bold text-[#111827] mt-2 tabular-nums">
                      {registeredBanks.length}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-1">
                      {pausedBanksCount} server paused
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center">
                    <Landmark size={20} />
                  </div>
                </div>

                <div className={`${ADMIN_CARD} p-5 flex items-start justify-between gap-3`}>
                  <div>
                    <p className="section-label">Pending Bank Proofs</p>
                    <p className="text-3xl font-bold text-[#111827] mt-2 tabular-nums">
                      {pendingApprovalsCount}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-1">
                      {approvedBanksCount} approved
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center">
                    <ShieldCheck size={20} />
                  </div>
                </div>

                <div className={`${ADMIN_CARD} p-5 flex items-start justify-between gap-3`}>
                  <div>
                    <p className="section-label">Total Customers</p>
                    <p className="text-3xl font-bold text-[#111827] mt-2 tabular-nums">
                      {customers.length}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-1">
                      {totalTxnsCount} network transfers
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center">
                    <Users size={20} />
                  </div>
                </div>

                <div className={`${ADMIN_CARD} p-5 flex items-start justify-between gap-3`}>
                  <div>
                    <p className="section-label">Freezed Accounts</p>
                    <p className="text-3xl font-bold text-[#111827] mt-2 tabular-nums">
                      {frozenCustomers.length}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-1">
                      Auto-freeze: {platformSettings.autoFreezeEnabled ? 'Active' : 'Off'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center">
                    <Snowflake size={20} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ADMIN_NAV.filter((n) => n.id !== 'home').map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveNav(item.id)}
                      className={`${ADMIN_CARD} p-5 text-left hover:shadow-md transition-shadow flex items-center justify-between gap-3`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center flex-shrink-0">
                          <Icon size={20} />
                        </div>
                        <p className="text-base font-semibold text-[#111827] leading-snug">
                          {item.label}
                        </p>
                      </div>
                      <ArrowRight size={17} className="text-[#B8860B] flex-shrink-0" />
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {activeNav === 'approvals' && (
            <AdminApprovalsView
              banks={banks}
              filteredApprovals={filteredApprovals}
              selectedApprovalIds={selectedApprovalIds}
              setSelectedApprovalIds={setSelectedApprovalIds}
              approvalStatusFilter={approvalStatusFilter}
              setApprovalStatusFilter={setApprovalStatusFilter}
              approvalSearch={approvalSearch}
              setApprovalSearch={setApprovalSearch}
              pendingApprovalsCount={pendingApprovalsCount}
              approvedBanksCount={approvedBanksCount}
              rejectedBanksCount={rejectedBanksCount}
              busyActionId={busyActionId}
              reviewingId={reviewingId}
              handleBulkApproveSubmissions={handleBulkApproveSubmissions}
              handleReviewBank={handleReviewBank}
              setRejectTargets={setRejectTargets}
              setRejectionReason={setRejectionReason}
              setPreviewImage={setPreviewImage}
            />
          )}

          {activeNav === 'registered_banks' && (
            <AdminRegisteredBanksView
              registeredBanks={registeredBanks}
              filteredRegisteredBanks={filteredRegisteredBanks}
              selectedBankIds={selectedBankIds}
              setSelectedBankIds={setSelectedBankIds}
              regBankFilter={regBankFilter}
              setRegBankFilter={setRegBankFilter}
              regBankSearch={regBankSearch}
              setRegBankSearch={setRegBankSearch}
              pausedBanksCount={pausedBanksCount}
              busyActionId={busyActionId}
              setDetailBank={setDetailBank}
              handleToggleServerPause={handleToggleServerPause}
              handleTerminateBank={handleTerminateBank}
              handleUnterminateBank={handleUnterminateBank}
              handleDeleteBank={handleDeleteBank}
            />
          )}

          {activeNav === 'customers' && (
            <AdminCustomersView
              customers={customers}
              frozenCustomers={frozenCustomers}
              filteredCustomers={filteredCustomers}
              selectedCustomerIds={selectedCustomerIds}
              setSelectedCustomerIds={setSelectedCustomerIds}
              custSearch={custSearch}
              setCustSearch={setCustSearch}
              custBankFilter={custBankFilter}
              setCustBankFilter={setCustBankFilter}
              custStatusFilter={custStatusFilter}
              setCustStatusFilter={setCustStatusFilter}
              uniqueBankNames={uniqueBankNames}
              busyActionId={busyActionId}
              setFreezeTarget={setFreezeTarget}
              setFreezeReason={setFreezeReason}
              setFreezeDays={setFreezeDays}
              handleUnfreeze={handleUnfreeze}
              handleTerminateCustomer={handleTerminateCustomer}
              handleUnterminateCustomer={handleUnterminateCustomer}
              handleDeleteCustomer={handleDeleteCustomer}
            />
          )}

          {activeNav === 'frozen' && (
            <AdminFrozenView
              frozenCustomers={frozenCustomers}
              filteredFrozen={filteredFrozen}
              selectedFrozenIds={selectedFrozenIds}
              setSelectedFrozenIds={setSelectedFrozenIds}
              frozenSearch={frozenSearch}
              setFrozenSearch={setFrozenSearch}
              frozenTypeFilter={frozenTypeFilter}
              setFrozenTypeFilter={setFrozenTypeFilter}
              frozenBankFilter={frozenBankFilter}
              setFrozenBankFilter={setFrozenBankFilter}
              uniqueBankNames={uniqueBankNames}
              platformSettings={platformSettings}
              busyActionId={busyActionId}
              setActiveNav={setActiveNav}
              handleUnfreeze={handleUnfreeze}
            />
          )}

          {/* ─── 6. SETTINGS ──────────────────────────────────────────────────── */}
          {activeNav === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className={`${ADMIN_CARD} p-6 space-y-5 lg:col-span-2`}>
                <div className="flex items-center gap-3 pb-3 border-b border-[#F1F5F9]">
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center">
                    <Snowflake size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">
                      Automatic UPI Freeze Policy
                    </h2>
                    <p className="text-sm text-[#6B7280]">
                      Configure when high-frequency customer transactions trigger an automatic 3-day UPI freeze.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 accent-[#0B1221]"
                      checked={platformSettings.autoFreezeEnabled}
                      onChange={(e) =>
                        setPlatformSettings((p) => ({ ...p, autoFreezeEnabled: e.target.checked }))
                      }
                    />
                    <span className="text-sm font-semibold text-[#111827]">
                      Enable Automatic 3-Day UPI Freeze on High Transaction Velocity
                    </span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="section-label block mb-1.5">
                        Max Transactions Trigger
                      </label>
                      <input
                        type="number"
                        min="2"
                        max="100"
                        className="input-field"
                        value={platformSettings.autoFreezeMaxTxns}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({
                            ...p,
                            autoFreezeMaxTxns: parseInt(e.target.value, 10) || 5,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="section-label block mb-1.5">Window (Hours)</label>
                      <input
                        type="number"
                        min="1"
                        max="168"
                        className="input-field"
                        value={platformSettings.autoFreezeWindowHours}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({
                            ...p,
                            autoFreezeWindowHours: parseInt(e.target.value, 10) || 24,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="section-label block mb-1.5">Freeze Duration (Days)</label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        className="input-field"
                        value={platformSettings.autoFreezeDays}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({
                            ...p,
                            autoFreezeDays: parseInt(e.target.value, 10) || 3,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className={`${SKY_BTN} px-6 py-2.5 text-sm`}
                    >
                      {savingSettings ? <Spinner size={15} color="white" /> : 'Save Freeze Policy'}
                    </button>
                  </div>
                </form>
              </div>

              <div className={`${ADMIN_CARD} p-6 space-y-4`}>
                <div className="flex items-center gap-3 pb-3 border-b border-[#F1F5F9]">
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center">
                    <UserCheck size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">Admin Profile</h2>
                    <p className="text-sm text-[#6B7280]">{adminProfile?.email}</p>
                  </div>
                </div>

                <form onSubmit={handleSaveAdminProfile} className="space-y-4">
                  <div>
                    <label className="section-label block mb-1.5">Display Name</label>
                    <input
                      type="text"
                      className="input-field"
                      value={adminDisplayName}
                      onChange={(e) => setAdminDisplayName(e.target.value)}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingAdminProfile}
                    className={`${SKY_BTN} w-full py-2.5 text-sm`}
                  >
                    {savingAdminProfile ? <Spinner size={15} color="white" /> : 'Update Profile'}
                  </button>
                </form>
              </div>

              <div className={`${ADMIN_CARD} p-6 space-y-4`}>
                <div className="flex items-center gap-3 pb-3 border-b border-[#F1F5F9]">
                  <div className="w-10 h-10 rounded-xl bg-[#FBF7EC] text-[#B8860B] flex items-center justify-center">
                    <Lock size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">Security Password</h2>
                    <p className="text-sm text-[#6B7280]">Update Super Admin login password</p>
                  </div>
                </div>

                <form onSubmit={handleChangeAdminPassword} className="space-y-4">
                  <div>
                    <label className="section-label block mb-1.5">Current Password</label>
                    <input
                      type="password"
                      className="input-field"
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
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPass}
                    className={`${SKY_BTN} w-full py-2.5 text-sm`}
                  >
                    {savingPass ? <Spinner size={15} color="white" /> : 'Change Password'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ─── 6. GMAIL-STYLE MAIL WORKSPACE ────────────────────────────────── */}
          {activeNav === 'mail' && (
            <MailWorkspace onUnreadChange={setMailUnreadCount} />
          )}
        </main>
      </div>

      {/* ─── BANK DETAILS MODAL ──────────────────────────────────────────────── */}
      {detailBank && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-[#0B1221] text-white flex items-center justify-between">
              <h3 className="text-lg font-bold">{detailBank.bankName} — Institution Details</h3>
              <button
                type="button"
                onClick={() => setDetailBank(null)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
                  <p className="section-label">Organization Email</p>
                  <p className="text-sm font-semibold text-[#111827] mt-1">{detailBank.organizationEmail}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
                  <p className="section-label">Bank Manager</p>
                  <p className="text-sm font-semibold text-[#111827] mt-1">
                    {detailBank.managerName} ({detailBank.managerEmail})
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
                  <p className="section-label">Customer Accounts</p>
                  <p className="text-xl font-bold text-[#111827] mt-1">{detailBank.totalCustomerAccounts}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFC]">
                  <p className="section-label">Bank User Transactions</p>
                  <p className="text-xl font-bold text-[#111827] mt-1">{detailBank.totalTransactions}</p>
                </div>
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#F8FAFC]">
                  <p className="section-label">Branch / HQ Address</p>
                  <p className="text-sm text-[#111827] mt-1">{detailBank.address}</p>
                </div>
              </div>

              {detailBank.locationImageProof && (
                <div>
                  <p className="section-label mb-2">Location Proof Image</p>
                  <img
                    src={detailBank.locationImageProof}
                    alt={detailBank.bankName}
                    className="w-full max-h-64 object-cover rounded-xl"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── MANUAL FREEZE CUSTOMER MODAL ────────────────────────────────────── */}
      {freezeTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-[#0B1221] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                Freeze Account —{' '}
                {Array.isArray(freezeTarget)
                  ? `${freezeTarget.length} Selected Customer(s)`
                  : freezeTarget.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setFreezeTarget(null)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitFreeze} className="p-6 space-y-4">
              <div>
                <label className="section-label block mb-1.5">Freeze Reason</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Suspicious activity or compliance hold"
                  value={freezeReason}
                  onChange={(e) => setFreezeReason(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="section-label block mb-1.5">
                  Duration in Days (optional, leave blank for indefinite)
                </label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  className="input-field"
                  placeholder="e.g. 3"
                  value={freezeDays}
                  onChange={(e) => setFreezeDays(e.target.value)}
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFreezeTarget(null)}
                  className={`${SKY_BTN} flex-1 py-2.5 opacity-80`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingFreeze}
                  className={`${SKY_BTN} flex-1 py-2.5`}
                >
                  {submittingFreeze ? <Spinner size={15} color="white" /> : 'Confirm Freeze'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── REJECTION DESCRIPTION MODAL ────────────────────────────────────── */}
      {rejectTargets && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-[#0B1221] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                Reject Application —{' '}
                {rejectTargets.length === 1
                  ? rejectTargets[0].bankName
                  : `${rejectTargets.length} Selected Banks`}
              </h3>
              <button
                type="button"
                onClick={() => setRejectTargets(null)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitRejectModal} className="p-6 space-y-4">
              <div>
                <label className="section-label block mb-1.5">
                  Rejection Description (Visible to Bank) <span className="text-[#DC2626]">*</span>
                </label>
                <textarea
                  rows={4}
                  className="input-field"
                  placeholder="Describe why this bank application is being rejected (e.g. blurry location proof, mismatched organization email)..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectTargets(null)}
                  className="btn-secondary flex-1 py-2.5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReject}
                  className={`${RED_BTN} flex-1 py-2.5`}
                >
                  {submittingReject ? <Spinner size={15} color="white" /> : 'Submit Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── IN-APP CONFIRMATION MODAL ─────────────────────────────────────── */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !busyActionId && setConfirmDialog(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-[#E2E8F0] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center flex-shrink-0">
                <Ban size={18} />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827]">{confirmDialog.title}</h3>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                  {confirmDialog.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={Boolean(busyActionId)}
                onClick={() => setConfirmDialog(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyActionId)}
                onClick={confirmDialog.onConfirm}
                className={`${RED_BTN} px-4 py-2 text-xs`}
              >
                {busyActionId ? <Spinner size={13} color="white" /> : confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── IMAGE LIGHTBOX MODAL ────────────────────────────────────────────── */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#111827]">{previewImage.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-full hover:bg-[#F3F4F6] text-[#6B7280]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 bg-[#0B1221] flex items-center justify-center max-h-[75vh]">
              <img
                src={previewImage.src}
                alt={previewImage.title}
                className="max-h-[68vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
