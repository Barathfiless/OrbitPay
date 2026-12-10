import { createContext, useContext, useReducer, useEffect } from 'react'

const AuthContext = createContext(null)

// Clean up any legacy shared localStorage keys so each tab has an isolated session
try {
  localStorage.removeItem('genpay_token')
  localStorage.removeItem('genpay_user')
  localStorage.removeItem('genpay_account')
} catch {}

function readSessionJson(key) {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const initialState = {
  token: sessionStorage.getItem('genpay_token') || null,
  user: readSessionJson('genpay_user'),
  account: readSessionJson('genpay_account'),
  loading: false,
}

function authReducer(state, action) {
  switch (action.type) {
    case 'LOGIN':
      return {
        ...state,
        token: action.payload.token,
        user: action.payload.user,
        account: action.payload.account || null,
        loading: false,
      }
    case 'LOGOUT':
      return {
        token: null,
        user: null,
        account: null,
        loading: false,
      }
    case 'SET_LOADING':
      return { ...state, loading: action.payload }
    default:
      return state
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialState)

  useEffect(() => {
    if (state.token && state.user) {
      sessionStorage.setItem('genpay_token', state.token)
      sessionStorage.setItem('genpay_user', JSON.stringify(state.user))
      if (state.account) {
        sessionStorage.setItem('genpay_account', JSON.stringify(state.account))
      } else {
        sessionStorage.removeItem('genpay_account')
      }
    } else {
      sessionStorage.removeItem('genpay_token')
      sessionStorage.removeItem('genpay_user')
      sessionStorage.removeItem('genpay_account')
    }
  }, [state.token, state.user, state.account])

  const login = (payload) => dispatch({ type: 'LOGIN', payload })
  const logout = () => dispatch({ type: 'LOGOUT' })
  const setLoading = (val) => dispatch({ type: 'SET_LOADING', payload: val })

  return (
    <AuthContext.Provider value={{ ...state, login, logout, setLoading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
