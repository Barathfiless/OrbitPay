import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  MessageSquare,
  Send,
  Smartphone,
  ShieldCheck,
  Wallet,
  FileText,
  KeyRound,
  ArrowRight,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Radio,
  Sparkles,
  BookOpen,
  RotateCcw,
  Lock,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../store/authStore.jsx'
import {
  getOrbitContext,
  startOrbitSession,
  getOrbitSession,
  sendOrbitSmsMessage,
} from '../api/orbitPayments'
import { subscribeOrbitSessionRealtime } from '../utils/realtime'

const GATEWAY_NUMBER = '+919800098000'
const GATEWAY_DISPLAY = '+91 98000 98000'
const SESSION_STORAGE_KEY = 'orbit_payments_sms_session_key'

const TUTORIALS = [
  {
    id: 'kickoff',
    step: 'TUTORIAL 01 · CLICK ME',
    title: 'Tap Click me. Start with "Banking".',
    subtitle: 'Redirects to your default phone messaging app with "Banking" ready to send.',
    icon: MessageSquare,
    preview: [
      { who: 'USER', text: 'Banking' },
      {
        who: 'SYSTEM',
        text: 'USERNAME: Account Holder\nPHONE NO.: Registered Mobile\n1. Balance\n2. Send Money\n3. Mini-Statements\n4. PIN Change',
      },
    ],
    command: 'Banking',
  },
  {
    id: 'balance',
    step: 'OPTION 1 · BALANCE',
    title: 'Check your balance anytime with your PIN.',
    subtitle: 'Select 1. Balance and enter your 4–6 digit PIN for instant account balance access.',
    icon: Wallet,
    preview: [
      { who: 'USER', text: '1' },
      { who: 'SYSTEM', text: 'Enter your 4–6 digit PIN Number for access:' },
      { who: 'USER', text: '••••' },
      { who: 'SYSTEM', text: 'Available Balance: ₹X,XXX.XX (ACTIVE)' },
    ],
    command: '1',
  },
  {
    id: 'statements',
    step: 'OPTION 3 · MINI-STATEMENTS',
    title: 'Instant Mini-Statements of your latest entries.',
    subtitle: 'Select 3. Mini-Statements and verify your PIN to view recent debits and credits.',
    icon: FileText,
    preview: [
      { who: 'USER', text: '3' },
      { who: 'SYSTEM', text: 'Enter your 4–6 digit PIN Number for access:' },
      { who: 'USER', text: '••••' },
      { who: 'SYSTEM', text: '1) -₹250.00 | Orbit Payments SMS\n2) +₹1,000.00 | Bank Credit' },
    ],
    command: '3',
  },
  {
    id: 'send',
    step: 'OPTION 2 · SEND MONEY',
    title: 'Validate Acc.no & Mobile before you pay.',
    subtitle: 'Checks both Acc.no and Mobile Number. If mismatched, replies "Both details are not match".',
    icon: Send,
    preview: [
      { who: 'USER', text: '2' },
      { who: 'SYSTEM', text: 'Enter Recipient Acc.no & Mobile Number' },
      { who: 'USER', text: 'Recipient Acc.no -> Recipient Mobile' },
      { who: 'SYSTEM', text: 'Details validated! Enter Amount & PIN -> Transaction done!' },
    ],
    command: '2',
  },
  {
    id: 'send-confirm',
    step: 'OFFLINE TRANSFER · REAL-TIME',
    title: 'Enter money, PIN, and it’s done.',
    subtitle: 'Every SMS transfer posts atomically to the double-entry ledger in real time.',
    icon: CheckCircle2,
    preview: [
      { who: 'USER', text: '250' },
      { who: 'SYSTEM', text: 'Sending ₹250.00 to Recipient. Enter PIN:' },
      { who: 'USER', text: '••••' },
      { who: 'SYSTEM', text: 'Transaction done! Remaining Balance updated.' },
    ],
    command: '2',
  },
  {
    id: 'pin-change',
    step: 'OPTION 4 · PIN CHANGE',
    title: 'Rotate your 4–6 digit PIN over SMS.',
    subtitle: 'Verify your current PIN and choose a new 4–6 digit Transaction PIN anytime.',
    icon: KeyRound,
    preview: [
      { who: 'USER', text: '4' },
      { who: 'SYSTEM', text: 'Enter current PIN -> Enter new 4–6 digit PIN' },
      { who: 'USER', text: '••••' },
      { who: 'SYSTEM', text: 'PIN Change successful! New PIN is active.' },
    ],
    command: '4',
  },
  {
    id: 'cancel',
    step: 'ALWAYS IN CONTROL',
    title: 'Every menu includes a Cancel button.',
    subtitle: 'Cancel safely at any step to reset your session without touching your balance.',
    icon: XCircle,
    preview: [
      { who: 'USER', text: 'Cancel' },
      { who: 'SYSTEM', text: 'Transaction / menu cancelled. Send "Banking" anytime to start again.' },
    ],
    command: 'Cancel',
  },
]

function portalPath(role) {
  if (role === 'ADMIN') return '/admin'
  if (role === 'BANK_MANAGEMENT') return '/bank'
  return '/customer'
}

