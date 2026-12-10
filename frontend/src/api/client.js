import axios from 'axios'

const client = axios.create({
  baseURL: '', // uses Vite proxy -> http://localhost:8080
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
})

// Attach per-tab Bearer token from sessionStorage
client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('genpay_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// On 401 (excluding auth attempts), clear per-tab auth and redirect to login
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRequest = error.config?.url?.includes('/api/auth/')
    if (error.response?.status === 401 && !isAuthRequest) {
      sessionStorage.removeItem('genpay_token')
      sessionStorage.removeItem('genpay_user')
      sessionStorage.removeItem('genpay_account')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default client
