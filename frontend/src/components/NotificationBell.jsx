import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Bell,
  CheckCheck,
  RefreshCw,
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  ShieldCheck,
  FileCheck2,
  Wallet,
  Info,
} from 'lucide-react'
import toast from 'react-hot-toast'
import {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from '../api/notifications'
import { useAuth } from '../store/authStore.jsx'
import { subscribeUserRealtime } from '../utils/realtime'

const TYPE_META = {
  TRANSFER_RECEIVED: {
    label: 'Transfer Received',
    icon: ArrowDownLeft,
    badgeClass: 'bg-[#ECFDF5] text-[#059669]',
  },
  TRANSFER_SENT: {
    label: 'Transfer Sent',
    icon: ArrowUpRight,
    badgeClass: 'bg-[#EEF2FF] text-[#0071E3]',
  },
  TRANSFER_FAILED: {
    label: 'Transfer Alert',
    icon: Info,
    badgeClass: 'bg-[#FEF2F2] text-[#DC2626]',
  },
  FAUCET_CREDITED: {
    label: 'Funds Credited',
    icon: Wallet,
    badgeClass: 'bg-[#ECFDF5] text-[#059669]',
  },
  BANK_SUBMISSION: {
    label: 'Institution Review',
    icon: Landmark,
    badgeClass: 'bg-[#EEF2FF] text-[#0071E3]',
  },
  BANK_APPROVAL: {
    label: 'Bank Authorization',
    icon: ShieldCheck,
    badgeClass: 'bg-[#F0FDFA] text-[#0F766E]',
  },
  BANK_ACCOUNT_REQUEST: {
    label: 'Account Request',
    icon: FileCheck2,
    badgeClass: 'bg-[#FEF3C7] text-[#B45309]',
  },
  BANK_ACCOUNT_APPROVAL: {
    label: 'Account Status',
    icon: ShieldCheck,
    badgeClass: 'bg-[#ECFDF5] text-[#059669]',
  },
  ACCOUNT_STATUS: {
    label: 'Account Status',
    icon: Info,
    badgeClass: 'bg-[#F3F4F6] text-[#374151]',
  },
}

const ROLE_SUBTITLES = {
  CUSTOMER: 'Customer Activity',
  BANK_MANAGEMENT: 'Branch & Onboarding Alerts',
  ADMIN: 'Governance & Bank Submissions',
}

function formatTimeAgo(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSec < 45) return 'Just now'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function NotificationBell({ appleLight = false }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const containerRef = useRef(null)

  const refreshUnread = useCallback(async () => {
    try {
      const data = await getUnreadCount()
      setUnreadCount(Number(data?.unreadCount || 0))
    } catch {
      // ignore transient network errors on background poll
    }
  }, [])

  const loadNotifications = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true)
    try {
      const [pageData, countData] = await Promise.all([
        getNotifications(0, 20),
        getUnreadCount(),
      ])
      setItems(Array.isArray(pageData?.content) ? pageData.content : [])
      setUnreadCount(Number(countData?.unreadCount || 0))
    } catch {
      if (showSpinner) toast.error('Failed to load notifications')
    } finally {
      if (showSpinner) setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNotifications(false)

    const onUpdated = () => loadNotifications(false)
    const onFocus = () => loadNotifications(false)

    window.addEventListener('orbitpay:notifications-updated', onUpdated)
    window.addEventListener('focus', onFocus)

    const unsubscribeRealtime = subscribeUserRealtime({
      onNotification: () => {
        loadNotifications(false)
      },
    })

    const intervalId = setInterval(() => {
      if (open) {
        loadNotifications(false)
      } else {
        refreshUnread()
      }
    }, 20000)

    return () => {
      window.removeEventListener('orbitpay:notifications-updated', onUpdated)
      window.removeEventListener('focus', onFocus)
      unsubscribeRealtime()
      clearInterval(intervalId)
    }
  }, [loadNotifications, refreshUnread, open])

  useEffect(() => {
    if (!open) return
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handleToggle = () => {
    const nextOpen = !open
    setOpen(nextOpen)
    if (nextOpen) {
      loadNotifications(items.length === 0)
    }
  }

  const handleMarkRead = async (item) => {
    if (item.read) return
    setItems((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    )
    setUnreadCount((prev) => Math.max(0, prev - 1))
    try {
      await markNotificationRead(item.id)
    } catch {
      loadNotifications(false)
    }
  }

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return
    setMarkingAll(true)
    try {
      await markAllNotificationsRead()
      setItems((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount(0)
      toast.success('All notifications marked as read')
    } catch {
      toast.error('Failed to update notifications')
    } finally {
      setMarkingAll(false)
    }
  }

  const roleSubtitle = ROLE_SUBTITLES[user?.role] || 'Portal Activity'

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        className={`relative ${
          appleLight
            ? 'h-9 w-9 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] border-[1.5px] border-[#1D1D1F]/70'
            : `h-10 w-10 rounded-full border ${
                open
                  ? 'bg-white/15 border-[#0FA89A] text-white'
                  : 'bg-white/[0.06] border-white/15 text-white/85 hover:text-white hover:bg-white/[0.12]'
              }`
        } flex items-center justify-center transition-colors`}
      >
        <Bell size={appleLight ? 15 : 18} strokeWidth={appleLight ? 2.1 : 2} />
        {unreadCount > 0 && (
          <span
            className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-white text-[10px] font-bold flex items-center justify-center border-2 leading-none ${appleLight
              ? 'bg-[#0071E3] border-white'
              : 'bg-[#0FA89A] border-[#02070B]'
              }`}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Portal Notifications"
          className="absolute right-0 mt-3 w-[340px] sm:w-[400px] rounded-[24px] bg-white/90 backdrop-blur-2xl text-[#1D1D1F] border border-black/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.14)] z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-white/60 border-b border-black/[0.06] flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-bold tracking-tight text-[#1D1D1F]">
                  Notifications
                </h3>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#0071E3] text-white text-[11px] font-semibold px-2 py-0.5 leading-none">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6E6E73] mt-0.5">{roleSubtitle}</p>
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={markingAll}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[#0071E3] hover:bg-[#0071E3]/10 transition-colors"
                >
                  <CheckCheck size={13} />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => loadNotifications(true)}
                aria-label="Refresh notifications"
                className="w-7 h-7 rounded-full text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.05] flex items-center justify-center transition-colors"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-black/[0.06]">
            {loading && items.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#6E6E73]">
                Loading portal notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-[#F5F5F7] text-[#6E6E73] flex items-center justify-center mx-auto">
                  <Bell size={18} />
                </div>
                <p className="text-sm font-semibold text-[#1D1D1F]">
                  No notifications yet
                </p>
                <p className="text-xs text-[#6E6E73]">
                  Portal updates, approvals, requests, and settlements will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const meta = TYPE_META[item.type] || {
                  label: item.type?.replaceAll('_', ' ') || 'Notification',
                  icon: Info,
                  badgeClass: 'bg-[#F5F5F7] text-[#1D1D1F]',
                }
                const Icon = meta.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMarkRead(item)}
                    className={`w-full text-left px-5 py-3.5 transition-colors flex items-start gap-3.5 ${
                      item.read
                        ? 'bg-transparent hover:bg-[#F5F5F7]/70'
                        : 'bg-[#F5F5F7]/50 hover:bg-[#F5F5F7]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${meta.badgeClass}`}
                    >
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1D1D1F]">
                          {meta.label}
                        </span>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="text-[11px] text-[#86868B]">
                            {formatTimeAgo(item.createdAt)}
                          </span>
                          {!item.read && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#0071E3]"
                              title="Unread"
                            />
                          )}
                        </div>
                      </div>
                      <p
                        className={`text-[13px] leading-snug ${
                          item.read
                            ? 'text-[#6E6E73] font-normal'
                            : 'text-[#1D1D1F] font-medium'
                        }`}
                      >
                        {item.message}
                      </p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
