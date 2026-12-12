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
  const isCustomer = !isAdmin && !isBankManagement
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
      className={`sticky top-0 z-40 border-b ${
        isCustomer
          ? 'bg-white/85 backdrop-blur-xl text-[#1D1D1F] border-black/[0.06]'
          : isAdmin
          ? 'ios-liquid-dark text-white border-white/10'
          : 'bg-[#02070B] text-white border-white/10'
      }`}
    >
      <div className="w-full h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {isBankManagement && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="lg:hidden p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
              aria-label="Toggle navigation"
            >
              <Menu size={20} />
            </button>
          )}

          {(isAdmin || isCustomer) && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className={`flex items-center justify-center transition-colors ${
                isCustomer
                  ? 'w-9 h-9 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F]'
                  : 'p-1.5 rounded-lg text-white/80 hover:text-[#E5C16C] hover:bg-white/10'
              }`}
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {isCustomer ? (
                <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  {sidebarOpen ? (
                    <ChevronLeft size={14} strokeWidth={2.2} />
                  ) : (
                    <ChevronRight size={14} strokeWidth={2.2} />
                  )}
                </span>
              ) : sidebarOpen ? (
                <ChevronLeft size={18} />
              ) : (
                <ChevronRight size={18} />
              )}
            </button>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh Portal Data"
              aria-label="Refresh Portal Data"
              className={`flex items-center justify-center transition-colors ${
                isCustomer
                  ? 'w-9 h-9 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F]'
                  : isAdmin
                  ? 'p-1.5 text-[#E5C16C] hover:text-white'
                  : 'p-1.5 text-[#2DD4BF] hover:text-white'
              }`}
            >
              {isCustomer ? (
                <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 flex items-center justify-center">
                  <RotateCw
                    size={13}
                    strokeWidth={2.2}
                    className={refreshing ? 'animate-spin' : ''}
                  />
                </span>
              ) : (
                <RotateCw size={17} className={refreshing ? 'animate-spin' : ''} />
              )}
            </button>
          )}

          {isAdmin || isBankManagement ? (
            <span className="text-lg font-bold tracking-[0.14em] text-[#F8FAFC] select-none">
              ORBITPAY
            </span>
          ) : (
            <div className="flex items-center gap-2.5">
              <OrbitLogo light={false} />
              <span className="hidden sm:inline-flex items-center rounded-full bg-[#F5F5F7] text-[#6E6E73] border border-black/[0.06] px-2.5 py-0.5 text-[11px] font-medium">
                {roleLabel}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tabular-nums border ${
              isCustomer
                ? 'bg-[#F5F5F7] text-[#1D1D1F] border-black/[0.06]'
                : isAdmin
                ? 'bg-white/15 text-white border-white/25'
                : 'bg-white/10 text-white border-white/15'
            }`}
            title="Live network latency"
          >
            <Wifi
              size={13}
              className={
                latencyMs === null
                  ? isCustomer
                    ? 'text-[#86868B]'
                    : 'text-white/60'
                  : latencyMs <= 80
                    ? 'text-[#18C95B]'
                    : 'text-[#FACC15]'
              }
            />
            <span>{latencyMs !== null ? `${latencyMs}ms` : '--ms'}</span>
          </div>

          {isCustomer ? (
            <div className="hidden sm:flex items-center gap-2 rounded-full bg-[#F5F5F7] border border-black/[0.06] pl-1.5 pr-3 py-1">
              <span className="w-6 h-6 rounded-full bg-[#0071E3] text-white text-[10px] font-bold flex items-center justify-center uppercase">
                {(user?.displayName || 'U').slice(0, 2)}
              </span>
              <span className="text-xs font-semibold text-[#1D1D1F] truncate max-w-[140px]">
                {user?.displayName}
              </span>
              <span className="text-[11px] text-[#6E6E73] truncate max-w-[150px] hidden lg:inline">
                • {user?.email}
              </span>
            </div>
          ) : (
            <div className="text-right hidden sm:block leading-tight">
              <p className="text-sm font-medium text-white">
                {user?.displayName}
              </p>
              <p className="text-xs text-white/65">
                {user?.email}
              </p>
            </div>
          )}

          <NotificationBell appleLight={isCustomer} />

          {!isAdmin && (
            <button
              onClick={logout}
              className={
                isCustomer
                  ? 'text-xs font-semibold text-[#1D1D1F] bg-[#ECECEE] hover:bg-[#E2E2E7] pr-3.5 pl-1.5 py-1.5 rounded-full transition-colors inline-flex items-center gap-2'
                  : 'btn-primary py-2 px-5 text-sm'
              }
            >
              {isCustomer ? (
                <span className="w-6 h-6 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                  <LogOut size={12} strokeWidth={2.2} />
                </span>
              ) : (
                <LogOut size={14} />
              )}
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
