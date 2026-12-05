// ─────────────────────────────────────────────────────────────────────────────
// hooks/useAuth.js
// Zustand auth store — mirrors exactly what the backend expects:
//   POST /api/v1/auth/login  { institution_code, email, password }
//   POST /api/v1/auth/refresh { refresh_token }
//   GET  /api/v1/auth/me
// Tokens stored in localStorage (persisted across page reloads)
// ─────────────────────────────────────────────────────────────────────────────
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      accessToken:     null,
      refreshToken:    null,
      user:            null,
      institutionCode: null,

      // ── Login ───────────────────────────────────────────────────────────────
      login: async (institutionCode, email, password) => {
        const res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            institution_code: institutionCode.trim().toUpperCase(),
            email,
            password
          })
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(body.detail || 'Login failed')

        set({
          accessToken:     body.access_token,
          refreshToken:    body.refresh_token,
          institutionCode: institutionCode.trim().toUpperCase()
        })

        // Immediately fetch the user profile so we have role + name
        const me = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${body.access_token}` }
        })
        let user = null
        if (me.ok) {
          user = await me.json()
          set({ user })
        }
        return user  // ← callers get the user directly, no need for a second hook call
      },

      // ── Silent token refresh ─────────────────────────────────────────────────
      refresh: async () => {
        const refreshToken = get().refreshToken
        if (!refreshToken) return false
        try {
          const res = await fetch(`${API_BASE}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: refreshToken })
          })
          if (!res.ok) { get().clearSession(); return false }
          const body = await res.json()
          set({ accessToken: body.access_token, refreshToken: body.refresh_token })
          return true
        } catch { return false }
      },

      // ── Verify institution code before login form ─────────────────────────────
      verifyInstitution: async (code) => {
        const res = await fetch(`${API_BASE}/auth/institution/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: code.trim().toUpperCase() })
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(body.detail || 'Institution not found')
        return body  // { code, name, type, is_active }
      },

      // ── Logout ───────────────────────────────────────────────────────────────
      logout: () => get().clearSession(),

      clearSession: () => set({
        accessToken: null, refreshToken: null, user: null, institutionCode: null
      }),

      setUser: (user) => set({ user }),
    }),
    {
      name: 'polyclinic-auth',
      partialize: s => ({
        accessToken:     s.accessToken,
        refreshToken:    s.refreshToken,
        user:            s.user,
        institutionCode: s.institutionCode
      })
    }
  )
)

// ── React hook for components ─────────────────────────────────────────────────
import { createContext, useContext, useEffect, useState } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const store = useAuthStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // If we have a token on load, verify it is still valid
    if (store.accessToken) {
      fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${store.accessToken}` }
      })
        .then(r => r.ok ? r.json() : null)
        .then(user => {
          if (user) store.setUser(user)
          else store.clearSession()
        })
        .catch(() => {})
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])  // eslint-disable-line

  return (
    <AuthContext.Provider value={{ ...store, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
