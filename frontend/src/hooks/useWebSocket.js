// ─────────────────────────────────────────────────────────────────────────────
// hooks/useWebSocket.js
// Backend WebSocket: ws://localhost:8000/ws/queue?token=<access_token>
// Broadcasts frames: { event: "queue", data: QueueSnapshot }
//                    { event: "presence", data: { entries } }
// Auto-reconnects with exponential backoff. Refreshes token on 1008 close.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useCallback } from 'react'
import { useAuthStore } from './useAuth'

// VITE_WS_URL may be absolute (ws://localhost:8000/ws in dev) or a path like
// "/ws" in production, where the site and the API share one domain. A path is
// turned into ws:// or wss:// on the current host so HTTPS pages use wss://.
function resolveWsBase(v) {
  if (!v) return 'ws://localhost:8000/ws'
  if (v.startsWith('/')) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${window.location.host}${v}`
  }
  return v
}
const WS_BASE = resolveWsBase(import.meta.env.VITE_WS_URL)
const BASE_DELAY = 1000
const MAX_DELAY  = 10000

export function useWebSocket(onMessage) {
  const ws      = useRef(null)
  const attempt = useRef(0)
  const timer   = useRef(null)
  const dead    = useRef(false)

  const connect = useCallback(async () => {
    if (dead.current) return
    const token = useAuthStore.getState().accessToken
    if (!token) return

    const socket = new WebSocket(`${WS_BASE}/queue?token=${encodeURIComponent(token)}`)
    ws.current = socket

    socket.onopen = () => {
      attempt.current = 0
    }

    socket.onmessage = e => {
      try {
        const frame = JSON.parse(e.data)
        if (frame?.event) onMessage(frame)
        else if (frame?.counters) onMessage({ event: 'queue', data: frame })
      } catch (_) {}
    }

    socket.onclose = async e => {
      ws.current = null
      if (dead.current) return

      // 1008 = token rejected → try refreshing first
      if (e.code === 1008) {
        const refreshed = await useAuthStore.getState().refresh()
        if (!refreshed) return
      }

      const delay = Math.min(BASE_DELAY * 2 ** attempt.current + Math.random() * 500, MAX_DELAY)
      attempt.current++
      timer.current = setTimeout(connect, delay)
    }

    socket.onerror = () => socket.close()
  }, [onMessage])

  useEffect(() => {
    dead.current = false
    connect()
    return () => {
      dead.current = true
      clearTimeout(timer.current)
      ws.current?.close()
    }
  }, [connect])
}
