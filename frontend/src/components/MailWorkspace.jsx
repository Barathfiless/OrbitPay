import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Inbox,
  Send,
  Star,
  Trash2,
  Pencil,
  Search,
  Paperclip,
  RotateCw,
  Download,
  FileText,
  X,
  RotateCcw,
  MailOpen,
  Eye,
  ChevronDown,
  Maximize2,
  Reply,
  Lock,
  Clock,
  ArrowUp,
} from 'lucide-react'
import toast from 'react-hot-toast'
import Spinner from './Spinner.jsx'
import BankLogoBadge from './BankLogoBadge.jsx'
import {
  getMailContacts,
  getMailList,
  getMailThread,
  sendPortalMail,
  markMailRead,
  toggleMailStar,
  setMailTrash,
  deleteMailForever,
} from '../api/mail'
import { notifyPortalNotificationsUpdated } from '../api/notifications'

const FOLDERS = [
  { id: 'INBOX', label: 'Inbox', icon: Inbox },
  { id: 'STARRED', label: 'Starred', icon: Star },
  { id: 'SENT', label: 'Sent', icon: Send },
  { id: 'TRASH', label: 'Trash', icon: Trash2 },
]

const QUICK_TEMPLATES = [
  {
    label: 'Proof Re-Verification',
    subject: 'Branch Location Proof Re-Verification Request',
    body: 'Hello,\n\nPlease upload an updated high-resolution branch geo-location proof image for compliance verification.\n\nRegards,\nOrbitPay Governance',
  },
  {
    label: 'Freeze Notice',
    subject: 'Account Velocity & Compliance Hold Notice',
    body: 'Hello,\n\nPlease review the attached transaction summary regarding recent account freeze activity.\n\nRegards,\nOrbitPay Governance',
  },
  {
    label: 'Maintenance',
    subject: 'Scheduled Settlement Server Maintenance Window',
    body: 'Hello,\n\nPlease be advised of a scheduled clearing window update. Confirm readiness with your branch desk.\n\nRegards,\nOrbitPay Governance',
  },
]

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatMailDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  return sameDay
    ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

function formatGmailFullDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function formatRelativeTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin} min ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr} hr${diffHr > 1 ? 's' : ''} ago`
  const diffDay = Math.floor(diffHr / 24)
  return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`
}

function getEmailDomain(email) {
  const parts = String(email || '').split('@')
  return parts.length === 2 && parts[1] ? parts[1] : 'orbitpay.local'
}

function getInitials(name) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : parts[0].slice(0, 2).toUpperCase()
}

function isImageAttachment(att) {
  const mime = String(att?.mimeType || '').toLowerCase()
  const name = String(att?.fileName || '').toLowerCase()
  return (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name)
  )
}

function isPdfAttachment(att) {
  const mime = String(att?.mimeType || '').toLowerCase()
  const name = String(att?.fileName || '').toLowerCase()
  return mime === 'application/pdf' || name.endsWith('.pdf')
}

function readFilesAsAttachments(fileList) {
  const files = Array.from(fileList || [])
  return Promise.all(
    files.map(
      (file) =>
        new Promise((resolve, reject) => {
          if (file.size > 5 * 1024 * 1024) {
            reject(new Error(`${file.name} exceeds 5 MB limit`))
            return
          }
          const reader = new FileReader()
          reader.onload = () =>
            resolve({
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              dataUrl: String(reader.result || ''),
            })
          reader.onerror = () => reject(new Error(`Failed to read ${file.name}`))
          reader.readAsDataURL(file)
        })
    )
  )
}

