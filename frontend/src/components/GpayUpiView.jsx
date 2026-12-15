import { useState, useEffect, useCallback, useRef } from 'react'
import {
  QrCode,
  Send,
  ArrowUpRight,
  ArrowDownLeft,
  Copy,
  Check,
  Smartphone,
  Landmark,
  Search,
  MessageCircle,
  History,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  ScanLine,
  HandCoins,
  Banknote,
  X,
  RefreshCw,
  ArrowRight,
  ChevronDown,
  Lock,
  Upload,
} from 'lucide-react'
import toast from 'react-hot-toast'
import QrCodeSvg from './QrCodeSvg.jsx'
import BankLogoBadge from './BankLogoBadge.jsx'
import Spinner from './Spinner.jsx'
import {
  getMyUpiProfile,
  getUpiBanks,
  setupUpi,
  resolveUpiRecipient,
  getUpiContacts,
  getUpiConversation,
  sendUpiChatText,
  payViaUpi,
  requestViaUpi,
  approveMoneyRequest,
  declineMoneyRequest,
} from '../api/customer'
import { notifyPortalNotificationsUpdated } from '../api/notifications'
import { subscribeUserRealtime } from '../utils/realtime'

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function getInitials(name) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : parts[0].slice(0, 2).toUpperCase()
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const AVATAR_TONES = [
  'bg-[#EEF2FF] text-[#0071E3]',
  'bg-[#ECFDF5] text-[#059669]',
  'bg-[#F0FDFA] text-[#0F766E]',
  'bg-[#FEF3C7] text-[#B45309]',
  'bg-[#EFF6FF] text-[#1D4ED8]',
]

function avatarTone(name) {
  let sum = 0
  for (let i = 0; i < (name || '').length; i++) sum += name.charCodeAt(i)
  return AVATAR_TONES[sum % AVATAR_TONES.length]
}

