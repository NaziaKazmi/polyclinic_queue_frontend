// ─────────────────────────────────────────────────────────────────────────────
// api/axios.js
// All requests go to http://localhost:8000/api/v1
// Auth: Bearer token in Authorization header (stored in localStorage via Zustand)
// Token refresh is handled silently on every 401
// ─────────────────────────────────────────────────────────────────────────────
import axios from 'axios'
import { useAuthStore } from '../hooks/useAuth'

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

const api = axios.create({ baseURL: API_BASE })

// ── Attach Bearer token to every request ─────────────────────────────────────
api.interceptors.request.use(config => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ── One shared in-flight refresh promise — prevents token rotation race ───────
let refreshPromise = null

api.interceptors.response.use(
  res => res,
  async err => {
    const original = err.config
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true
      if (!refreshPromise) {
        refreshPromise = useAuthStore.getState().refresh().finally(() => {
          refreshPromise = null
        })
      }
      const refreshed = await refreshPromise
      if (refreshed) {
        const token = useAuthStore.getState().accessToken
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      }
      // Refresh failed — clear session and redirect
      useAuthStore.getState().clearSession()
      window.location.href = '/login'
      return Promise.reject(err)
    }

    if (err.response?.status === 403) {
      const msg = err.response.data?.detail || 'Access denied'
      if (msg.toLowerCase().includes('inactive') || msg.toLowerCase().includes('blocked')) {
        useAuthStore.getState().clearSession()
        window.location.href = '/login?reason=blocked'
      }
    }

    return Promise.reject(err)
  }
)

export default api