export default function MailWorkspace({ onUnreadChange }) {
  const [folder, setFolder] = useState('INBOX')
  const [listFilter, setListFilter] = useState('ALL') // 'ALL' | 'UNREAD'
  const [searchQuery, setSearchQuery] = useState('')
  const [emails, setEmails] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [contacts, setContacts] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState([])
  const [openEmail, setOpenEmail] = useState(null)
  const [threadMessages, setThreadMessages] = useState([])
  const [detailsEmailId, setDetailsEmailId] = useState(null)
  const [previewAttachment, setPreviewAttachment] = useState(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [deletingForever, setDeletingForever] = useState(false)
  const threadEndRef = useRef(null)

  // Right Slide-over Compose Drawer state
  const [composeOpen, setComposeOpen] = useState(false)
  const [toRecipientId, setToRecipientId] = useState('')
  const [toCustomEmail, setToCustomEmail] = useState('')
  const [toDropdownOpen, setToDropdownOpen] = useState(false)
  const [showComposeCc, setShowComposeCc] = useState(false)
  const [ccEmails, setCcEmails] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [attachments, setAttachments] = useState([])
  const [sending, setSending] = useState(false)

  // Gmail-style Inline Reply state in Reading Pane
  const [replyOpen, setReplyOpen] = useState(false)
  const [showReplyCc, setShowReplyCc] = useState(false)
  const [replyCcEmails, setReplyCcEmails] = useState('')
  const [replyBody, setReplyBody] = useState('')
  const [replyAttachments, setReplyAttachments] = useState([])
  const [sendingReply, setSendingReply] = useState(false)

  const loadMail = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const [listRes, contactsRes] = await Promise.all([
          getMailList(folder, searchQuery),
          getMailContacts(),
        ])
        const list = Array.isArray(listRes?.emails) ? listRes.emails : []
        setEmails(list)
        const unread = Number(listRes?.unreadCount || 0)
        setUnreadCount(unread)
        onUnreadChange?.(unread)
        const cList = Array.isArray(contactsRes) ? contactsRes : []
        setContacts(cList)
        if (cList.length > 0 && !toRecipientId) {
          setToRecipientId(String(cList[0].userId))
        }
        setOpenEmail((prev) => {
          if (prev) {
            return list.find((e) => e.id === prev.id) || list[0] || null
          }
          return list[0] || null
        })
      } catch (err) {
        if (!silent) toast.error(err.response?.data?.message || 'Failed to load Mail')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [folder, searchQuery, onUnreadChange]
  )

  useEffect(() => {
    loadMail(false)
  }, [loadMail])

  const loadThread = useCallback(async (email) => {
    const emailId = typeof email === 'object' ? email?.id : email
    if (!emailId) {
      setThreadMessages([])
      return
    }
    try {
      const list = await getMailThread(emailId)
      if (Array.isArray(list) && list.length > 0) {
        setThreadMessages(list)
        return
      }
    } catch {
      // Fallback: reconstruct thread client-side from INBOX + SENT if /thread is unavailable
    }
    try {
      const [inboxRes, sentRes] = await Promise.all([
        getMailList('INBOX'),
        getMailList('SENT'),
      ])
      const allMap = new Map()
      ;[...(inboxRes?.emails || []), ...(sentRes?.emails || [])].forEach((m) => {
        allMap.set(m.id, m)
      })
      if (typeof email === 'object' && email?.id && !allMap.has(email.id)) {
        allMap.set(email.id, email)
      }
      const findRoot = (id) => {
        let curr = id
        const seen = new Set()
        while (curr && !seen.has(curr)) {
          seen.add(curr)
          const node = allMap.get(curr)
          if (!node || !node.parentEmailId || !allMap.has(node.parentEmailId)) {
            return curr
          }
          curr = node.parentEmailId
        }
        return id
      }
      const targetRoot = findRoot(emailId)
      const thread = Array.from(allMap.values())
        .filter((m) => findRoot(m.id) === targetRoot)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      setThreadMessages(thread)
    } catch {
      // keep existing threadMessages
    }
  }, [])

  useEffect(() => {
    if (openEmail?.id) {
      loadThread(openEmail)
    } else {
      setThreadMessages([])
    }
  }, [openEmail?.id, loadThread])

  useEffect(() => {
    if (threadMessages.length > 1) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [threadMessages.length])

  const handleSelectEmail = async (mail) => {
    setOpenEmail(mail)
    setDetailsEmailId(null)
    setReplyOpen(false)
    setShowReplyCc(false)
    setReplyCcEmails('')
    setReplyBody('')
    setReplyAttachments([])
    if (!mail.read && !mail.fromMe) {
      try {
        const updated = await markMailRead(mail.id, true)
        setOpenEmail(updated)
        setEmails((prev) => prev.map((e) => (e.id === mail.id ? updated : e)))
        setUnreadCount((prev) => {
          const next = Math.max(0, prev - 1)
          onUnreadChange?.(next)
          return next
        })
      } catch {
        // ignore
      }
    }
  }

  const handleToggleStar = async (e, mail) => {
    e?.stopPropagation()
    try {
      const updated = await toggleMailStar(mail.id)
      setEmails((prev) => prev.map((item) => (item.id === mail.id ? updated : item)))
      if (openEmail?.id === mail.id) setOpenEmail(updated)
    } catch {
      toast.error('Failed to update star')
    }
  }

  const handleBulkTrash = async (trashed = true) => {
    if (selectedIds.length === 0) return
    try {
      for (const id of selectedIds) {
        await setMailTrash(id, trashed)
      }
      toast.success(trashed ? 'Moved to Trash' : 'Restored from Trash')
      setSelectedIds([])
      loadMail(true)
    } catch {
      toast.error('Failed to update selected emails')
    }
  }

  const handleBulkDeleteForever = () => {
    if (selectedIds.length === 0) return
    setConfirmDeleteOpen(true)
  }

  const executeBulkDeleteForever = async () => {
    if (selectedIds.length === 0) return
    setDeletingForever(true)
    try {
      for (const id of selectedIds) {
        await deleteMailForever(id)
      }
      toast.success('Deleted permanently')
      setSelectedIds([])
      setConfirmDeleteOpen(false)
      if (openEmail && selectedIds.includes(openEmail.id)) {
        setOpenEmail(null)
      }
      loadMail(true)
    } catch {
      toast.error('Failed to delete emails')
    } finally {
      setDeletingForever(false)
    }
  }

  const handleComposeFiles = async (e, isReply = false) => {
    try {
      const added = await readFilesAsAttachments(e.target.files)
      if (isReply) {
        setReplyAttachments((prev) => [...prev, ...added])
      } else {
        setAttachments((prev) => [...prev, ...added])
      }
    } catch (err) {
      toast.error(err.message || 'Attachment error')
    } finally {
      e.target.value = ''
    }
  }

  const handleSendCompose = async (e) => {
    e.preventDefault()
    if (!toCustomEmail.trim() && !toRecipientId) {
      toast.error('Select or enter a recipient')
      return
    }
    if (!subject.trim() || !body.trim()) {
      toast.error('Enter both subject and mail body')
      return
    }
    setSending(true)
    try {
      await sendPortalMail({
        recipientUserId: toCustomEmail.trim() ? null : Number(toRecipientId),
        recipientEmail: toCustomEmail.trim() || null,
        subject: subject.trim(),
        body: body.trim(),
        ccEmails: ccEmails.trim() || null,
        attachments,
      })
      toast.success('Email sent!')
      notifyPortalNotificationsUpdated()
      setComposeOpen(false)
      setSubject('')
      setBody('')
      setToCustomEmail('')
      setCcEmails('')
      setShowComposeCc(false)
      setAttachments([])
      loadMail(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send email')
    } finally {
      setSending(false)
    }
  }

  const handleSendReply = async (e) => {
    e.preventDefault()
    if (!openEmail || !replyBody.trim()) return
    const targetUserId = openEmail.fromMe
      ? openEmail.recipientUserId
      : openEmail.senderUserId
    const replySubject = openEmail.subject.toLowerCase().startsWith('re:')
      ? openEmail.subject
      : `Re: ${openEmail.subject}`

    setSendingReply(true)
    try {
      const savedReply = await sendPortalMail({
        recipientUserId: targetUserId,
        subject: replySubject,
        body: replyBody.trim(),
        parentEmailId: openEmail.id,
        ccEmails: replyCcEmails.trim() || null,
        attachments: replyAttachments,
      })
      toast.success('Reply sent!')
      notifyPortalNotificationsUpdated()
      setReplyBody('')
      setReplyCcEmails('')
      setShowReplyCc(false)
      setReplyAttachments([])
      setReplyOpen(false)
      if (savedReply?.id) {
        setThreadMessages((prev) => {
          const base = prev.length > 0 ? prev : [openEmail]
          return base.some((m) => m.id === savedReply.id) ? base : [...base, savedReply]
        })
      }
      await Promise.all([loadMail(true), loadThread(openEmail)])
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reply')
    } finally {
      setSendingReply(false)
    }
  }

  const displayedEmails =
    listFilter === 'UNREAD'
      ? emails.filter((m) => !m.read && !m.fromMe)
      : emails

  const allChecked =
    displayedEmails.length > 0 &&
    displayedEmails.every((m) => selectedIds.includes(m.id))

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const toggleSelectAll = () => {
    if (allChecked) setSelectedIds([])
    else setSelectedIds(displayedEmails.map((m) => m.id))
  }

  const activeFolderLabel =
    FOLDERS.find((f) => f.id === folder)?.label || 'Inbox'

  return (
    <div className="bg-white overflow-hidden flex flex-col min-h-[calc(100vh-56px)] lg:h-[calc(100vh-56px)]">
      {/* 3-PANE APPLE MAIL LAYOUT (SIDEBAR | MESSAGE LIST | READER) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* PANE 1: ICLOUD MAIL SIDEBAR (MAILBOXES + DIRECTORY) */}
        <div className="lg:col-span-2 bg-[#F5F5F7]/90 border-b lg:border-b-0 lg:border-r border-black/[0.07] p-3.5 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-4">
            <div className="px-2 pt-0.5 flex items-center justify-between">
              <span className="text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
                Mailboxes
              </span>
              <button
                type="button"
                onClick={() => loadMail(false)}
                className="group w-7 h-7 rounded-full hover:bg-black/[0.06] text-[#007AFF] inline-flex items-center justify-center transition-colors"
                title="Refresh Mail"
              >
                <RotateCw size={13} className="group-hover:rotate-90 transition-transform duration-300" />
              </button>
            </div>

            <nav className="space-y-0.5">
              {FOLDERS.map((f) => {
                const Icon = f.icon
                const active = folder === f.id
                const iconColor =
                  f.id === 'STARRED'
                    ? 'text-[#FF9500]'
                    : 'text-[#007AFF]'
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFolder(f.id)
                      setSelectedIds([])
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[10px] text-[13px] transition-colors ${
                      active
                        ? 'bg-black/[0.07] text-[#1D1D1F] font-semibold'
                        : 'text-[#1D1D1F]/85 hover:bg-black/[0.04] font-normal'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon size={15} className={iconColor} />
                      <span>{f.label}</span>
                    </span>
                    {f.id === 'INBOX' && unreadCount > 0 && (
                      <span className="text-[12px] font-medium text-[#6E6E73] tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>

            {/* Directory Contacts */}
            <div className="pt-3 border-t border-black/[0.07] space-y-1.5">
              <p className="text-[11px] font-semibold text-[#86868B] px-2.5">
                Directory
              </p>
              <div className="space-y-0.5 max-h-60 overflow-y-auto">
                {contacts.map((c) => (
                  <button
                    key={c.userId}
                    type="button"
                    onClick={() => {
                      setToRecipientId(String(c.userId))
                      setToCustomEmail('')
                      setComposeOpen(true)
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[10px] text-left hover:bg-black/[0.04] text-[12px] text-[#1D1D1F] transition-colors"
                    title={`Compose mail to ${c.displayName}`}
                  >
                    <BankLogoBadge bankName={c.bankName || c.displayName} size={18} />
                    <span className="truncate font-medium">
                      {c.bankName || c.displayName}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT 10 COLS: ICLOUD MAIL TOOLBAR + LIST & READER */}
        <div className="lg:col-span-10 flex flex-col min-h-0 bg-white">
          {/* TOP ICLOUD MAIL BAR */}
          <div className="px-5 py-2.5 border-b border-black/[0.07] bg-white/95 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] truncate">
                {openEmail ? openEmail.subject : activeFolderLabel}
              </h2>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              {/* iCloud Mail Top-Right Action Icons */}
              {openEmail && (
                <div className="inline-flex items-center gap-1 pr-2 border-r border-black/[0.08]">
                  <button
                    type="button"
                    onClick={async () => {
                      const restore = Boolean(openEmail.inTrash)
                      await setMailTrash(openEmail.id, !restore)
                      setOpenEmail(null)
                      loadMail(true)
                      toast.success(restore ? 'Restored from Trash' : 'Moved to Trash')
                    }}
                    className="w-8 h-8 rounded-full hover:bg-[#007AFF]/10 text-[#007AFF] inline-flex items-center justify-center transition-colors"
                    title={openEmail.inTrash ? 'Restore' : 'Move to Trash'}
                  >
                    {openEmail.inTrash ? <RotateCcw size={16} /> : <Trash2 size={16} />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleToggleStar(e, openEmail)}
                    className="w-8 h-8 rounded-full hover:bg-[#007AFF]/10 text-[#007AFF] inline-flex items-center justify-center transition-colors"
                    title="Star / Flag"
                  >
                    <Star
                      size={16}
                      className={openEmail.starred ? 'fill-[#FF9500] text-[#FF9500]' : ''}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyOpen(true)}
                    className="w-8 h-8 rounded-full hover:bg-[#007AFF]/10 text-[#007AFF] inline-flex items-center justify-center transition-colors"
                    title="Reply"
                  >
                    <Reply size={16} />
                  </button>
                </div>
              )}

              {/* Search Pill */}
              <div className="relative w-44 sm:w-56">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#86868B]"
                />
                <input
                  type="text"
                  className="w-full rounded-full bg-[#F5F5F7] border border-transparent pl-8 pr-3 py-1.5 text-[12px] text-[#1D1D1F] placeholder-[#86868B] focus:outline-none focus:bg-white focus:border-[#007AFF] transition-colors"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Compose Icon Button (iCloud Mail style) */}
              <button
                type="button"
                onClick={() => setComposeOpen(true)}
                className="w-8 h-8 rounded-full hover:bg-[#007AFF]/10 text-[#007AFF] inline-flex items-center justify-center transition-colors"
                title="New Message"
              >
                <Pencil size={16} />
              </button>
            </div>
          </div>

          {/* MESSAGE LIST + CLEAN WHITE READER */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
            {/* PANE 2: MESSAGE LIST */}
            <div className="lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-black/[0.07] flex flex-col bg-white min-h-0">
              <div className="px-4 py-2.5 border-b border-black/[0.06] flex items-center justify-between gap-2 bg-white">
                <div>
                  <h3 className="text-[16px] font-bold text-[#1D1D1F] leading-tight">
                    {activeFolderLabel}
                  </h3>
                  <p className="text-[11px] text-[#86868B] tabular-nums">
                    {displayedEmails.length} {displayedEmails.length === 1 ? 'message' : 'messages'}, {unreadCount} unread
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={toggleSelectAll}
                    className="w-3.5 h-3.5 rounded accent-[#007AFF] cursor-pointer"
                    aria-label="Select all emails"
                  />
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setListFilter('ALL')}
                      className={`text-[11px] font-medium px-2.5 py-1 rounded-full transition-colors ${
                        listFilter === 'ALL'
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-[#ECECEE] text-[#1D1D1F] hover:bg-[#E2E2E6]'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setListFilter('UNREAD')}
                      className={`text-[11px] font-medium px-2.5 py-1 rounded-full transition-colors ${
                        listFilter === 'UNREAD'
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-[#ECECEE] text-[#1D1D1F] hover:bg-[#E2E2E6]'
                      }`}
                    >
                      Unread
                    </button>
                  </div>
                </div>

                {selectedIds.length > 0 && (
                  <div className="flex items-center gap-1">
                    {folder === 'TRASH' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleBulkTrash(false)}
                          className="p-1.5 rounded-full text-[#1D7F3C] hover:bg-[#34C759]/12 transition-colors"
                          title="Restore"
                        >
                          <RotateCcw size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkDeleteForever}
                          className="p-1.5 rounded-full text-[#D70015] hover:bg-[#FF3B30]/12 transition-colors"
                          title="Delete Forever"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleBulkTrash(true)}
                        className="p-1.5 rounded-full text-[#D70015] hover:bg-[#FF3B30]/12 transition-colors"
                        title="Move to Trash"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {loading ? (
                <div className="flex-1 flex items-center justify-center p-10">
                  <Spinner size={24} />
                </div>
              ) : displayedEmails.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-1.5">
                  <MailOpen size={26} className="text-[#86868B]" />
                  <p className="text-[14px] font-semibold text-[#1D1D1F]">
                    No mails in {folder.toLowerCase()}
                  </p>
                  <p className="text-[12px] text-[#6E6E73]">
                    Click New Mail to send an email with attachments.
                  </p>
                </div>
              ) : (
                <div className="overflow-y-auto flex-1 min-h-0 py-1.5">
                  {displayedEmails.map((mail) => {
                    const isSelected = openEmail?.id === mail.id
                    const isChecked = selectedIds.includes(mail.id)
                    const isUnread = !mail.read && !mail.fromMe
                    const partyName =
                      folder === 'SENT' ? mail.recipientName : mail.senderName
                    const partyBank =
                      folder === 'SENT' ? mail.recipientBankName : mail.senderBankName

                    return (
                      <div
                        key={mail.id}
                        onClick={() => handleSelectEmail(mail)}
                        className={`mx-2 my-0.5 px-3 py-2.5 rounded-[12px] cursor-pointer transition-colors space-y-0.5 ${
                          isSelected
                            ? 'bg-[#007AFF] text-white shadow-sm'
                            : 'hover:bg-black/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className="flex items-center gap-2 min-w-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelect(mail.id)}
                              className={`w-3.5 h-3.5 rounded cursor-pointer ${
                                isSelected ? 'accent-white' : 'accent-[#007AFF]'
                              }`}
                            />
                            {isUnread && (
                              <span
                                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                  isSelected ? 'bg-white' : 'bg-[#007AFF]'
                                }`}
                              />
                            )}
                            <span
                              className={`text-[13px] font-semibold truncate ${
                                isSelected ? 'text-white' : 'text-[#1D1D1F]'
                              }`}
                            >
                              {partyBank || partyName}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] whitespace-nowrap tabular-nums ${
                              isSelected ? 'text-white/85' : 'text-[#86868B]'
                            }`}
                          >
                            {formatMailDate(mail.createdAt)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pl-5">
                          <p
                            className={`text-[12px] truncate ${
                              isSelected
                                ? 'text-white font-medium'
                                : isUnread
                                ? 'font-semibold text-[#1D1D1F]'
                                : 'font-medium text-[#1D1D1F]'
                            }`}
                          >
                            {mail.subject}
                          </p>
                          {mail.attachments?.length > 0 && (
                            <Paperclip
                              size={12}
                              className={
                                isSelected
                                  ? 'text-white/85 flex-shrink-0'
                                  : 'text-[#86868B] flex-shrink-0'
                              }
                            />
                          )}
                        </div>

                        <p
                          className={`text-[11px] line-clamp-2 pl-5 leading-snug ${
                            isSelected ? 'text-white/85' : 'text-[#6E6E73]'
                          }`}
                        >
                          {mail.body}
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* PANE 3: CLEAN APPLE MAIL READER & INLINE REPLY */}
            <div className="lg:col-span-7 xl:col-span-8 flex flex-col bg-white min-h-0">
              {!openEmail ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
                  <Inbox size={30} className="text-[#86868B]" />
                  <p className="text-[15px] font-semibold text-[#1D1D1F]">Select a mail to read</p>
                  <p className="text-[13px] text-[#6E6E73]">
                    Choose a mail from the list or compose a new mail.
                  </p>
                </div>
              ) : (
                <>
                  {/* Subtle Reader Status Bar */}
                  <div className="px-6 py-2.5 border-b border-black/[0.06] bg-white flex items-center justify-between gap-3">
                    <span className="text-[12px] font-medium text-[#86868B] tabular-nums">
                      {(threadMessages.length > 0 ? threadMessages : [openEmail]).length}{' '}
                      {(threadMessages.length > 0 ? threadMessages : [openEmail]).length > 1
                        ? 'Messages'
                        : 'Message'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-[#86868B]">
                        Ref #{String(openEmail.id).padStart(4, '0')}
                      </span>
                      {!openEmail.read && !openEmail.fromMe && (
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#FF9500]/14 text-[#B25000]">
                          Action required
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Clean White Conversation Stream */}
                  <div className="px-6 py-5 space-y-5 flex-1 overflow-y-auto min-h-0 bg-white">
                    <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#1D1D1F] leading-snug">
                      {openEmail.subject}
                    </h2>

                    <div className="divide-y divide-black/[0.06]">
                      {(threadMessages.length > 0 ? threadMessages : [openEmail]).map((msg) => {
                        const isMine = Boolean(msg.fromMe)
                        const isDetailsOpen = detailsEmailId === msg.id
                        const senderBankLabel = msg.senderBankName || msg.senderName

                        return (
                          <div key={msg.id} className="py-4 first:pt-1">
                            <div
                              className={
                                isMine
                                  ? 'rounded-2xl p-4 bg-[#ECFDF5]/80 border border-[#34C759]/25'
                                  : ''
                              }
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <BankLogoBadge
                                    bankName={senderBankLabel}
                                    size={36}
                                  />
                                  <div className="min-w-0">
                                    <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                                      {isMine ? `You • ${senderBankLabel}` : senderBankLabel}
                                    </p>
                                    <p className="text-[12px] text-[#1D1D1F] truncate">
                                      {msg.subject}
                                    </p>
                                    <p className="text-[12px] text-[#6E6E73] truncate mt-0.5">
                                      To: {msg.recipientEmail}
                                      {msg.ccEmails ? `, Cc: ${msg.ccEmails}` : ''}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                                  <span
                                    className="text-[11px] text-[#86868B] whitespace-nowrap tabular-nums"
                                    title={new Date(msg.createdAt).toLocaleString('en-IN')}
                                  >
                                    {formatMailDate(msg.createdAt)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDetailsEmailId((prev) => (prev === msg.id ? null : msg.id))
                                    }
                                    className="text-[12px] font-medium text-[#007AFF] hover:underline"
                                  >
                                    {isDetailsOpen ? 'Hide Details' : 'Details'}
                                  </button>
                                </div>
                              </div>

                          {/* Gmail-Style "Show Details" Popover */}
                          {isDetailsOpen && (
                            <div
                              className={`mt-2 mb-3 z-30 w-full bg-white border border-[#E2E8F0] rounded-xl shadow-[0_12px_32px_rgba(11,18,33,0.14)] p-3.5 text-xs`}
                            >
                              <div className="grid grid-cols-[88px_1fr] gap-y-1.5 gap-x-3 items-baseline">
                                <span className="text-right text-[#64748B]">from:</span>
                                <span className="text-[#111827] break-all">
                                  <strong className="font-semibold">{senderBankLabel}</strong>{' '}
                                  <span className="text-[#64748B]">&lt;{msg.senderEmail}&gt;</span>
                                </span>

                                <span className="text-right text-[#64748B]">to:</span>
                                <span className="text-[#111827] break-all">{msg.recipientEmail}</span>

                                {msg.ccEmails && (
                                  <>
                                    <span className="text-right text-[#64748B]">cc:</span>
                                    <span className="text-[#111827] break-all">{msg.ccEmails}</span>
                                  </>
                                )}

                                <span className="text-right text-[#64748B]">date:</span>
                                <span className="text-[#111827]">
                                  {formatGmailFullDate(msg.createdAt)}
                                </span>

                                <span className="text-right text-[#64748B]">subject:</span>
                                <span className="text-[#111827]">{msg.subject}</span>

                                <span className="text-right text-[#64748B]">mailed-by:</span>
                                <span className="text-[#111827]">
                                  relay.{getEmailDomain(msg.senderEmail)}
                                </span>

                                <span className="text-right text-[#64748B]">signed-by:</span>
                                <span className="text-[#111827]">
                                  {getEmailDomain(msg.senderEmail)}
                                </span>

                                <span className="text-right text-[#64748B]">security:</span>
                                <span className="inline-flex items-center gap-1.5 text-[#111827]">
                                  <Lock size={12} className="text-[#475569]" />
                                  <span>Standard encryption (TLS)</span>
                                </span>
                              </div>
                            </div>
                          )}

                          <div className="pt-3 text-sm text-[#1F2937] whitespace-pre-wrap leading-relaxed">
                            {msg.body}
                          </div>

                          {msg.attachments?.length > 0 && (
                            <div className="pt-3 space-y-2">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                                Attachments ({msg.attachments.length})
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {msg.attachments.map((att, idx) => {
                                  const isImg = isImageAttachment(att)
                                  const isPdf = isPdfAttachment(att)

                                  if (isImg) {
                                    return (
                                      <div
                                        key={`${att.fileName}-${idx}`}
                                        className="group rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden shadow-sm hover:border-[#0B1221]/40 transition-colors"
                                      >
                                        <div
                                          onClick={() => setPreviewAttachment(att)}
                                          className="relative bg-white h-40 flex items-center justify-center overflow-hidden cursor-pointer border-b border-[#E2E8F0]"
                                          title="Click to expand preview"
                                        >
                                          <img
                                            src={att.dataUrl}
                                            alt={att.fileName}
                                            className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                                          />
                                          <span className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg bg-[#0B1221]/80 text-white px-2 py-1 text-[10px] font-semibold inline-flex items-center gap-1">
                                            <Maximize2 size={11} />
                                            <span>Expand</span>
                                          </span>
                                        </div>
                                        <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                          <div className="min-w-0">
                                            <p className="font-semibold text-[#111827] truncate">
                                              {att.fileName}
                                            </p>
                                            <p className="text-[10px] text-[#64748B]">
                                              {formatBytes(att.sizeBytes)}
                                            </p>
                                          </div>
                                          <div className="flex items-center gap-2 flex-shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => setPreviewAttachment(att)}
                                              className="text-[#0B1221] font-semibold hover:underline inline-flex items-center gap-1"
                                            >
                                              <Eye size={12} />
                                              <span>View</span>
                                            </button>
                                            <a
                                              href={att.dataUrl}
                                              download={att.fileName}
                                              className="text-[#059669] hover:underline inline-flex items-center gap-1 font-semibold"
                                            >
                                              <Download size={12} />
                                              <span>Save</span>
                                            </a>
                                          </div>
                                        </div>
                                      </div>
                                    )
                                  }

                                  if (isPdf) {
                                    return (
                                      <div
                                        key={`${att.fileName}-${idx}`}
                                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden shadow-sm"
                                      >
                                        <iframe
                                          title={att.fileName}
                                          src={att.dataUrl}
                                          className="w-full h-40 bg-white border-b border-[#E2E8F0]"
                                        />
                                        <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <FileText size={14} className="text-[#DC2626] flex-shrink-0" />
                                            <div className="min-w-0">
                                              <p className="font-semibold text-[#111827] truncate">
                                                {att.fileName}
                                              </p>
                                              <p className="text-[10px] text-[#64748B]">
                                                {formatBytes(att.sizeBytes)}
                                              </p>
                                            </div>
                                          </div>
                                          <a
                                            href={att.dataUrl}
                                            download={att.fileName}
                                            className="text-[#059669] hover:underline inline-flex items-center gap-1 font-semibold flex-shrink-0"
                                          >
                                            <Download size={12} />
                                            <span>Save</span>
                                          </a>
                                        </div>
                                      </div>
                                    )
                                  }

                                  return (
                                    <div
                                      key={`${att.fileName}-${idx}`}
                                      className="inline-flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <FileText size={15} className="text-[#0071E3] flex-shrink-0" />
                                        <div className="min-w-0">
                                          <p className="font-semibold text-[#111827] truncate">
                                            {att.fileName}
                                          </p>
                                          <p className="text-[10px] text-[#64748B]">
                                            {formatBytes(att.sizeBytes)}
                                          </p>
                                        </div>
                                      </div>
                                      <a
                                        href={att.dataUrl}
                                        download={att.fileName}
                                        className="text-[#059669] hover:underline inline-flex items-center gap-1 font-semibold flex-shrink-0"
                                      >
                                        <Download size={12} />
                                        <span>Save</span>
                                      </a>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  <div ref={threadEndRef} />
                </div>
              </div>

              {/* Apple-Style Reply Action / Expandable Reply Composer */}
              {!replyOpen ? (
                <div className="px-6 py-3.5 border-t border-black/[0.06] bg-white flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setReplyOpen(true)}
                    className="rounded-full bg-[#ECECEE] hover:bg-[#0071E3] text-[#1D1D1F] hover:text-white text-[13px] font-medium px-5 py-2 inline-flex items-center gap-2 transition-colors"
                  >
                    <Reply size={14} />
                    <span>Reply</span>
                  </button>
                  <span className="text-[12px] text-[#6E6E73] truncate">
                    to{' '}
                    {openEmail.fromMe
                      ? openEmail.recipientBankName || openEmail.recipientName
                      : openEmail.senderBankName || openEmail.senderName}
                  </span>
                </div>
              ) : (
                <form
                  onSubmit={handleSendReply}
                  className="p-4 border-t border-black/[0.06] bg-white"
                >
                  <div className="rounded-[22px] bg-white border border-black/[0.08] shadow-[0_4px_18px_rgba(0,0,0,0.04)] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-black/[0.06] bg-[#F5F5F7] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 text-xs">
                        <Reply size={13} className="text-[#059669] flex-shrink-0" />
                        <BankLogoBadge
                          bankName={
                            openEmail.fromMe
                              ? openEmail.recipientBankName || openEmail.recipientName
                              : openEmail.senderBankName || openEmail.senderName
                          }
                          size={18}
                        />
                        <span className="font-semibold text-[#111827] truncate">
                          {openEmail.fromMe
                            ? openEmail.recipientBankName || openEmail.recipientName
                            : openEmail.senderBankName || openEmail.senderName}
                        </span>
                        <span className="text-[#64748B] truncate hidden sm:inline">
                          &lt;{openEmail.fromMe ? openEmail.recipientEmail : openEmail.senderEmail}&gt;
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowReplyCc((v) => !v)}
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                            showReplyCc
                              ? 'bg-[#0B1221] text-white'
                              : 'text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#111827]'
                          }`}
                        >
                          Cc
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyOpen(false)
                            setReplyBody('')
                            setReplyCcEmails('')
                            setShowReplyCc(false)
                            setReplyAttachments([])
                          }}
                          className="p-1 rounded-lg hover:bg-[#FEF2F2] text-[#64748B] hover:text-[#DC2626]"
                          title="Discard reply"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {showReplyCc && (
                      <div className="px-3.5 py-2 border-b border-[#F1F5F9] flex items-center gap-2 text-xs bg-white">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                          Cc
                        </span>
                        <input
                          type="text"
                          className="flex-1 text-xs text-[#111827] placeholder-[#94A3B8] focus:outline-none"
                          placeholder="Add CC email(s) separated by comma..."
                          value={replyCcEmails}
                          onChange={(e) => setReplyCcEmails(e.target.value)}
                        />
                      </div>
                    )}

                    <div className="p-3.5 space-y-2.5">
                      <textarea
                        autoFocus
                        rows={5}
                        className="w-full text-xs sm:text-sm text-[#111827] placeholder-[#94A3B8] focus:outline-none resize-none leading-relaxed"
                        placeholder={`Write your reply to ${
                          openEmail.fromMe
                            ? openEmail.recipientBankName || openEmail.recipientName
                            : openEmail.senderBankName || openEmail.senderName
                        }...`}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                      />

                      {replyAttachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {replyAttachments.map((att, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-[11px]"
                            >
                              {isImageAttachment(att) ? (
                                <img
                                  src={att.dataUrl}
                                  alt={att.fileName}
                                  className="w-4 h-4 rounded object-cover"
                                />
                              ) : (
                                <Paperclip size={11} />
                              )}
                              <span className="max-w-[140px] truncate font-medium">{att.fileName}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyAttachments((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-[#DC2626]"
                              >
                                <X size={11} />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="px-3.5 py-2.5 border-t border-[#F1F5F9] bg-[#F8FAFC] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#111827] cursor-pointer">
                          <Paperclip size={13} />
                          <span>Attach</span>
                          <input
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleComposeFiles(e, true)}
                          />
                        </label>
                        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                          <Clock size={11} />
                          <span>{formatGmailFullDate(new Date().toISOString())}</span>
                          <Lock size={10} className="ml-1 text-[#059669]" />
                          <span>TLS</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReplyOpen(false)}
                          className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] px-4 py-1.5 text-[12px] font-medium text-[#1D1D1F] transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={sendingReply || !replyBody.trim()}
                          className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-45 text-white text-[12px] font-medium py-1.5 px-4 inline-flex items-center gap-1.5 shadow-sm transition-colors"
                        >
                          {sendingReply ? <Spinner size={13} color="white" /> : <Send size={13} />}
                          <span>Send</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              )}
            </>
          )}
            </div>
          </div>
        </div>
      </div>

      {/* CENTERED ICLOUD MAIL COMPOSE MODAL */}
      {composeOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setComposeOpen(false)}
        >
          <div
            className="w-full max-w-[600px] bg-white rounded-[18px] shadow-[0_24px_64px_rgba(0,0,0,0.22)] border border-black/[0.06] flex flex-col max-h-[88vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleSendCompose} className="flex flex-col flex-1 min-h-0">
              {/* Top Cancel + Title + Paperclip & Circular Send Arrow */}
              <div className="px-5 pt-4 pb-3 border-b border-black/[0.08] space-y-2">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="text-[13px] font-medium text-[#007AFF] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[22px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
                    New Message
                  </h3>
                  <div className="flex items-center gap-3">
                    <label
                      className="w-8 h-8 rounded-full hover:bg-[#007AFF]/10 text-[#007AFF] inline-flex items-center justify-center cursor-pointer transition-colors"
                      title="Attach File"
                    >
                      <Paperclip size={17} />
                      <input
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => handleComposeFiles(e, false)}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={sending || !subject.trim() || !body.trim()}
                      className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-white transition-colors ${
                        subject.trim() && body.trim() && !sending
                          ? 'bg-[#007AFF] hover:bg-[#006BE0]'
                          : 'bg-[#AEAEB2] cursor-not-allowed'
                      }`}
                      title="Send Mail"
                    >
                      {sending ? <Spinner size={14} color="white" /> : <ArrowUp size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Clean Hairline To / Cc / Subject / Body */}
              <div className="flex-1 overflow-y-auto px-5 divide-y divide-black/[0.08]">
                <div className="py-2.5 flex items-start gap-2">
                  <span className="text-[13px] text-[#86868B] pt-1 w-14 flex-shrink-0">
                    To:
                  </span>
                  <div className="flex-1 space-y-1.5 relative">
                    {(() => {
                      const selectedContact =
                        contacts.find((c) => String(c.userId) === String(toRecipientId)) ||
                        contacts[0] ||
                        null
                      return (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setToDropdownOpen((o) => !o)}
                            className="w-full flex items-center justify-between gap-2 rounded-lg bg-[#F5F5F7] hover:bg-[#ECECEE] px-2.5 py-1 text-left text-[13px] transition-colors"
                          >
                            {selectedContact ? (
                              <span className="flex items-center gap-2 min-w-0">
                                <BankLogoBadge
                                  bankName={selectedContact.bankName || selectedContact.displayName}
                                  size={18}
                                />
                                <span className="truncate font-medium text-[#1D1D1F]">
                                  {selectedContact.bankName} — {selectedContact.displayName}
                                </span>
                              </span>
                            ) : (
                              <span className="text-[#86868B]">Select recipient...</span>
                            )}
                            <ChevronDown size={14} className="text-[#86868B] flex-shrink-0" />
                          </button>

                          {toDropdownOpen && contacts.length > 0 && (
                            <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-black/[0.08] rounded-xl shadow-xl max-h-52 overflow-y-auto py-1">
                              {contacts.map((c) => {
                                const isSel = String(c.userId) === String(toRecipientId)
                                return (
                                  <button
                                    key={c.userId}
                                    type="button"
                                    onClick={() => {
                                      setToRecipientId(String(c.userId))
                                      setToCustomEmail('')
                                      setToDropdownOpen(false)
                                    }}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[12px] hover:bg-[#F5F5F7] ${
                                      isSel ? 'bg-[#007AFF]/10 font-semibold' : ''
                                    }`}
                                  >
                                    <BankLogoBadge
                                      bankName={c.bankName || c.displayName}
                                      size={20}
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[#1D1D1F] font-medium truncate">
                                        {c.bankName} — {c.displayName}
                                      </p>
                                      <p className="text-[11px] text-[#86868B] truncate">
                                        {c.email}
                                      </p>
                                    </div>
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })()}
                    <div className="flex items-center gap-2">
                      <input
                        type="email"
                        className="flex-1 text-[12px] text-[#1D1D1F] placeholder-[#86868B] focus:outline-none"
                        placeholder="Or enter recipient email directly..."
                        value={toCustomEmail}
                        onChange={(e) => setToCustomEmail(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowComposeCc((v) => !v)}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                          showComposeCc
                            ? 'bg-[#007AFF] text-white'
                            : 'text-[#007AFF] hover:bg-[#007AFF]/10'
                        }`}
                      >
                        Cc
                      </button>
                    </div>
                  </div>
                </div>

                {showComposeCc && (
                  <div className="py-2.5 flex items-center gap-2">
                    <span className="text-[13px] text-[#86868B] w-14 flex-shrink-0">
                      Cc:
                    </span>
                    <input
                      type="text"
                      className="flex-1 text-[13px] text-[#1D1D1F] placeholder-[#86868B] focus:outline-none"
                      placeholder="cc@bank.local, audit@orbitpay.local..."
                      value={ccEmails}
                      onChange={(e) => setCcEmails(e.target.value)}
                    />
                  </div>
                )}

                <div className="py-2.5 flex items-center gap-2">
                  <span className="text-[13px] text-[#86868B] w-14 flex-shrink-0">
                    Subject:
                  </span>
                  <input
                    type="text"
                    className="flex-1 text-[13px] font-medium text-[#1D1D1F] placeholder-[#86868B] focus:outline-none"
                    placeholder="Subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                  />
                </div>

                <div className="py-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#86868B] mr-1">Quick:</span>
                  {QUICK_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setSubject(tpl.subject)
                        setBody(tpl.body)
                      }}
                      className="rounded-full bg-[#F5F5F7] hover:bg-[#ECECEE] px-2.5 py-1 text-[11px] font-medium text-[#1D1D1F] transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <div className="py-3">
                  <textarea
                    rows={10}
                    className="w-full text-[14px] text-[#1D1D1F] placeholder-[#86868B] focus:outline-none resize-none leading-relaxed"
                    placeholder="Write your message..."
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                  />

                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-3">
                      {attachments.map((att, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 py-1 text-[12px]"
                        >
                          <Paperclip size={12} className="text-[#007AFF]" />
                          <span className="max-w-[160px] truncate font-medium text-[#1D1D1F]">
                            {att.fileName}
                          </span>
                          <span className="text-[#86868B]">({formatBytes(att.sizeBytes)})</span>
                          <button
                            type="button"
                            onClick={() =>
                              setAttachments((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#D70015]"
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IN-APP DELETE CONFIRMATION MODAL */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deletingForever && setConfirmDeleteOpen(false)}
        >
          <div
            className="bg-white rounded-[28px] max-w-sm w-full border border-black/[0.05] shadow-[0_24px_64px_rgba(0,0,0,0.18)] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#FF3B30]/12 text-[#D70015] flex items-center justify-center flex-shrink-0">
                <Trash2 size={18} />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-[#1D1D1F]">Delete Mail Permanently</h3>
                <p className="text-[12px] text-[#6E6E73] mt-1 leading-relaxed">
                  Permanently delete {selectedIds.length} selected mail{selectedIds.length > 1 ? 's' : ''}? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingForever}
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] px-4 py-2 text-[12px] font-medium text-[#1D1D1F] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingForever}
                onClick={executeBulkDeleteForever}
                className="rounded-full bg-[#FF3B30] hover:bg-[#E0352B] text-white px-4 py-2 text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                {deletingForever ? <Spinner size={13} color="white" /> : <Trash2 size={13} />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ATTACHMENT IMAGE PREVIEW MODAL */}
      {previewAttachment && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-[#EAECEF] flex items-center justify-between">
              <span className="text-sm font-bold text-[#111827]">{previewAttachment.fileName}</span>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="p-1.5 rounded-lg hover:bg-[#F1F5F9]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 bg-[#0B1221] flex justify-center max-h-[75vh]">
              <img
                src={previewAttachment.dataUrl}
                alt={previewAttachment.fileName}
                className="max-h-[68vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