function UpiBankSelectList({ banks, selectedBankId, onSelect }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const selected = banks.find((b) => b.bankId === selectedBankId) || null

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`w-full rounded-xl bg-[#F5F5F7] border px-4 py-2.5 text-sm text-[#1D1D1F] flex items-center justify-between gap-3 transition-colors ${open ? 'bg-white border-[#0071E3]' : 'border-transparent hover:bg-[#ECECEE]'
          }`}
      >
        {selected ? (
          <span className="flex items-center gap-2.5 min-w-0">
            <BankLogoBadge bankName={selected.bankName} size={26} />
            <span className="font-semibold text-[#1D1D1F] truncate">{selected.bankName}</span>
          </span>
        ) : (
          <span className="text-[#6E6E73]">Select the bank</span>
        )}
        <ChevronDown
          size={16}
          className={`text-[#6E6E73] flex-shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''
            }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-white shadow-[0_12px_36px_rgba(0,0,0,0.12)] border border-black/[0.06] p-1.5 space-y-0.5 max-h-64 overflow-y-auto">
          {banks.map((bank) => {
            const active = bank.bankId === selectedBankId
            return (
              <button
                key={bank.bankId}
                type="button"
                onClick={() => {
                  onSelect(bank.bankId)
                  setOpen(false)
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${active
                  ? 'bg-[#0071E3] text-white'
                  : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                  }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <BankLogoBadge bankName={bank.bankName} size={32} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{bank.bankName}</span>
                    <span
                      className={`block text-xs truncate ${active ? 'text-white/80' : 'text-[#6E6E73]'
                        }`}
                    >
                      {bank.organizationEmail}
                    </span>
                  </span>
                </span>
                {active && <Check size={15} strokeWidth={2.5} className="flex-shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
      {/* ─── ENTER UPI PIN MODAL (TRIGGERED ON PAY NOW) ─────────────────────── */}
      {showQuickPinModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowQuickPinModal(false)}
        >
          <div
            className="bg-white rounded-[28px] max-w-sm w-full overflow-hidden border border-black/[0.06] shadow-[0_24px_64px_rgba(0,0,0,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-black/[0.06] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold tracking-tight text-[#1D1D1F]">
                  Enter UPI Payments PIN
                </h3>
                <p className="text-xs text-[#6E6E73] mt-0.5">
                  Authorize ₹{Number(quickAmount || 0).toLocaleString('en-IN')} to{' '}
                  {resolvedPeer?.displayName || quickRecipient}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowQuickPinModal(false)
                  setQuickPin('')
                }}
                className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleConfirmQuickPayWithPin} className="p-6 space-y-4">
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                autoFocus
                className="w-full rounded-2xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-3 text-center text-lg font-semibold tracking-[0.35em] text-[#1D1D1F]"
                placeholder="••••••"
                value={quickPin}
                onChange={(e) => setQuickPin(e.target.value.replace(/[^0-9]/g, ''))}
                required
              />
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickPinModal(false)
                    setQuickPin('')
                  }}
                  className="flex-1 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold py-2.5 px-4 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingQuick}
                  className="flex-1 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold py-2.5 px-4 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {submittingQuick ? <Spinner size={15} color="white" /> : 'Confirm & Pay'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function GpayUpiView({
  profile,
  wallet,
  transfers = [],
  onOpenBankDirectory,
  onOpenSettings,
  onDataChanged,
}) {
  const [upiProfile, setUpiProfile] = useState(null)
  const [upiBanks, setUpiBanks] = useState([])
  const [contacts, setContacts] = useState([])
  const [loadingUpi, setLoadingUpi] = useState(true)
  const [showSetup, setShowSetup] = useState(false)

  // Setup state (1st time UPI Creator)
  const [phoneInput, setPhoneInput] = useState('')
  const [selectedBankId, setSelectedBankId] = useState(null)
  const [activating, setActivating] = useState(false)

  // Active workspace tabs
  const [subTab, setSubTab] = useState('chats') // 'chats' | 'history' | 'qr'
  const [copiedId, setCopiedId] = useState(false)

  // People & Chats state
  const [contactSearch, setContactSearch] = useState('')
  const [activePeer, setActivePeer] = useState(null)
  const [threadItems, setThreadItems] = useState([])
  const [loadingThread, setLoadingThread] = useState(false)
  const [chatText, setChatText] = useState('')
  const [sendingText, setSendingText] = useState(false)

  // Chat inline Pay / Request composer state
  const [composerMode, setComposerMode] = useState(null) // null | 'pay' | 'request'
  const [inlineAmount, setInlineAmount] = useState('')
  const [inlineNote, setInlineNote] = useState('')
  const [inlinePin, setInlinePin] = useState('')
  const [submittingInline, setSubmittingInline] = useState(false)

  // Approving incoming pending collect request in chat
  const [payingReqId, setPayingReqId] = useState(null)
  const [reqPin, setReqPin] = useState('')
  const [processingReqId, setProcessingReqId] = useState(null)

  // Modals: Quick Pay / Scan QR / My QR
  const [showQrModal, setShowQrModal] = useState(false)
  const [quickModal, setQuickModal] = useState(null) // null | 'pay' | 'request' | 'scan'
  const [quickRecipient, setQuickRecipient] = useState('')
  const [resolvedPeer, setResolvedPeer] = useState(null)
  const [resolvingPeer, setResolvingPeer] = useState(false)
  const [quickAmount, setQuickAmount] = useState('')
  const [quickNote, setQuickNote] = useState('')
  const [quickPin, setQuickPin] = useState('')
  const [showQuickPinModal, setShowQuickPinModal] = useState(false)
  const [submittingQuick, setSubmittingQuick] = useState(false)
  const [qrInputText, setQrInputText] = useState('')

  const threadEndRef = useRef(null)

  const loadUpiState = useCallback(async () => {
    setLoadingUpi(true)
    try {
      const [meData, banksData, contactsData] = await Promise.all([
        getMyUpiProfile(),
        getUpiBanks(),
        getUpiContacts(),
      ])
      const activeProfile = meData?.registered ? meData.profile : null
      setUpiProfile(activeProfile)
      setUpiBanks(Array.isArray(banksData) ? banksData : [])
      const contactList = Array.isArray(contactsData) ? contactsData : []
      setContacts(contactList)

      if (!activeProfile) {
        setShowSetup(true)
        if (profile?.phoneNumber && !phoneInput) {
          setPhoneInput(profile.phoneNumber)
        }
        const preferredBank =
          banksData.find((b) => b.accountApproved) || banksData[0] || null
        if (preferredBank && !selectedBankId) {
          setSelectedBankId(preferredBank.bankId)
        }
      } else {
        setShowSetup(false)
      }

      if (contactList.length > 0) {
        setActivePeer((prev) => {
          if (!prev) return contactList[0]
          return contactList.find((c) => c.userId === prev.userId) || contactList[0]
        })
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load UPI workspace')
    } finally {
      setLoadingUpi(false)
    }
  }, [profile?.phoneNumber])

  useEffect(() => {
    loadUpiState()
  }, [loadUpiState])

  const loadThread = useCallback(async (peerId) => {
    if (!peerId) return
    setLoadingThread(true)
    try {
      const data = await getUpiConversation(peerId)
      setThreadItems(Array.isArray(data) ? data : [])
    } catch {
      setThreadItems([])
    } finally {
      setLoadingThread(false)
    }
  }, [])

  useEffect(() => {
    if (activePeer?.userId && upiProfile && !showSetup) {
      loadThread(activePeer.userId)
    }
  }, [activePeer?.userId, upiProfile, showSetup, loadThread])

  useEffect(() => {
    if (threadItems.length > 0 && threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [threadItems.length])

  // Real-time SSE updates + gentle fallback refresh for GPay live chats
  useEffect(() => {
    if (!upiProfile || showSetup || subTab !== 'chats') return

    const unsubscribe = subscribeUserRealtime({
      onUpiChat: (evt) => {
        if (evt?.peerUserId === activePeer?.userId && evt?.item) {
          setThreadItems((prev) =>
            prev.some((x) => x.itemId === evt.item.itemId) ? prev : [...prev, evt.item]
          )
        }
        getUpiContacts()
          .then((list) => Array.isArray(list) && setContacts(list))
          .catch(() => { })
      },
      onTransfer: (evt) => {
        if (activePeer?.userId && evt?.peerUserId === activePeer.userId) {
          loadThread(activePeer.userId)
        }
        getUpiContacts()
          .then((list) => Array.isArray(list) && setContacts(list))
          .catch(() => { })
        onDataChanged?.()
      },
      onMoneyRequest: (evt) => {
        if (activePeer?.userId && evt?.peerUserId === activePeer.userId) {
          loadThread(activePeer.userId)
        }
        getUpiContacts()
          .then((list) => Array.isArray(list) && setContacts(list))
          .catch(() => { })
      },
    })

    const timer = setInterval(() => {
      if (activePeer?.userId) {
        loadThread(activePeer.userId)
      }
    }, 20000)

    return () => {
      unsubscribe()
      clearInterval(timer)
    }
  }, [upiProfile, showSetup, subTab, activePeer?.userId, loadThread, onDataChanged])

  const handleCopyUpiId = async () => {
    if (!upiProfile?.upiId) return
    try {
      await navigator.clipboard.writeText(upiProfile.upiId)
      setCopiedId(true)
      toast.success('UPI ID copied')
      setTimeout(() => setCopiedId(false), 1800)
    } catch {
      toast.error('Copy failed')
    }
  }

  const handleActivateUpi = async (e) => {
    e.preventDefault()
    if (!phoneInput.trim()) {
      toast.error('Enter your phone number linked to your bank account')
      return
    }
    if (!selectedBankId) {
      toast.error('Select a bank to link with UPI')
      return
    }
    setActivating(true)
    try {
      const created = await setupUpi(selectedBankId, phoneInput.trim())
      setUpiProfile(created)
      setShowSetup(false)
      notifyPortalNotificationsUpdated()
      toast.success(`UPI Activated: ${created.upiId}`)
      loadUpiState()
      onDataChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Phone & bank account verification failed')
    } finally {
      setActivating(false)
    }
  }

  const handleSendChat = async (e) => {
    e.preventDefault()
    if (!activePeer?.userId || !chatText.trim()) return
    setSendingText(true)
    try {
      const sent = await sendUpiChatText(activePeer.userId, chatText.trim())
      setThreadItems((prev) => [...prev, sent])
      setChatText('')
      notifyPortalNotificationsUpdated()
      getUpiContacts().then((c) => setContacts(Array.isArray(c) ? c : [])).catch(() => { })
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send message')
    } finally {
      setSendingText(false)
    }
  }

  const handleInlineSubmit = async (e) => {
    e.preventDefault()
    if (!activePeer?.userId || !composerMode) return
    const amt = parseFloat(inlineAmount)
    if (!amt || amt < 1) {
      toast.error('Enter a valid amount (minimum ₹1.00)')
      return
    }
    if (composerMode === 'pay' && (!inlinePin || inlinePin.length < 4)) {
      toast.error('Enter your 4-6 digit transaction PIN')
      return
    }

    setSubmittingInline(true)
    try {
      const amountMinor = Math.round(amt * 100)
      if (composerMode === 'pay') {
        await payViaUpi(
          {
            peerUserId: activePeer.userId,
            amountMinor,
            note: inlineNote.trim() || `UPI Payment to ${activePeer.displayName}`,
            pin: inlinePin,
          },
          generateUUID()
        )
        toast.success(`Paid ₹${amt.toLocaleString('en-IN')} to ${activePeer.displayName}`)
      } else {
        await requestViaUpi({
          peerUserId: activePeer.userId,
          amountMinor,
          note: inlineNote.trim() || `Payment request from ${profile?.displayName || 'User'}`,
        })
        toast.success(`Requested ₹${amt.toLocaleString('en-IN')} from ${activePeer.displayName}`)
      }
      setComposerMode(null)
      setInlineAmount('')
      setInlineNote('')
      setInlinePin('')
      notifyPortalNotificationsUpdated()
      loadThread(activePeer.userId)
      loadUpiState()
      onDataChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'UPI action failed')
    } finally {
      setSubmittingInline(false)
    }
  }

  const handleApproveRequest = async (requestId) => {
    if (!reqPin || reqPin.length < 4) {
      toast.error('Enter your 4-6 digit transaction PIN')
      return
    }
    setProcessingReqId(requestId)
    try {
      await approveMoneyRequest(requestId, reqPin, generateUUID())
      toast.success('Money request paid!')
      setPayingReqId(null)
      setReqPin('')
      notifyPortalNotificationsUpdated()
      loadThread(activePeer?.userId)
      onDataChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed')
    } finally {
      setProcessingReqId(null)
    }
  }

  const handleDeclineRequest = async (requestId) => {
    setProcessingReqId(requestId)
    try {
      await declineMoneyRequest(requestId)
      toast.success('Request declined')
      notifyPortalNotificationsUpdated()
      loadThread(activePeer?.userId)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to decline request')
    } finally {
      setProcessingReqId(null)
    }
  }

  const handleResolveRecipient = async (queryVal) => {
    const q = (queryVal ?? quickRecipient).trim()
    if (!q) return
    setResolvingPeer(true)
    try {
      const res = await resolveUpiRecipient(q)
      setResolvedPeer(res)
      if (quickModal === 'scan') {
        setQuickRecipient(res.upiId || res.paymentId)
        setQuickModal('pay')
      }
      toast.success(`Verified recipient: ${res.displayName}`)
    } catch (err) {
      setResolvedPeer(null)
      toast.error(err.response?.data?.message || 'Recipient UPI / phone / email not found')
    } finally {
      setResolvingPeer(false)
    }
  }

  const handleQrImageScan = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
        const bitmap = await createImageBitmap(file)
        const barcodes = await detector.detect(bitmap)
        if (barcodes.length > 0 && barcodes[0].rawValue) {
          setQrInputText(barcodes[0].rawValue)
          await handleResolveRecipient(barcodes[0].rawValue)
          return
        }
      } catch {
        // fallback message below
      }
    }
    toast.error('Could not decode QR image automatically in this browser. Paste the QR / UPI ID string below.')
  }

  const handleQuickSubmit = async (e) => {
    e.preventDefault()
    if (!quickRecipient.trim()) {
      toast.error('Enter UPI ID, phone number, email, or QR payload')
      return
    }
    const amt = parseFloat(quickAmount)
    if (!amt || amt < 1) {
      toast.error('Enter valid amount (minimum ₹1.00)')
      return
    }
    if (quickModal === 'pay') {
      if (!profile?.pinSet) {
        toast.error('UPI PIN is not set. Set your UPI Payments PIN in Settings before sending money.')
        return
      }
      setQuickPin('')
      setShowQuickPinModal(true)
      return
    }
    setSubmittingQuick(true)
    try {
      const amountMinor = Math.round(amt * 100)
      await requestViaUpi({
        recipient: quickRecipient.trim(),
        amountMinor,
        note: quickNote.trim() || 'OrbitPay UPI Collect Request',
      })
      toast.success(`Collect request for ₹${amt.toLocaleString('en-IN')} sent`)
      setQuickModal(null)
      setQuickRecipient('')
      setResolvedPeer(null)
      setQuickAmount('')
      setQuickNote('')
      setQuickPin('')
      notifyPortalNotificationsUpdated()
      loadUpiState()
      if (activePeer?.userId) loadThread(activePeer.userId)
      onDataChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'UPI transaction failed')
    } finally {
      setSubmittingQuick(false)
    }
  }

  const handleConfirmQuickPayWithPin = async (e) => {
    e.preventDefault()
    if (!profile?.pinSet) {
      toast.error('UPI PIN is not set. Set your UPI Payments PIN in Settings first.')
      setShowQuickPinModal(false)
      return
    }
    if (!/^(\d{4}|\d{6})$/.test(quickPin)) {
      toast.error('Enter your 4 or 6 digit UPI PIN')
      return
    }
    const amt = parseFloat(quickAmount)
    setSubmittingQuick(true)
    try {
      const amountMinor = Math.round(amt * 100)
      await payViaUpi(
        {
          recipient: quickRecipient.trim(),
          amountMinor,
          note: quickNote.trim() || 'OrbitPay UPI Payment',
          pin: quickPin,
        },
        generateUUID()
      )
      toast.success(`₹${amt.toLocaleString('en-IN')} paid via UPI`)
      setShowQuickPinModal(false)
      setQuickModal(null)
      setQuickRecipient('')
      setResolvedPeer(null)
      setQuickAmount('')
      setQuickNote('')
      setQuickPin('')
      notifyPortalNotificationsUpdated()
      loadUpiState()
      if (activePeer?.userId) loadThread(activePeer.userId)
      onDataChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'UPI payment failed')
    } finally {
      setSubmittingQuick(false)
    }
  }

  const filteredContacts = contacts.filter((c) => {
    const q = contactSearch.trim().toLowerCase()
    if (!q) return true
    return (
      c.displayName?.toLowerCase().includes(q) ||
      c.upiId?.toLowerCase().includes(q) ||
      c.phoneNumber?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.paymentId?.toLowerCase().includes(q)
    )
  })

  if (loadingUpi) {
    return (
      <div className="panel p-12 text-center space-y-3">
        <Spinner size={28} />
        <p className="text-sm text-[#6B7280]">Loading UPI profile & bank links...</p>
      </div>
    )
  }

  // ─── 1ST-TIME UPI CREATOR / RE-LINK FLOW (APPLE.COM STYLE) ─────────────────
  if (!upiProfile || showSetup) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="bg-white rounded-[28px] p-6 sm:p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.05] space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.06] pb-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[#ECECEE] text-[#1D1D1F] pl-1.5 pr-3.5 py-1 text-xs font-semibold">
                <span className="w-5 h-5 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  <Smartphone size={11} strokeWidth={2.1} />
                </span>
                <span>UPI Setup</span>
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-[#1D1D1F] mt-2.5">
                {upiProfile ? 'Switch Linked Bank' : 'Create Your OrbitPay UPI ID'}
              </h2>
            </div>
            {upiProfile && (
              <button
                type="button"
                onClick={() => setShowSetup(false)}
                className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold py-2 px-4 transition-colors"
              >
                Back to UPI Home
              </button>
            )}
          </div>

          <form onSubmit={handleActivateUpi} className="space-y-5">
            {/* Step 1: Phone Number */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#6E6E73]">
                  Mobile Number Linked with Bank
                </label>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="text-xs font-medium text-[#0071E3] hover:underline"
                  >
                    Manage Mobile in Settings
                  </button>
                )}
              </div>
              <div className="relative">
                <Smartphone
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6E73]"
                />
                <input
                  type="tel"
                  className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none pl-10 pr-4 py-2.5 text-sm text-[#1D1D1F] transition-colors"
                  placeholder="Enter registered mobile number"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                />
              </div>
            </div>

            {/* Step 2: Select Bank Dropdown List with Bank Logo */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#6E6E73]">
                  Select Bank
                </label>
                <span className="text-xs text-[#6E6E73]">
                  {upiBanks.length} bank{upiBanks.length === 1 ? '' : 's'} available
                </span>
              </div>

              {upiBanks.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#F5F5F7] text-center text-sm text-[#6E6E73]">
                  No approved banks available yet.
                </div>
              ) : (
                <UpiBankSelectList
                  banks={upiBanks}
                  selectedBankId={selectedBankId}
                  onSelect={setSelectedBankId}
                />
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={activating || upiBanks.length === 0}
                className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white py-2.5 pl-5 pr-2.5 text-xs font-semibold inline-flex items-center gap-2 shadow-sm transition-colors"
              >
                {activating ? (
                  <Spinner size={15} color="white" />
                ) : (
                  <>
                    <span>Verify &amp; Activate UPI</span>
                    <span className="w-6 h-6 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                      <ArrowRight size={12} strokeWidth={2.2} />
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  // ─── ACTIVE GPAY UPI WORKSPACE ────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Top GPay Quick Actions Card */}
      <div className="bg-white rounded-[24px] p-6 sm:p-7 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04]">
        <div className="flex flex-col items-center justify-center gap-4">
          {/* Apple-Style Monochrome + Apple Blue Quick Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-2xl mx-auto">
            <button
              type="button"
              onClick={() => {
                setResolvedPeer(null)
                setQuickRecipient('')
                setQuickAmount('')
                setQuickNote('')
                setQuickPin('')
                setQuickModal('pay')
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white px-4 py-3.5 text-xs font-semibold shadow-sm transition-colors"
            >
              <span className="w-7 h-7 rounded-lg border-[1.5px] border-white/85 text-white flex items-center justify-center">
                <Send size={13} strokeWidth={2.1} />
              </span>
              <span>Pay UPI / Phone</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setResolvedPeer(null)
                setQuickRecipient('')
                setQuickAmount('')
                setQuickNote('')
                setQuickModal('request')
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-xl bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] px-4 py-3.5 text-xs font-semibold transition-colors"
            >
              <span className="w-7 h-7 rounded-lg border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                <HandCoins size={13} strokeWidth={2.1} />
              </span>
              <span>Request Money</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQrInputText('')
                setResolvedPeer(null)
                setQuickModal('scan')
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-xl bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] px-4 py-3.5 text-xs font-semibold transition-colors"
            >
              <span className="w-7 h-7 rounded-lg border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                <ScanLine size={13} strokeWidth={2.1} />
              </span>
              <span>Scan / Pay QR</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="flex flex-col items-center justify-center gap-2 rounded-xl bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] px-4 py-3.5 text-xs font-semibold transition-colors"
            >
              <span className="w-7 h-7 rounded-lg border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                <QrCode size={13} strokeWidth={2.1} />
              </span>
              <span>My QR Code</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSetup(true)}
            className="text-xs font-semibold text-[#0071E3] hover:underline"
          >
            Switch Linked Bank
          </button>
        </div>
      </div>

      {/* Sub-navigation Bar (Centered) */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex rounded-xl bg-[#ECECEE] p-1">
          {[
            { id: 'chats', label: 'People & Chats', icon: MessageCircle },
            { id: 'history', label: `Payment History (${transfers.length})`, icon: History },
            { id: 'qr', label: 'My QR & Bank', icon: QrCode },
          ].map((tab) => {
            const Icon = tab.icon
            const active = subTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg pl-2 pr-4 py-1.5 text-xs font-semibold transition-all ${active
                  ? 'bg-white text-[#1D1D1F] shadow-sm'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
              >
                <span className="w-5 h-5 rounded-md border-[1.5px] border-current/70 flex items-center justify-center">
                  <Icon size={11} strokeWidth={2.1} />
                </span>
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            loadUpiState()
            if (activePeer?.userId) loadThread(activePeer.userId)
          }}
          className="rounded-xl bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] pl-2 pr-4 py-1.5 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <span className="w-6 h-6 rounded-lg border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
            <RefreshCw size={11} strokeWidth={2.2} />
          </span>
          <span>Sync Chats</span>
        </button>
      </div>

      {/* ─── TAB 1: GPAY PEOPLE & CHATS ─────────────────────────────────────── */}
      {subTab === 'chats' && (
        <div className="space-y-5">
          {/* Split Chat & Payment Thread */}
          <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
            {/* Contacts Column */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-black/[0.06] flex flex-col bg-[#F5F5F7]/50">
              <div className="p-4 border-b border-black/[0.06] bg-white">
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73]"
                  />
                  <input
                    type="text"
                    className="input-field pl-9 py-2 text-sm bg-[#F5F5F7] border-transparent focus:bg-white"
                    placeholder="Search name, UPI ID, or phone..."
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05] max-h-[480px]">
                {filteredContacts.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[#6E6E73]">
                    No matching contacts found. Register another Customer account or use Pay UPI / Phone above.
                  </div>
                ) : (
                  filteredContacts.map((c) => {
                    const selected = activePeer?.userId === c.userId
                    return (
                      <button
                        key={c.userId}
                        type="button"
                        onClick={() => {
                          setActivePeer(c)
                          setComposerMode(null)
                        }}
                        className={`w-full text-left px-4 py-3.5 flex items-center gap-3 transition-colors ${selected ? 'bg-[#F5F5F7]' : 'bg-white hover:bg-[#F5F5F7]/70'
                          }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${avatarTone(
                            c.displayName
                          )}`}
                        >
                          {getInitials(c.displayName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#111827] truncate">
                              {c.displayName}
                            </p>
                            {c.lastActivityAt && (
                              <span className="text-[11px] text-[#6B7280] flex-shrink-0">
                                {formatTime(c.lastActivityAt)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#6B7280] truncate mt-0.5">
                            {c.lastMessage || c.upiId || c.paymentId}
                          </p>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </div>

            {/* Active Conversation Column */}
            <div className="lg:col-span-8 flex flex-col bg-white">
              {!activePeer ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#E8E8ED] text-[#1D1D1F] flex items-center justify-center">
                    <MessageCircle size={22} strokeWidth={2.2} />
                  </div>
                  <p className="text-base font-semibold text-[#1D1D1F]">
                    Select a person to pay or chat
                  </p>
                  <p className="text-sm text-[#6E6E73] max-w-sm">
                    Every UPI payment, collect request, and text message appears together inside a single GPay thread.
                  </p>
                </div>
              ) : (
                <>
                  {/* Contact Header */}
                  <div className="px-5 py-4 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3 bg-white">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${avatarTone(
                          activePeer.displayName
                        )}`}
                      >
                        {getInitials(activePeer.displayName)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-base font-bold text-[#111827] truncate">
                          {activePeer.displayName}
                        </p>
                        <p className="text-xs text-[#6B7280] truncate">
                          {activePeer.upiId || activePeer.paymentId}
                          {activePeer.bankName ? ` • ${activePeer.bankName}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setComposerMode(composerMode === 'pay' ? null : 'pay')
                        }
                        className="btn-primary py-2 px-4 text-xs"
                      >
                        <Send size={13} />
                        <span>Pay</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setComposerMode(composerMode === 'request' ? null : 'request')
                        }
                        className="btn-secondary py-2 px-4 text-xs"
                      >
                        <HandCoins size={13} />
                        <span>Request</span>
                      </button>
                    </div>
                  </div>

                  {/* Unified Chat + Payments Timeline */}
                  <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC] max-h-[420px]">
                    {loadingThread && threadItems.length === 0 ? (
                      <div className="py-12 text-center text-sm text-[#6B7280]">
                        Loading conversation...
                      </div>
                    ) : threadItems.length === 0 ? (
                      <div className="py-12 text-center space-y-2">
                        <p className="text-sm font-medium text-[#111827]">
                          Start a conversation with {activePeer.displayName}
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          Send a message, pay via UPI, or request money right here.
                        </p>
                      </div>
                    ) : (
                      threadItems.map((item) => {
                        const alignClass = item.fromMe ? 'justify-end' : 'justify-start'

                        if (item.itemType === 'TEXT') {
                          return (
                            <div key={item.id} className={`flex ${alignClass}`}>
                              <div
                                className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${item.fromMe
                                  ? 'bg-[#0071E3] text-white rounded-br-sm'
                                  : 'bg-white text-[#111827] border border-[#E5E7EB] rounded-bl-sm'
                                  }`}
                              >
                                <p className="leading-relaxed">{item.text}</p>
                                <p
                                  className={`text-[11px] mt-1 text-right ${item.fromMe ? 'text-white/70' : 'text-[#6B7280]'
                                    }`}
                                >
                                  {formatTime(item.createdAt)}
                                </p>
                              </div>
                            </div>
                          )
                        }

                        if (item.itemType === 'PAYMENT') {
                          return (
                            <div key={item.id} className={`flex ${alignClass}`}>
                              <div className="w-72 rounded-2xl bg-white border border-[#E5E7EB] p-4 shadow-sm space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563]">
                                    <Banknote size={15} className="text-[#059669]" />
                                    {item.fromMe
                                      ? `Payment to ${activePeer.displayName.split(' ')[0]}`
                                      : `Payment to you`}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                                    <CheckCircle2 size={13} />
                                    {item.status}
                                  </span>
                                </div>
                                <p className="text-2xl font-bold text-[#111827] tabular-nums">
                                  {item.formattedAmount}
                                </p>
                                {item.text && (
                                  <p className="text-xs text-[#4B5563] bg-[#F9FAFB] rounded-lg px-2.5 py-1.5">
                                    {item.text}
                                  </p>
                                )}
                                <div className="flex items-center justify-between text-[11px] text-[#6B7280] pt-1 border-t border-[#F3F4F6]">
                                  <span>{item.referenceId}</span>
                                  <span>{formatDateTime(item.createdAt)}</span>
                                </div>
                              </div>
                            </div>
                          )
                        }

                        // MONEY REQUEST CARD IN CHAT
                        const isIncomingPending = !item.fromMe && item.status === 'PENDING'
                        return (
                          <div key={item.id} className={`flex ${alignClass}`}>
                            <div className="w-72 max-w-full rounded-2xl bg-white border border-[#E5E7EB] p-4 shadow-sm space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563]">
                                  <HandCoins size={15} className="text-[#D97706]" />
                                  {item.fromMe ? 'You requested' : 'Requested from you'}
                                </span>
                                <span
                                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${item.status === 'APPROVED'
                                    ? 'bg-[#ECFDF5] text-[#059669]'
                                    : item.status === 'DECLINED'
                                      ? 'bg-[#FEF2F2] text-[#DC2626]'
                                      : 'bg-[#FFFBEB] text-[#B45309]'
                                    }`}
                                >
                                  {item.status}
                                </span>
                              </div>
                              <p className="text-2xl font-bold text-[#111827] tabular-nums">
                                {item.formattedAmount}
                              </p>
                              {item.text && (
                                <p className="text-xs text-[#4B5563] bg-[#F9FAFB] rounded-lg px-2.5 py-1.5">
                                  {item.text}
                                </p>
                              )}

                              {isIncomingPending && payingReqId === item.requestId && (
                                <div className="space-y-2 pt-1">
                                  <input
                                    type="password"
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    maxLength={6}
                                    className="input-field py-2 text-sm"
                                    placeholder="Enter 4-6 digit PIN"
                                    value={reqPin}
                                    onChange={(e) => setReqPin(e.target.value)}
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={processingReqId === item.requestId}
                                      onClick={() => handleApproveRequest(item.requestId)}
                                      className="btn-primary flex-1 py-1.5 text-xs"
                                    >
                                      Confirm Pay
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPayingReqId(null)
                                        setReqPin('')
                                      }}
                                      className="btn-secondary py-1.5 px-3 text-xs"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              )}

                              {isIncomingPending && payingReqId !== item.requestId && (
                                <div className="flex gap-2 pt-1">
                                  <button
                                    type="button"
                                    disabled={processingReqId === item.requestId}
                                    onClick={() => {
                                      setPayingReqId(item.requestId)
                                      setReqPin('')
                                    }}
                                    className="btn-primary flex-1 py-1.5 text-xs"
                                  >
                                    Pay {item.formattedAmount}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={processingReqId === item.requestId}
                                    onClick={() => handleDeclineRequest(item.requestId)}
                                    className="btn-danger-outline py-1.5 px-3 text-xs"
                                  >
                                    Decline
                                  </button>
                                </div>
                              )}

                              <div className="flex items-center justify-between text-[11px] text-[#6B7280] pt-1 border-t border-[#F3F4F6]">
                                <span>{item.referenceId}</span>
                                <span>{formatDateTime(item.createdAt)}</span>
                              </div>
                            </div>
                          </div>
                        )
                      })
                    )}
                    <div ref={threadEndRef} />
                  </div>

                  {/* Inline GPay Pay / Request Drawer */}
                  {composerMode && (
                    <form
                      onSubmit={handleInlineSubmit}
                      className="p-4 border-t border-[#E5E7EB] bg-[#F4F7FF] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold text-[#111827]">
                          {composerMode === 'pay'
                            ? `Pay ${activePeer.displayName}`
                            : `Request Money from ${activePeer.displayName}`}
                        </p>
                        <button
                          type="button"
                          onClick={() => setComposerMode(null)}
                          className="text-xs font-semibold text-[#6B7280] hover:text-[#111827]"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          className="input-field py-2 text-sm"
                          placeholder="Amount (₹)"
                          value={inlineAmount}
                          onChange={(e) => setInlineAmount(e.target.value)}
                          required
                        />
                        <input
                          type="text"
                          className="input-field py-2 text-sm"
                          placeholder="What is this for? (note)"
                          value={inlineNote}
                          onChange={(e) => setInlineNote(e.target.value)}
                        />
                        {composerMode === 'pay' ? (
                          <input
                            type="password"
                            maxLength={6}
                            className="input-field py-2 text-sm"
                            placeholder="4-6 digit PIN"
                            value={inlinePin}
                            onChange={(e) => setInlinePin(e.target.value)}
                            required
                          />
                        ) : (
                          <div className="text-xs text-[#4B5563] flex items-center px-2">
                            Collect request expires in 7 days
                          </div>
                        )}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={submittingInline}
                          className="btn-primary py-2 px-5 text-xs font-semibold"
                        >
                          {submittingInline ? (
                            <Spinner size={14} color="white" />
                          ) : composerMode === 'pay' ? (
                            `Send ₹${inlineAmount || '0'}`
                          ) : (
                            `Send Request`
                          )}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Chat Input Footer */}
                  <form
                    onSubmit={handleSendChat}
                    className="p-3.5 border-t border-[#E5E7EB] bg-white flex items-center gap-2.5"
                  >
                    <input
                      type="text"
                      className="input-field py-2.5 text-sm flex-1"
                      placeholder={`Message ${activePeer.displayName}...`}
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={sendingText || !chatText.trim()}
                      className="btn-primary py-2.5 px-4 text-sm"
                    >
                      {sendingText ? <Spinner size={15} color="white" /> : <Send size={15} />}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: UPI PAYMENT HISTORY ─────────────────────────────────────── */}
      {subTab === 'history' && (
        <div className="panel overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-[#111827]">UPI Payment History</h3>
              <p className="text-sm text-[#6B7280]">
                All sent and received payments linked to your OrbitPay UPI & bank account.
              </p>
            </div>
          </div>

          {transfers.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <History size={28} className="text-[#9CA3AF] mx-auto" />
              <p className="text-base font-medium text-[#111827]">No UPI payments yet</p>
              <p className="text-sm text-[#6B7280]">
                Pay a contact via People & Chats or Scan QR to see history here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {transfers.map((tx) => {
                const isSent = tx.senderAccountId === wallet?.id
                const counterpartyName = isSent ? tx.receiverName : tx.senderName
                const counterpartyId = isSent ? tx.receiverPaymentId : tx.senderPaymentId
                return (
                  <div
                    key={tx.id}
                    className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#F9FAFB]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isSent
                          ? 'bg-[#FEF2F2] text-[#DC2626]'
                          : 'bg-[#ECFDF5] text-[#059669]'
                          }`}
                      >
                        {isSent ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[#111827] truncate">
                          {isSent ? `Paid to ${counterpartyName}` : `Received from ${counterpartyName}`}
                        </p>
                        <p className="text-xs text-[#6B7280] truncate">
                          {counterpartyId} • {tx.note || 'UPI Payment'} •{' '}
                          {formatDateTime(tx.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span
                        className={`text-base font-bold tabular-nums ${isSent ? 'text-[#111827]' : 'text-[#059669]'
                          }`}
                      >
                        {isSent ? '-' : '+'}
                        {tx.formattedAmount}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const found = contacts.find((c) => c.paymentId === counterpartyId)
                          if (found) setActivePeer(found)
                          setSubTab('chats')
                        }}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        Open Chat
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── TAB 3: MY QR & BANK LINK (APPLE.COM STYLE) ─────────────────────── */}
      {subTab === 'qr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-[24px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] flex flex-col items-center text-center space-y-4">
            <p className="text-xs font-semibold text-[#6E6E73]">
              Scan to Pay Me
            </p>
            <div className="p-3 rounded-2xl bg-[#F5F5F7]">
              <QrCodeSvg value={upiProfile.qrPayload} size={210} />
            </div>
            <div>
              <p className="text-lg font-bold text-[#1D1D1F]">{profile?.displayName}</p>
              <p className="text-sm font-mono font-semibold text-[#0071E3] mt-0.5">
                {upiProfile.upiId}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyUpiId}
                className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors"
              >
                <span className="w-6 h-6 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                  <Copy size={11} strokeWidth={2.2} />
                </span>
                <span>Copy UPI ID</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(upiProfile.qrPayload)
                  toast.success('UPI QR payload copied')
                }}
                className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-1.5 inline-flex items-center gap-2 transition-colors"
              >
                <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  <Copy size={11} strokeWidth={2.2} />
                </span>
                <span>Copy QR String</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-[24px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-5">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-4">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                  Linked Bank &amp; Mobile Details
                </h3>
                <p className="text-sm text-[#6E6E73] mt-0.5">
                  Your UPI ID settles directly to your verified bank wallet account.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] px-3 py-1 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Verified Link
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#F5F5F7]">
                <p className="text-xs font-semibold text-[#6E6E73]">
                  Linked Bank
                </p>
                <p className="text-base font-bold text-[#1D1D1F] mt-1">{upiProfile.bankName}</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F5F5F7]">
                <p className="text-xs font-semibold text-[#6E6E73]">
                  Account Number
                </p>
                <p className="text-base font-mono font-bold text-[#0071E3] mt-1">
                  {upiProfile.accountNumber}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F5F5F7]">
                <p className="text-xs font-semibold text-[#6E6E73]">
                  Linked Phone Number
                </p>
                <p className="text-base font-mono font-semibold text-[#1D1D1F] mt-1">
                  {upiProfile.phoneNumber}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F5F5F7]">
                <p className="text-xs font-semibold text-[#6E6E73]">
                  UPI Handle
                </p>
                <p className="text-base font-mono font-semibold text-[#1D1D1F] mt-1">
                  {upiProfile.upiId}
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowSetup(true)}
                className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold pl-2 pr-4 py-2 inline-flex items-center gap-2 transition-colors"
              >
                <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  <RefreshCw size={11} strokeWidth={2.2} />
                </span>
                <span>Change Linked Bank or Phone</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: MY QR CODE (APPLE.COM STYLE) ──────────────────────────────── */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-sm w-full overflow-hidden border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.18)]">
            <div className="px-6 py-5 border-b border-black/[0.06] flex items-center justify-between">
              <h3 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                Your OrbitPay QR Code
              </h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <span className="w-5 h-5 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  <X size={11} strokeWidth={2.2} />
                </span>
              </button>
            </div>
            <div className="p-6 text-center space-y-4">
              <div className="flex justify-center p-3 rounded-2xl bg-[#F5F5F7]">
                <QrCodeSvg value={upiProfile.qrPayload} size={210} />
              </div>
              <div>
                <p className="text-base font-bold text-[#1D1D1F]">{profile?.displayName}</p>
                <p className="text-sm font-mono font-semibold text-[#0071E3] mt-0.5">
                  {upiProfile.upiId}
                </p>
                <p className="text-xs text-[#6E6E73] mt-1">
                  {upiProfile.bankName} • {upiProfile.accountNumber}
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="flex-1 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold py-2.5 px-4 transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleCopyUpiId}
                  className="flex-1 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold py-2.5 px-4 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span className="w-5 h-5 rounded-full border-[1.5px] border-white/85 flex items-center justify-center">
                    <Copy size={10} strokeWidth={2.2} />
                  </span>
                  <span>Copy UPI ID</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: QUICK PAY / REQUEST / SCAN QR (APPLE.COM STYLE) ────────────── */}
      {quickModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-md w-full overflow-hidden border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.18)]">
            <div className="px-6 py-5 border-b border-black/[0.06] flex items-center justify-between">
              <h3 className="text-lg font-bold tracking-tight text-[#1D1D1F]">
                {quickModal === 'scan'
                  ? 'Scan or Decode UPI QR'
                  : quickModal === 'request'
                    ? 'Request Money via UPI'
                    : 'Pay via UPI ID or Phone'}
              </h3>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <span className="w-5 h-5 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  <X size={11} strokeWidth={2.2} />
                </span>
              </button>
            </div>

            {quickModal === 'scan' ? (
              <div className="p-6 space-y-4">
                <label className="flex flex-col items-center justify-center gap-2.5 p-6 rounded-2xl border border-dashed border-black/[0.15] hover:border-[#0071E3] bg-[#F5F5F7] cursor-pointer transition-colors">
                  <span className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center">
                    <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                      <Upload size={13} strokeWidth={2.2} />
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-[#1D1D1F]">
                    Upload QR Code Screenshot
                  </span>
                  <span className="text-xs text-[#6E6E73]">
                    Auto-extracts upi://pay QR details when supported
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleQrImageScan} />
                </label>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[#6E6E73] block">
                    Or Paste QR String / UPI ID
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      className="input-field flex-1 text-sm bg-[#F5F5F7] border-transparent focus:bg-white rounded-xl"
                      placeholder="upi://pay?pa=... or name@okbank"
                      value={qrInputText}
                      onChange={(e) => setQrInputText(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={resolvingPeer || !qrInputText.trim()}
                      onClick={() => handleResolveRecipient(qrInputText)}
                      className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 transition-colors"
                    >
                      Verify QR
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleQuickSubmit} className="p-6 space-y-4">
                <div className="relative">
                  <label className="text-xs font-semibold text-[#6E6E73] block mb-1.5">
                    Recipient UPI ID, Phone, or Email
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      className="input-field flex-1 text-sm bg-[#F5F5F7] border-transparent focus:bg-white rounded-xl"
                      placeholder="Type name, UPI ID, phone, or email..."
                      value={quickRecipient}
                      onChange={(e) => {
                        setQuickRecipient(e.target.value)
                        setResolvedPeer(null)
                      }}
                    />
                    <button
                      type="button"
                      disabled={resolvingPeer || !quickRecipient.trim()}
                      onClick={() => handleResolveRecipient()}
                      className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] disabled:opacity-50 text-[#1D1D1F] text-xs font-semibold px-4 py-2 transition-colors"
                    >
                      {resolvingPeer ? '...' : 'Verify'}
                    </button>
                  </div>

                  {/* Live UPI Account Suggestions while typing */}
                  {!resolvedPeer && quickRecipient.trim().length > 0 && (() => {
                    const q = quickRecipient.trim().toLowerCase()
                    const suggestions = contacts
                      .filter((c) =>
                        [c.displayName, c.upiId, c.phoneNumber, c.email, c.paymentId]
                          .filter(Boolean)
                          .some((field) => String(field).toLowerCase().includes(q))
                      )
                      .slice(0, 6)
                    if (suggestions.length === 0) return null
                    return (
                      <div className="mt-2 rounded-2xl bg-white border border-black/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.12)] divide-y divide-black/[0.06] max-h-56 overflow-y-auto no-scrollbar">
                        {suggestions.map((c) => {
                          const initials = (c.displayName || 'U')
                            .split(/\s+/)
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()
                          return (
                            <button
                              key={c.userId}
                              type="button"
                              onClick={() => {
                                setQuickRecipient(c.upiId || c.phoneNumber || c.email || c.paymentId)
                                setResolvedPeer({
                                  userId: c.userId,
                                  displayName: c.displayName,
                                  email: c.email,
                                  paymentId: c.paymentId,
                                  upiId: c.upiId,
                                  bankName: c.bankName,
                                  avatarUrl: c.avatarUrl,
                                })
                              }}
                              className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[#F5F5F7] transition-colors"
                            >
                              {c.avatarUrl ? (
                                <img
                                  src={c.avatarUrl}
                                  alt={c.displayName}
                                  className="w-9 h-9 rounded-full object-cover border border-black/[0.08] flex-shrink-0"
                                />
                              ) : (
                                <span className="w-9 h-9 rounded-full bg-[#0071E3]/10 text-[#0071E3] text-xs font-bold flex items-center justify-center flex-shrink-0">
                                  {initials}
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-[#1D1D1F] truncate">
                                  {c.displayName}
                                </p>
                                <p className="text-[11px] text-[#6E6E73] truncate">
                                  {c.upiId || c.paymentId}
                                  {c.phoneNumber ? ` • ${c.phoneNumber}` : ''}
                                </p>
                              </div>
                              {c.bankName && (
                                <span className="text-[10px] font-medium text-[#6E6E73] bg-[#F5F5F7] px-2 py-0.5 rounded-full flex-shrink-0">
                                  {c.bankName}
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )
                  })()}

                  {/* Verified Recipient Card with Profile Picture + UPI Account Name */}
                  {resolvedPeer && (
                    <div className="mt-2.5 p-3.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] flex items-center gap-3">
                      {resolvedPeer.avatarUrl ? (
                        <img
                          src={resolvedPeer.avatarUrl}
                          alt={resolvedPeer.displayName}
                          className="w-10 h-10 rounded-full object-cover border border-black/[0.08] flex-shrink-0 shadow-sm"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-[#0071E3] text-white text-xs font-bold flex items-center justify-center flex-shrink-0 shadow-sm">
                          {(resolvedPeer.displayName || 'U')
                            .split(/\s+/)
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-[#1D1D1F] truncate">
                          {resolvedPeer.displayName}
                        </p>
                        <p className="text-xs text-[#6E6E73] truncate">
                          {resolvedPeer.upiId || resolvedPeer.paymentId}
                          {resolvedPeer.bankName ? ` • ${resolvedPeer.bankName}` : ''}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white border border-black/[0.06] shadow-xs text-[#0071E3] text-[11px] font-semibold px-2.5 py-1 flex-shrink-0">
                        <CheckCircle2 size={12} strokeWidth={2.4} />
                        <span>Verified</span>
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#6E6E73] block mb-1.5">
                    Amount (INR ₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    className="input-field bg-[#F5F5F7] border-transparent focus:bg-white rounded-xl"
                    placeholder="500.00"
                    value={quickAmount}
                    onChange={(e) => setQuickAmount(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#6E6E73] block mb-1.5">
                    Note
                  </label>
                  <input
                    type="text"
                    className="input-field bg-[#F5F5F7] border-transparent focus:bg-white rounded-xl"
                    placeholder="What is this payment for?"
                    value={quickNote}
                    onChange={(e) => setQuickNote(e.target.value)}
                  />
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setQuickModal(null)}
                    className="flex-1 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold py-2.5 px-4 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingQuick}
                    className="flex-1 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold py-2.5 px-4 inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {submittingQuick ? (
                      <Spinner size={15} color="white" />
                    ) : quickModal === 'pay' ? (
                      'Pay Now'
                    ) : (
                      'Send Request'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* ─── ENTER UPI PIN MODAL (TRIGGERED ON PAY NOW) ─────────────────────── */}
      {showQuickPinModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowQuickPinModal(false)}
        >
          <div
            className="bg-white rounded-[28px] max-w-sm w-full overflow-hidden border border-black/[0.06] shadow-[0_24px_64px_rgba(0,0,0,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-black/[0.06] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold tracking-tight text-[#1D1D1F]">
                  Enter UPI Payments PIN
                </h3>
                <p className="text-xs text-[#6E6E73] mt-0.5">
                  Authorize ₹{Number(quickAmount || 0).toLocaleString('en-IN')} to{' '}
                  {resolvedPeer?.displayName || quickRecipient}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowQuickPinModal(false)
                  setQuickPin('')
                }}
                className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleConfirmQuickPayWithPin} className="p-6 space-y-4">
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                autoFocus
                className="w-full rounded-2xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-3 text-center text-lg font-semibold tracking-[0.35em] text-[#1D1D1F]"
                placeholder="••••••"
                value={quickPin}
                onChange={(e) => setQuickPin(e.target.value.replace(/[^0-9]/g, ''))}
                required
              />
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickPinModal(false)
                    setQuickPin('')
                  }}
                  className="flex-1 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold py-2.5 px-4 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingQuick}
                  className="flex-1 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold py-2.5 px-4 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {submittingQuick ? <Spinner size={15} color="white" /> : 'Confirm & Pay'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
