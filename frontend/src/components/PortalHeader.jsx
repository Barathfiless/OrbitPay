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

  return (
    <header
      className={`sticky top-0 z-40 text-white border-b border-white/10 ${isAdmin ? 'ios-liquid-dark' : 'bg-[#02070B]'
        }`}
    >
      <div className="w-full h-16 px-4 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {!isAdmin && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="lg:hidden p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
              aria-label="Toggle navigation"
            >
              <Menu size={20} />
            </button>
          )}

          {isAdmin && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="p-1.5 rounded-lg text-white/80 hover:text-[#E5C16C] hover:bg-white/10 flex items-center justify-center transition-colors"
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
            </button>
          )}

          {(isAdmin || isBankManagement) && onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh Portal Data"
              aria-label="Refresh Portal Data"
              className={`p-1.5 flex items-center justify-center transition-colors ${
                isAdmin
                  ? 'text-[#E5C16C] hover:text-white'
                  : 'text-[#2DD4BF] hover:text-white'
              }`}
            >
              <RotateCw size={17} className={refreshing ? 'animate-spin' : ''} />
            </button>
          )}

          {isAdmin || isBankManagement ? (
            <span className="text-lg font-bold tracking-[0.14em] text-[#F8FAFC] select-none">
              ORBITPAY
            </span>
          ) : (
            <>
              <OrbitLogo light />
              <span className="h-5 w-px bg-white/15 hidden sm:inline-block" />
              <span className="hidden sm:inline-flex items-center rounded-full bg-[#0FA89A]/15 text-[#2DD4BF] border border-[#0FA89A]/30 px-3.5 py-1 text-xs font-semibold">
                {roleLabel}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white tabular-nums border ${isAdmin
              ? 'bg-white/15 border-white/25'
              : 'bg-white/10 border-white/15'
              }`}
            title="Live network latency"
          >
            <Wifi
              size={14}
              className={
                latencyMs === null
                  ? 'text-white/60'
                  : latencyMs <= 80
                    ? 'text-[#18C95B]'
                    : 'text-[#FACC15]'
              }
            />
            <span>{latencyMs !== null ? `${latencyMs}ms` : '--ms'}</span>
          </div>

          <div className="text-right hidden sm:block leading-tight">
            <p className="text-sm font-medium text-white">
              {user?.displayName}
            </p>
            <p className="text-xs text-white/65">
              {user?.email}
            </p>
          </div>

          <NotificationBell />

          {!isAdmin && (
            <button
              onClick={logout}
              className="btn-primary py-2 px-5 text-sm"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