function buildSmsUri(text = 'Banking') {
  const encoded = encodeURIComponent(text)
  return `sms:${GATEWAY_NUMBER}?body=${encoded}`
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

export default function OrbitPaymentsPage() {
  const { token, user } = useAuth()
  const [searchParams] = useSearchParams()

  const [phoneNumber, setPhoneNumber] = useState('')
  const [userContext, setUserContext] = useState(null)
  const [session, setSession] = useState(null)
  const [sessionKey, setSessionKey] = useState(() => localStorage.getItem(SESSION_STORAGE_KEY) || '')
  const [inputText, setInputText] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingSession, setLoadingSession] = useState(true)
  const [sseConnected, setSseConnected] = useState(false)
  const [redirectTriggered, setRedirectTriggered] = useState(false)
  const [modalTutorialId, setModalTutorialId] = useState(null)

  const chatEndRef = useRef(null)
  const messengerRef = useRef(null)
  const inputRef = useRef(null)
  const slidesRailRef = useRef(null)
  const autoKickedRef = useRef(false)

  const scrollSlides = (dir) => {
    if (!slidesRailRef.current) return
    slidesRailRef.current.scrollBy({ left: dir * 380, behavior: 'smooth' })
  }

  const modalTutorial = TUTORIALS.find((t) => t.id === modalTutorialId) || null

  // Load authenticated user's phone & bank accounts if logged in
  useEffect(() => {
    let mounted = true
    const loadContext = async () => {
      if (!token) {
        setUserContext(null)
        return
      }
      try {
        const ctx = await getOrbitContext()
        if (mounted && ctx?.authenticated) {
          setUserContext(ctx)
          if (ctx.phoneNumber) {
            setPhoneNumber(ctx.phoneNumber)
          }
        }
      } catch {
        // ignore optional context error
      }
    }
    loadContext()
    return () => {
      mounted = false
    }
  }, [token])

  // Initialize or resume SMS session
  useEffect(() => {
    let mounted = true
    const init = async () => {
      setLoadingSession(true)
      try {
        const data = await startOrbitSession({
          sessionKey: sessionKey || undefined,
          phoneNumber,
          autoKickoff: false,
        })
        if (!mounted) return
        setSession(data)
        setSessionKey(data.sessionKey)
        localStorage.setItem(SESSION_STORAGE_KEY, data.sessionKey)
      } catch {
        // If stored session was invalid, create a fresh one
        try {
          const fresh = await startOrbitSession({ phoneNumber, autoKickoff: false })
          if (!mounted) return
          setSession(fresh)
          setSessionKey(fresh.sessionKey)
          localStorage.setItem(SESSION_STORAGE_KEY, fresh.sessionKey)
        } catch (err) {
          if (mounted) {
            toast.error(err.response?.data?.message || 'Unable to start Orbit Payments session', {
              id: 'orbit-init-err',
            })
          }
        }
      } finally {
        if (mounted) setLoadingSession(false)
      }
    }
    init()
    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Subscribe to real-time SSE stream for this Orbit SMS session
  useEffect(() => {
    if (!sessionKey) return
    const unsubscribe = subscribeOrbitSessionRealtime(sessionKey, {
      onStatusChange: (connected) => setSseConnected(connected),
      onMessage: (incomingMsg) => {
        setSession((prev) => {
          if (!prev) return prev
          const exists = prev.messages?.some((m) => m.id === incomingMsg.id)
          if (exists) return prev
          const updatedMessages = [...(prev.messages || []), incomingMsg]
          const nextOptions =
            incomingMsg.sender === 'SYSTEM' && incomingMsg.options?.length
              ? incomingMsg.options
              : prev.activeOptions
          return {
            ...prev,
            state: incomingMsg.menuState || prev.state,
            activeOptions: nextOptions,
            messages: updatedMessages,
          }
        })
        // Also sync authoritative session metadata (accountHolderName, pinInputExpected, state)
        getOrbitSession(sessionKey)
          .then((fresh) => setSession(fresh))
          .catch(() => {})
      },
    })
    return unsubscribe
  }, [sessionKey])

  // Auto-scroll to latest message
  useEffect(() => {
    if (chatEndRef.current && session?.messages?.length) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [session?.messages?.length])

  const sendCommand = useCallback(
    async (text, overridePhone) => {
      const trimmed = String(text || '').trim()
      if (!trimmed || sending) return

      const activePhone = (overridePhone ?? phoneNumber).replace(/[^0-9]/g, '')
      setSending(true)
      try {
        let activeKey = sessionKey
        if (!activeKey) {
          const started = await startOrbitSession({ phoneNumber: activePhone, autoKickoff: false })
          activeKey = started.sessionKey
          setSessionKey(activeKey)
          localStorage.setItem(SESSION_STORAGE_KEY, activeKey)
        }
        const updated = await sendOrbitSmsMessage(activeKey, trimmed, activePhone)
        setSession(updated)
        setInputText('')
        setTimeout(() => inputRef.current?.focus(), 60)
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to send SMS message')
      } finally {
        setSending(false)
      }
    },
    [phoneNumber, sending, sessionKey]
  )

  const triggerPhoneMessagingRedirect = () => {
    const smsHref = buildSmsUri('Banking')
    const anchor = document.createElement('a')
    anchor.href = smsHref
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    setRedirectTriggered(true)
  }

  const handleClickMe = async () => {
    triggerPhoneMessagingRedirect()
    messengerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    toast.success('Redirecting to default Messaging App & kicking off "Banking"...')
    await sendCommand('Banking')
  }

  // Handle ?action=click-me deep link from Landing Page
  useEffect(() => {
    if (searchParams.get('action') === 'click-me' && !loadingSession && sessionKey && !autoKickedRef.current) {
      autoKickedRef.current = true
      messengerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      sendCommand('Banking')
    }
  }, [searchParams, loadingSession, sessionKey, sendCommand])

  const handleResetSession = async () => {
    setLoadingSession(true)
    try {
      const fresh = await startOrbitSession({ phoneNumber, autoKickoff: false })
      setSession(fresh)
      setSessionKey(fresh.sessionKey)
      localStorage.setItem(SESSION_STORAGE_KEY, fresh.sessionKey)
      toast.success('Started a fresh Orbit Payments SMS session')
    } catch {
      toast.error('Failed to reset session')
    } finally {
      setLoadingSession(false)
    }
  }

  const handleTryTutorial = async (tutorial) => {
    setModalTutorialId(null)
    messengerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (tutorial.command === 'Banking' || tutorial.command === 'Cancel') {
      await sendCommand(tutorial.command)
    } else {
      if (!session || session.state === 'IDLE') {
        await sendCommand('Banking')
      }
      await sendCommand(tutorial.command)
    }
  }

  const handleSubmitForm = async (e) => {
    e.preventDefault()
    if (!inputText.trim()) return
    await sendCommand(inputText)
  }

  const activeOptions =
    session?.activeOptions && session.activeOptions.length > 0
      ? session.activeOptions
      : [
          { label: 'Banking', value: 'Banking', variant: 'primary' },
          { label: 'Cancel', value: 'Cancel', variant: 'danger' },
        ]

  // Guarantee Cancel button is ALWAYS present in every menu
  const menuOptionsWithCancel = activeOptions.some(
    (o) => o.value?.toLowerCase() === 'cancel' || o.label?.toLowerCase() === 'cancel'
  )
    ? activeOptions
    : [...activeOptions, { label: 'Cancel', value: 'Cancel', variant: 'danger' }]

  const isPinInput = Boolean(session?.pinInputExpected)

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] antialiased">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 h-12 bg-black/85 text-white backdrop-blur-xl border-b border-white/10">
        <div className="mx-auto flex h-full max-w-[1140px] items-center justify-between px-5">
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-2 text-white hover:opacity-90">
              <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
                <circle cx="8" cy="9" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.35" />
                <circle cx="8" cy="9" r="1.7" fill="currentColor" />
              </svg>
              <span className="text-[14px] font-semibold tracking-tight">OrbitPay</span>
            </Link>
            <span className="text-white/30">/</span>
            <span className="text-[13px] font-medium text-white/90">Orbit Payments</span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                sseConnected ? 'bg-[#34c759]/20 text-[#34c759]' : 'bg-white/10 text-white/70'
              }`}
            >
              <Radio size={11} className={sseConnected ? 'animate-pulse' : ''} />
              {sseConnected ? 'Real-Time Live' : 'Connecting...'}
            </span>
            <Link
              to={token ? portalPath(user?.role) : '/login'}
              className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] px-3.5 py-1 text-[12px] font-medium text-white transition-colors"
            >
              {token ? 'Open Portal' : 'Sign in'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section with Click me Option */}
      <section className="bg-black text-white pt-14 pb-16 px-5">
        <div className="mx-auto max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1 text-[12px] font-medium text-white/90">
              <MessageSquare size={13} className="text-[#2997ff]" />
              <span>Offline Payments Through Messages</span>
            </div>

            <h1 className="text-[38px] sm:text-[52px] font-semibold tracking-[-0.03em] leading-[1.06]">
              Orbit Payments.
              <span className="block text-white/65">Bank by message, anywhere.</span>
            </h1>

            <p className="text-[17px] text-white/75 max-w-[560px] leading-relaxed">
              No internet required. Tap <strong className="text-white">Click me</strong> to open your
              phone&apos;s default messaging app, send <code className="text-[#2997ff]">Banking</code> to{' '}
              <span className="font-mono text-white">{GATEWAY_DISPLAY}</span>, and check your balance,
              send money, view mini-statements, or change your PIN in real time.
            </p>

            {/* Registered Phone Picker + Click me CTA */}
            <div className="rounded-2xl bg-white/[0.07] border border-white/15 p-4 space-y-3 max-w-[560px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="orbit-phone" className="text-[12px] font-medium text-white/75">
                  Your Registered Mobile Number (for SMS identification)
                </label>
                {userContext?.authenticated && (
                  <span className="text-[11px] text-[#34c759] font-medium">
                    Signed in as {userContext.displayName}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="orbit-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="Enter 10-digit mobile number"
                  className="flex-1 rounded-xl bg-black/50 border border-white/20 px-3.5 py-2.5 text-[14px] text-white placeholder-white/40 focus:outline-none focus:border-[#2997ff]"
                />
                <button
                  type="button"
                  onClick={handleClickMe}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] px-6 py-2.5 text-[14px] font-semibold text-white shadow-[0_8px_24px_rgba(0,113,227,0.4)] transition-all active:scale-[0.98]"
                >
                  <Smartphone size={16} />
                  <span>Click me</span>
                  <ArrowRight size={15} />
                </button>
              </div>

              {redirectTriggered && (
                <div className="rounded-xl bg-[#0071e3]/15 border border-[#2997ff]/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-white/90">
                    Triggered default phone messaging app with <strong className="text-white">&quot;Banking&quot;</strong>.
                  </span>
                  <a
                    href={buildSmsUri('Banking')}
                    className="inline-flex items-center gap-1 text-[#2997ff] font-semibold hover:underline"
                  >
                    <span>Open Messaging App again</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Right Quick SMS Flow Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-[30px] bg-[#1c1c1e] border border-white/10 p-5 shadow-[0_30px_70px_rgba(0,0,0,0.45)] space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[#0071e3] flex items-center justify-center text-white font-semibold text-sm">
                    OP
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-white">Orbit Payments SMS</p>
                    <p className="text-[11px] text-white/55 font-mono">{GATEWAY_DISPLAY}</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#34c759]/20 text-[#34c759] px-2.5 py-0.5 text-[11px] font-semibold">
                  Offline Ready
                </span>
              </div>

              <div className="space-y-2.5 text-[13px]">
                <div className="ml-auto max-w-[72%] rounded-2xl rounded-br-sm bg-[#0071e3] px-3.5 py-2 text-white">
                  Banking
                </div>
                <div className="mr-auto max-w-[88%] rounded-2xl rounded-bl-sm bg-[#2c2c2e] px-3.5 py-2.5 text-white/95 space-y-1">
                  <p className="font-semibold text-[#2997ff]">Orbit Payments Banking</p>
                  <p className="text-[12px] text-white/80">USERNAME: Account Holder</p>
                  <p className="text-[12px] text-white/80">PHONE NO.: Registered Mobile</p>
                  <div className="pt-1 text-[12px] text-white/90 space-y-0.5">
                    <p>1. Balance</p>
                    <p>2. Send Money</p>
                    <p>3. Mini-Statements</p>
                    <p>4. PIN Change</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {['1. Balance', '2. Send Money', '3. Mini-Statements', '4. PIN Change'].map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-white/10 border border-white/10 px-2.5 py-1 text-[11px] text-white/85"
                    >
                      {item}
                    </span>
                  ))}
                  <span className="rounded-full bg-[#ff3b30]/20 border border-[#ff3b30]/40 px-2.5 py-1 text-[11px] text-[#ff6961] font-semibold">
                    Cancel
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Apple-Style Bento Tutorials Carousel */}
      <section id="tutorials" className="py-14 space-y-6 overflow-hidden">
        <div className="mx-auto max-w-[1140px] px-5 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[24px] sm:text-[30px] font-semibold tracking-tight leading-snug">
            <span className="text-[#7c1d4c]">Orbit Payments.</span>{' '}
            <span className="text-[#6e6e73]">Offline messaging, step by step.</span>
          </h2>

          <div className="flex items-center gap-2.5">
            <a
              href="#live-messenger"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white border border-black/[0.08] text-[#1d1d1f] px-3.5 py-1.5 text-[12px] font-semibold hover:bg-[#e8e8ed] transition-colors mr-1"
            >
              <Sparkles size={13} />
              <span>Live Messenger</span>
            </a>
            <button
              type="button"
              onClick={() => scrollSlides(-1)}
              aria-label="Previous slide"
              className="w-9 h-9 rounded-full bg-[#e5e5ea] hover:bg-[#d1d1d6] text-[#6e6e73] hover:text-[#1d1d1f] flex items-center justify-center transition-colors"
            >
              <ChevronLeft size={18} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => scrollSlides(1)}
              aria-label="Next slide"
              className="w-9 h-9 rounded-full bg-[#e5e5ea] hover:bg-[#d1d1d6] text-[#6e6e73] hover:text-[#1d1d1f] flex items-center justify-center transition-colors"
            >
              <ChevronRight size={18} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Horizontal Bento Slides Track */}
        <div
          ref={slidesRailRef}
          className="flex gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory px-5 sm:px-[max(20px,calc((100vw-1140px)/2+20px))] pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {/* Slide 1: Tall Sky Blue Card - Click me & Kickoff */}
          <div
            onClick={() => setModalTutorialId('kickoff')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setModalTutorialId('kickoff')}
            className="snap-start shrink-0 w-[300px] sm:w-[340px] h-[440px] rounded-[24px] bg-[#83ccf8] text-[#1d1d1f] p-7 pb-0 relative overflow-hidden flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.06)] cursor-pointer transition-transform duration-300 hover:-translate-y-1"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#1d1d1f]/70">
                STEP 01 · CLICK ME
              </p>
              <h3 className="mt-2 text-[24px] font-semibold tracking-tight leading-[1.15]">
                Tap Click me. Start with &quot;Banking&quot;.
              </h3>
              <p className="mt-2 text-[14px] text-[#1d1d1f]/80 leading-snug">
                Opens your default messaging app and shows USERNAME, PHONE NO. &amp; menu 1–4.
              </p>
            </div>

            {/* Bottom Phone SMS Cutout */}
            <div className="mx-auto w-[230px] rounded-t-[30px] bg-[#1d1d1f] p-[7px] pb-0 shadow-xl translate-y-1">
              <div className="rounded-t-[24px] bg-white px-4 pt-4 pb-5 space-y-2 text-[11px]">
                <div className="mx-auto h-3 w-14 rounded-full bg-[#1d1d1f] mb-2" />
                <div className="ml-auto w-fit rounded-xl bg-[#0071e3] text-white px-2.5 py-1 font-medium">
                  Banking
                </div>
                <div className="rounded-xl bg-[#f5f5f7] p-2.5 text-[#1d1d1f] leading-snug">
                  <p className="font-semibold text-[#0071e3]">Account Holder</p>
                  <p className="text-[#6e6e73]">Registered Mobile</p>
                  <p className="mt-1">1. Balance · 2. Send Money</p>
                </div>
              </div>
            </div>

            <span
              aria-hidden="true"
              className="absolute bottom-5 right-5 w-9 h-9 rounded-full bg-[#1d1d1f]/85 text-white flex items-center justify-center shadow-md"
            >
              <Plus size={18} strokeWidth={2.4} />
            </span>
          </div>

          {/* Slide 2: Stacked Pair (Deep Plum + Soft Lavender) */}
          <div className="snap-start shrink-0 w-[265px] sm:w-[285px] h-[440px] flex flex-col gap-4">
            <div
              onClick={() => setModalTutorialId('balance')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setModalTutorialId('balance')}
              className="flex-1 rounded-[24px] bg-[#45004b] text-white p-6 relative flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.08)] cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="space-y-3">
                <Wallet size={24} className="text-white/90" strokeWidth={1.8} />
                <p className="text-[19px] font-semibold tracking-tight leading-[1.24]">
                  Check your Balance with Option 1 &amp; your secret PIN.
                </p>
              </div>
              <span
                aria-hidden="true"
                className="self-end w-9 h-9 rounded-full bg-white text-[#45004b] flex items-center justify-center shadow-sm"
              >
                <Plus size={18} strokeWidth={2.4} />
              </span>
            </div>

            <div
              onClick={() => setModalTutorialId('statements')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setModalTutorialId('statements')}
              className="flex-1 rounded-[24px] bg-[#dacbf6] text-[#1d1d1f] p-6 relative flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.05)] cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="space-y-3">
                <FileText size={24} className="text-[#45004b]" strokeWidth={1.8} />
                <p className="text-[19px] font-semibold tracking-tight leading-[1.24]">
                  Get instant Mini-Statements (Option 3) after PIN access.
                </p>
              </div>
              <span
                aria-hidden="true"
                className="self-end w-9 h-9 rounded-full bg-white text-[#1d1d1f] flex items-center justify-center shadow-sm"
              >
                <Plus size={18} strokeWidth={2.4} />
              </span>
            </div>
          </div>

          {/* Slide 3: Tall Blush Pink Card - Send Money Validation */}
          <div
            onClick={() => setModalTutorialId('send')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setModalTutorialId('send')}
            className="snap-start shrink-0 w-[300px] sm:w-[340px] h-[440px] rounded-[24px] bg-[#ffb5cf] text-[#1d1d1f] p-7 pb-0 relative overflow-hidden flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.06)] cursor-pointer transition-transform duration-300 hover:-translate-y-1"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#1d1d1f]/65">
                STEP 02 · SEND MONEY
              </p>
              <h3 className="mt-2 text-[24px] font-semibold tracking-tight leading-[1.15]">
                Validate Acc.no &amp; Mobile before you pay.
              </h3>
              <p className="mt-2 text-[14px] text-[#1d1d1f]/80 leading-snug">
                Matches recipient details live. If mismatched: &quot;Both details are not match&quot;.
              </p>
            </div>

            <div className="mx-auto w-full max-w-[260px] rounded-t-[24px] bg-white/95 backdrop-blur p-4 space-y-2 shadow-lg">
              <div className="flex items-center justify-between text-[11px] font-mono bg-[#f5f5f7] rounded-xl px-3 py-2">
                <span className="text-[#6e6e73]">Acc.no</span>
                <span className="font-semibold text-[#1d1d1f]">Recipient Acc.no</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono bg-[#f5f5f7] rounded-xl px-3 py-2">
                <span className="text-[#6e6e73]">Mobile</span>
                <span className="font-semibold text-[#1d1d1f]">Registered Mobile</span>
              </div>
              <div className="rounded-xl bg-[#ECFDF5] text-[#059669] px-3 py-2 text-[11px] font-semibold flex items-center gap-1.5">
                <CheckCircle2 size={13} />
                <span>Details validated!</span>
              </div>
            </div>

            <span
              aria-hidden="true"
              className="absolute bottom-5 right-5 w-9 h-9 rounded-full bg-white text-[#1d1d1f] flex items-center justify-center shadow-md"
            >
              <Plus size={18} strokeWidth={2.4} />
            </span>
          </div>

          {/* Slide 4: Tall Butter Yellow Card - Phone Mockup Transaction Done */}
          <div
            onClick={() => setModalTutorialId('send-confirm')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setModalTutorialId('send-confirm')}
            className="snap-start shrink-0 w-[300px] sm:w-[340px] h-[440px] rounded-[24px] bg-[#ffe476] text-[#1d1d1f] p-7 pb-0 relative overflow-hidden flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.06)] cursor-pointer transition-transform duration-300 hover:-translate-y-1"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#1d1d1f]/65">
                STEP 03 · REAL-TIME LEDGER
              </p>
              <h3 className="mt-2 text-[24px] font-semibold tracking-tight leading-[1.15]">
                Enter money, PIN, and it&apos;s done.
              </h3>
              <p className="mt-2 text-[14px] text-[#1d1d1f]/80 leading-snug">
                Instant double-entry settlement with live SMS receipt &amp; balance update.
              </p>
            </div>

            <div className="mx-auto w-[230px] rounded-t-[30px] bg-[#1d1d1f] p-[7px] pb-0 shadow-xl translate-y-1">
              <div className="rounded-t-[24px] bg-white px-4 pt-4 pb-6 space-y-2.5 text-[11px]">
                <div className="mx-auto h-3 w-14 rounded-full bg-[#1d1d1f] mb-2" />
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-[#065F46] space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <CheckCircle2 size={12} />
                    <span>Transaction done!</span>
                  </p>
                  <p>Sent: ₹250.00</p>
                  <p className="text-[10px] text-[#059669]">To: Verified Recipient</p>
                </div>
              </div>
            </div>

            <span
              aria-hidden="true"
              className="absolute bottom-5 right-5 w-9 h-9 rounded-full bg-white text-[#1d1d1f] flex items-center justify-center shadow-md"
            >
              <Plus size={18} strokeWidth={2.4} />
            </span>
          </div>

          {/* Slide 5: Stacked Pair (Mint Green + Deep Navy) */}
          <div className="snap-start shrink-0 w-[265px] sm:w-[285px] h-[440px] flex flex-col gap-4">
            <div
              onClick={() => setModalTutorialId('pin-change')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setModalTutorialId('pin-change')}
              className="flex-1 rounded-[24px] bg-[#a3dcb7] text-[#1d1d1f] p-6 relative flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.05)] cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="space-y-3">
                <KeyRound size={24} className="text-[#064e3b]" strokeWidth={1.8} />
                <p className="text-[19px] font-semibold tracking-tight leading-[1.24]">
                  Rotate your 4–6 digit PIN anytime via Option 4.
                </p>
              </div>
              <span
                aria-hidden="true"
                className="self-end w-9 h-9 rounded-full bg-white text-[#1d1d1f] flex items-center justify-center shadow-sm"
              >
                <Plus size={18} strokeWidth={2.4} />
              </span>
            </div>

            <div
              onClick={() => setModalTutorialId('cancel')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setModalTutorialId('cancel')}
              className="flex-1 rounded-[24px] bg-[#0a3d73] text-white p-6 relative flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.08)] cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="space-y-3">
                <XCircle size={24} className="text-white/90" strokeWidth={1.8} />
                <p className="text-[19px] font-semibold tracking-tight leading-[1.24]">
                  Always stay in control. Cancel button in every menu.
                </p>
              </div>
              <span
                aria-hidden="true"
                className="self-end w-9 h-9 rounded-full bg-white text-[#0a3d73] flex items-center justify-center shadow-sm"
              >
                <Plus size={18} strokeWidth={2.4} />
              </span>
            </div>
          </div>
        </div>

        {/* Bottom-right secondary slide arrows */}
        <div className="mx-auto max-w-[1140px] px-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => scrollSlides(-1)}
            aria-label="Scroll tutorials left"
            className="w-8 h-8 rounded-full bg-[#e5e5ea] hover:bg-[#d1d1d6] text-[#6e6e73] hover:text-[#1d1d1f] flex items-center justify-center transition-colors"
          >
            <ChevronLeft size={16} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            onClick={() => scrollSlides(1)}
            aria-label="Scroll tutorials right"
            className="w-8 h-8 rounded-full bg-[#e5e5ea] hover:bg-[#d1d1d6] text-[#6e6e73] hover:text-[#1d1d1f] flex items-center justify-center transition-colors"
          >
            <ChevronRight size={16} strokeWidth={2.2} />
          </button>
        </div>
      </section>

      {/* Tutorial Detail Modal when clicking a slide or its '+' button */}
      {modalTutorial && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalTutorialId(null)}
        >
          <div
            className="w-full max-w-[480px] rounded-[28px] bg-white p-6 sm:p-7 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0071e3]">
                  {modalTutorial.step}
                </p>
                <h3 className="mt-1 text-[22px] font-semibold tracking-tight text-[#1d1d1f]">
                  {modalTutorial.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalTutorialId(null)}
                className="w-8 h-8 rounded-full bg-[#f5f5f7] hover:bg-[#e5e5ea] text-[#1d1d1f] flex items-center justify-center"
                aria-label="Close tutorial"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-[14px] text-[#6e6e73] leading-relaxed">
              {modalTutorial.subtitle}
            </p>

            <div className="rounded-2xl bg-[#f5f5f7] p-4 space-y-2.5 border border-black/[0.05]">
              {modalTutorial.preview.map((line, i) => (
                <div
                  key={i}
                  className={`text-[12.5px] px-3.5 py-2 rounded-2xl whitespace-pre-line ${
                    line.who === 'USER'
                      ? 'ml-auto max-w-[78%] bg-[#0071e3] text-white font-medium'
                      : 'mr-auto max-w-[92%] bg-white text-[#1d1d1f] border border-black/[0.06]'
                  }`}
                >
                  {line.text}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <a
                href={buildSmsUri('Banking')}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0066cc] hover:underline"
              >
                <Smartphone size={14} />
                <span>Open Phone Messaging App</span>
              </a>
              <button
                type="button"
                onClick={() => handleTryTutorial(modalTutorial)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white px-5 py-2 text-[13px] font-semibold transition-colors"
              >
                <span>Try in Live Messenger</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Real-Time Orbit Messaging App */}
      <section
        id="live-messenger"
        ref={messengerRef}
        className="mx-auto max-w-[1140px] px-5 pb-20 scroll-mt-16"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Account Info, Send Money Test Details & Controls */}
          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-[24px] bg-white p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-semibold text-[#1d1d1f]">Messaging Session</h3>
                <button
                  type="button"
                  onClick={handleResetSession}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0071e3] hover:underline"
                >
                  <RotateCcw size={13} />
                  <span>New chat</span>
                </button>
              </div>

              <div className="space-y-2.5 text-[13px]">
                <div className="rounded-xl bg-[#f5f5f7] p-3 flex items-center justify-between">
                  <span className="text-[#6e6e73]">Active Mobile</span>
                  <span className="font-mono font-semibold text-[#1d1d1f]">
                    {session?.phoneNumber || phoneNumber || 'Not set'}
                  </span>
                </div>
                <div className="rounded-xl bg-[#f5f5f7] p-3 flex items-center justify-between">
                  <span className="text-[#6e6e73]">USERNAME</span>
                  <span className="font-semibold text-[#1d1d1f]">
                    {session?.accountHolderName || 'Send "Banking"'}
                  </span>
                </div>
                <div className="rounded-xl bg-[#f5f5f7] p-3 flex items-center justify-between">
                  <span className="text-[#6e6e73]">Menu State</span>
                  <span className="font-mono text-[11px] font-semibold rounded-full bg-white px-2.5 py-0.5 border border-black/[0.08]">
                    {session?.state || 'IDLE'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClickMe}
                className="w-full rounded-xl bg-[#1d1d1f] hover:bg-black text-white py-2.5 px-4 text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Smartphone size={15} />
                <span>Click me (Default Messaging App)</span>
              </button>
            </div>

            {/* Reference Guide for Acc.no + Mobile Validation */}
            <div className="rounded-[24px] bg-white p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-3">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#1d1d1f]">
                <ShieldCheck size={16} className="text-[#059669]" />
                <span>Send Money Validation Guide</span>
              </div>
              <p className="text-[12px] text-[#6e6e73] leading-relaxed">
                When choosing <strong>2. Send Money</strong>, the chatbot verifies both{' '}
                <strong>Acc.no</strong> and <strong>Mobile Number</strong> against approved bank accounts:
              </p>

              <div className="space-y-2 text-[12px]">
                {userContext?.accounts?.length > 0 ? (
                  <div className="rounded-xl bg-[#EEF2FF] p-3 space-y-1">
                    <p className="font-semibold text-[#0071e3] text-[11px]">Your Linked Accounts</p>
                    {userContext.accounts.map((a) => (
                      <p key={a.accountNumber} className="font-mono text-[11px] text-[#1d1d1f]">
                        Acc.no: {a.accountNumber} • Mob: {userContext.phoneNumber || '—'}
                      </p>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#f5f5f7] p-3 text-[11px] text-[#6e6e73]">
                    Sign in to view your approved bank account numbers, or enter any registered customer&apos;s Acc.no and Mobile Number in chat.
                  </div>
                )}

                <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-[11px] text-[#991B1B] space-y-1">
                  <p className="font-semibold flex items-center gap-1">
                    <XCircle size={12} />
                    <span>Mismatch Test</span>
                  </p>
                  <p>
                    Enter any mismatched Acc.no &amp; Mobile Number to verify the chatbot response:{' '}
                    <strong>&quot;Both details are not match&quot;</strong>.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel: Interactive Phone UI Messenger */}
          <div className="lg:col-span-8 flex justify-center">
            <div className="w-full max-w-[410px] rounded-[52px] bg-[#1c1c1e] p-[12px] shadow-[0_32px_80px_rgba(0,0,0,0.28),0_0_0_1px_rgba(255,255,255,0.08)] relative">
              {/* Side hardware buttons */}
              <div className="hidden sm:block absolute -left-[3px] top-[115px] w-[3px] h-7 rounded-l bg-[#3a3a3c]" />
              <div className="hidden sm:block absolute -left-[3px] top-[160px] w-[3px] h-12 rounded-l bg-[#3a3a3c]" />
              <div className="hidden sm:block absolute -left-[3px] top-[218px] w-[3px] h-12 rounded-l bg-[#3a3a3c]" />
              <div className="hidden sm:block absolute -right-[3px] top-[175px] w-[3px] h-16 rounded-r bg-[#3a3a3c]" />

              {/* Inner Phone Screen */}
              <div className="rounded-[40px] bg-white overflow-hidden flex flex-col h-[720px] border border-black/15">
                {/* iOS Status Bar + Dynamic Island */}
                <div className="px-6 pt-3 pb-2 bg-[#f5f5f7] flex items-center justify-between text-[11px] font-semibold text-[#1d1d1f] shrink-0">
                  <span className="tabular-nums">9:41</span>
                  <div className="w-[104px] h-[26px] rounded-full bg-black flex items-center justify-end pr-2.5">
                    <span className="w-2 h-2 rounded-full bg-[#1a1a2e] ring-1 ring-white/15" />
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-semibold ${
                        sseConnected ? 'bg-[#ECFDF5] text-[#059669]' : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          sseConnected ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                        }`}
                      />
                      {sseConnected ? 'SMS' : 'Sync'}
                    </span>
                  </div>
                </div>

                {/* Phone Messages App Header */}
                <div className="px-4 pb-3 pt-1 bg-[#f5f5f7] border-b border-black/[0.08] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#1d1d1f] text-white flex items-center justify-center font-semibold text-xs shrink-0">
                      OP
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[14px] font-semibold text-[#1d1d1f] truncate">
                        Orbit Payments
                      </h3>
                      <p className="text-[11px] text-[#6e6e73] font-mono truncate">
                        {GATEWAY_DISPLAY}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => sendCommand('Cancel')}
                    disabled={sending}
                    className="rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0"
                  >
                    <XCircle size={12} />
                    <span>Cancel</span>
                  </button>
                </div>

                {/* SMS Message Thread */}
                <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3 bg-[#f9f9fb]">
                  {loadingSession && !session ? (
                    <div className="h-full flex items-center justify-center text-[13px] text-[#6e6e73] text-center px-4">
                      Connecting to Orbit Payments real-time SMS gateway...
                    </div>
                  ) : (
                    (session?.messages || []).map((msg) => {
                      const isUser = msg.sender === 'USER'
                      const isTxDone = msg.metadata?.transactionDone
                      const isErr = msg.metadata?.validationError

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[84%] rounded-[18px] px-3.5 py-2.5 text-[13px] leading-snug whitespace-pre-line shadow-[0_1px_2px_rgba(0,0,0,0.06)] ${
                              isUser
                                ? 'bg-[#007aff] text-white rounded-br-[4px]'
                                : isErr
                                  ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-bl-[4px]'
                                  : isTxDone
                                    ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] rounded-bl-[4px]'
                                    : 'bg-[#e9e9eb] text-[#1d1d1f] rounded-bl-[4px]'
                            }`}
                          >
                            {isTxDone && (
                              <div className="flex items-center gap-1 text-[#059669] font-semibold text-[11px] mb-1">
                                <CheckCircle2 size={13} />
                                <span>Confirmed</span>
                              </div>
                            )}
                            {msg.body}
                          </div>
                          <span className="mt-1 px-1 text-[10px] text-[#86868b]">
                            {isUser ? 'Delivered' : 'Orbit Payments'} • {formatTime(msg.createdAt)}
                          </span>
                        </div>
                      )
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Interactive Menu Quick Buttons (Always includes Cancel in every menu!) */}
                <div className="px-3.5 py-2.5 bg-white border-t border-black/[0.06] flex flex-wrap items-center gap-1.5 shrink-0">
                  {menuOptionsWithCancel.map((opt) => {
                    const isCancel =
                      opt.variant === 'danger' || opt.value?.toLowerCase() === 'cancel'
                    const isPrimary = opt.variant === 'primary'
                    return (
                      <button
                        key={`${opt.label}-${opt.value}`}
                        type="button"
                        disabled={sending}
                        onClick={() => sendCommand(opt.value)}
                        className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-all active:scale-[0.97] ${
                          isCancel
                            ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA]'
                            : isPrimary
                              ? 'bg-[#007aff] hover:bg-[#0066d6] text-white'
                              : 'bg-[#f2f2f7] hover:bg-[#e5e5ea] text-[#1d1d1f] border border-black/[0.08]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>

                {/* iMessage-Style Composer */}
                <form
                  onSubmit={handleSubmitForm}
                  className="px-3 py-2.5 bg-[#f5f5f7] border-t border-black/[0.08] flex items-center gap-2 shrink-0"
                >
                  {isPinInput && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1d1d1f] text-white px-2 py-1 text-[10px] font-medium shrink-0">
                      <Lock size={10} />
                      <span>PIN</span>
                    </span>
                  )}
                  <input
                    ref={inputRef}
                    type={isPinInput ? 'password' : 'text'}
                    inputMode={isPinInput ? 'numeric' : 'text'}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      isPinInput ? 'Enter 4–6 digit PIN...' : 'iMessage / Text Message'
                    }
                    className="flex-1 min-w-0 rounded-full bg-white border border-black/[0.12] px-3.5 py-2 text-[13px] text-[#1d1d1f] placeholder-[#86868b] focus:outline-none focus:border-[#007aff]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !inputText.trim()}
                    className="h-8 w-8 rounded-full bg-[#007aff] hover:bg-[#0066d6] disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
                    aria-label="Send SMS"
                  >
                    <Send size={14} />
                  </button>
                </form>

                {/* iOS Home Indicator */}
                <div className="bg-[#f5f5f7] pb-2 pt-0.5 flex justify-center shrink-0">
                  <div className="w-28 h-1 rounded-full bg-black/25" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
