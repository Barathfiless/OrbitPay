import { useState, useEffect } from 'react'
import { LogOut, Menu, Wifi, RotateCw, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuth } from '../store/authStore.jsx'
import { OrbitLogo } from './MsciNetworkMesh.jsx'
import NotificationBell from './NotificationBell.jsx'

const ROLE_LABELS = {
  CUSTOMER: 'Customer',
  BANK_MANAGEMENT: 'Bank Management',
  ADMIN: 'Super Admin',
}

export default function PortalHeader({
  onToggleSidebar,
  sidebarOpen = true,
  onRefresh,
  refreshing = false,
}) {
  const { user, logout } = useAuth()
  const roleKey = user?.role || 'CUSTOMER'
  const roleLabel = ROLE_LABELS[roleKey] || 'Customer'
  const isAdmin = roleKey === 'ADMIN'
  const isBankManagement = roleKey === 'BANK_MANAGEMENT'
  const [latencyMs, setLatencyMs] = useState(null)

  useEffect(() => {
    let active = true
    const measurePing = async () => {
      const start = performance.now()
      try {
        await fetch('/actuator/health', { method: 'GET', cache: 'no-store' })
        const elapsed = Math.max(1, Math.round(performance.now() - start))
        if (active) setLatencyMs(elapsed)
      } catch {
        const navRtt = typeof navigator !== 'undefined' ? navigator.connection?.rtt : null
        if (active) setLatencyMs(navRtt && navRtt > 0 ? navRtt : null)
      }
    }
    measurePing()
    const id = setInterval(measurePing, 10000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [])

  const iconButton =
    'w-8 h-8 rounded-full text-[#1d1d1f] hover:bg-black/[0.06] inline-flex items-center justify-center transition-colors'

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl text-[#1d1d1f] border-b border-black/[0.08]">
      <div className="w-full h-12 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className={`${iconButton} ${isBankManagement ? 'lg:hidden' : ''}`}
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            >
              {isBankManagement ? (
                <Menu size={18} strokeWidth={1.75} />
              ) : sidebarOpen ? (
                <ChevronLeft size={18} strokeWidth={1.75} />
              ) : (
                <ChevronRight size={18} strokeWidth={1.75} />
              )}
            </button>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh"
              aria-label="Refresh"
              className={iconButton}
            >
              <RotateCw size={16} strokeWidth={1.75} className={refreshing ? 'animate-spin' : ''} />
            </button>
          )}

          <OrbitLogo light={false} />
          <span className="hidden md:inline text-[12px] text-[#6e6e73]">{roleLabel}</span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div
            className="hidden md:inline-flex items-center gap-1.5 text-[12px] text-[#6e6e73] tabular-nums"
            title="Live network latency"
          >
            <Wifi
              size={13}
              strokeWidth={1.75}
              className={
                latencyMs === null ? 'text-[#86868b]' : latencyMs <= 80 ? 'text-[#34c759]' : 'text-[#ff9f0a]'
              }
            />
            <span>{latencyMs !== null ? `${latencyMs} ms` : '—'}</span>
          </div>

          <div className="hidden sm:block text-right leading-tight">
            <p className="text-[12px] text-[#1d1d1f] truncate max-w-[160px]">{user?.displayName}</p>
            <p className="text-[11px] text-[#86868b] truncate max-w-[180px]">{user?.email}</p>
          </div>

          <NotificationBell appleLight />

          {!isAdmin && (
            <button
              onClick={logout}
              className="text-[12px] text-[#0066cc] hover:underline inline-flex items-center gap-1"
            >
              <LogOut size={13} strokeWidth={1.75} />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
