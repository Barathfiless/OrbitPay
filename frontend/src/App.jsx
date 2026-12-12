import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuth } from './store/authStore.jsx'
import LandingPage from './pages/LandingPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import OrbitPaymentsPage from './pages/OrbitPaymentsPage.jsx'
import CustomerDashboard from './pages/CustomerDashboard.jsx'
import BankManagementDashboard from './pages/BankManagementDashboard.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'

export function getRoleHomePath(role) {
  if (role === 'ADMIN') return '/admin'
  if (role === 'BANK_MANAGEMENT') return '/bank'
  return '/customer'
}

function RoleRedirect() {
  const { token, user } = useAuth()
  if (!token) return <Navigate to="/login" replace />
  return <Navigate to={getRoleHomePath(user?.role)} replace />
}

function RoleProtectedRoute({ requiredRole, children }) {
  const { token, user } = useAuth()
  if (!token) {
    return <Navigate to={`/login?role=${requiredRole}`} replace />
  }
  if (user?.role !== requiredRole) {
    return <Navigate to={getRoleHomePath(user?.role)} replace />
  }
  return children
}

function PublicRoute({ children }) {
  const { token, user } = useAuth()
  return token ? <Navigate to={getRoleHomePath(user?.role)} replace /> : children
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3200,
          style: {
            background: 'rgba(255, 255, 255, 0.92)',
            color: '#1d1d1f',
            borderRadius: '14px',
            padding: '12px 16px',
            fontSize: '14px',
            fontWeight: '400',
            fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
            border: '1px solid rgba(0, 0, 0, 0.08)',
            boxShadow: '0 8px 28px rgba(0, 0, 0, 0.12)',
            backdropFilter: 'blur(16px)',
          },
          success: { iconTheme: { primary: '#34c759', secondary: '#FFFFFF' } },
          error: { iconTheme: { primary: '#ff3b30', secondary: '#FFFFFF' } },
        }}
      />
      <Routes>
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />
        <Route
          path="/customer"
          element={
            <RoleProtectedRoute requiredRole="CUSTOMER">
              <CustomerDashboard />
            </RoleProtectedRoute>
          }
        />
        <Route
          path="/bank"
          element={
            <RoleProtectedRoute requiredRole="BANK_MANAGEMENT">
              <BankManagementDashboard />
            </RoleProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <RoleProtectedRoute requiredRole="ADMIN">
              <AdminDashboard />
            </RoleProtectedRoute>
          }
        />
        <Route path="/" element={<LandingPage />} />
        <Route path="/orbit-payments" element={<OrbitPaymentsPage />} />
        <Route path="*" element={<RoleRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
