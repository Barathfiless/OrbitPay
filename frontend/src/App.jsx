import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuth } from './store/authStore.jsx'
import LoginPage from './pages/LoginPage.jsx'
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
            background: '#02070B',
            color: '#FFFFFF',
            borderRadius: '9999px',
            padding: '10px 18px',
            fontSize: '12px',
            fontWeight: '500',
            fontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
            border: '1px solid rgba(15, 168, 154, 0.45)',
          },
          success: { iconTheme: { primary: '#10B981', secondary: '#FFFFFF' } },
          error: { iconTheme: { primary: '#EF4444', secondary: '#FFFFFF' } },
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
        <Route path="/" element={<RoleRedirect />} />
        <Route path="*" element={<RoleRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
