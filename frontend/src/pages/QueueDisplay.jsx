// ─────────────────────────────────────────────────────────────────────────────
// QueueDisplay.jsx — Mockup 2 (patient-facing live monitor)
// Uses WebSocket (event: "queue", data: QueueSnapshot) for live updates
// QueueSnapshot.counters[] → each counter has tokens[]
// Token statuses: waiting | called | in_service | served | no_show | declined
// Token priority: routine | urgent | elderly (backend orders urgent/elderly first)
// Needs a staff/admin login (the live feed is per-hospital) — open it on the
// waiting-area screen and sign in once; the session is remembered.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useCallback, useEffect } from 'react'
import api from '../api/axios'
import { useWebSocket } from '../hooks/useWebSocket'

function priorityBadge(token) {
  if (token.priority === 'urgent')  return <span className="badge-urgent">Urgent</span>
  if (token.priority === 'elderly') return <span className="badge-elderly">Elderly / Disabled</span>
  return <span className="badge-routine">Routine</span>
}

export default function QueueDisplay() {
  const [snapshot, setSnapshot] = useState(null)
  const [connected, setConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState(null)

  const onMessage = useCallback(frame => {
    if (frame.event === 'queue') {
      setSnapshot(frame.data)
      setLastUpdate(new Date())
      setConnected(true)
    }
  }, [])

  useWebSocket(onMessage)

  // Initial snapshot (the socket only pushes on changes), plus a slow poll
  // as a safety net in case the socket drops on the display PC.
  useEffect(() => {
    const fetchSnapshot = () => api.get('/queue')
      .then(r => { setSnapshot(r.data); setLastUpdate(new Date()); setConnected(true) })
      .catch(() => setConnected(false))
    fetchSnapshot()
    const id = setInterval(fetchSnapshot, 30000)
    return () => clearInterval(id)
  }, [])

  // Find the token currently being served (called or in_service) across all counters
  const allTokens = snapshot?.counters?.flatMap(c =>
    c.tokens.map(t => ({ ...t, counter_name: c.counter.name }))
  ) || []

  const currentToken = allTokens.find(t => t.status === 'in_service' || t.status === 'called')
  // Same rule as the backend: urgent and elderly/disabled go ahead of
  // routine patients; within each group, first come first served.
  const isRoutine = t => (t.priority || 'routine') === 'routine'
  const waitingTokens = allTokens
    .filter(t => t.status === 'waiting')
    .sort((a, b) => isRoutine(a) - isRoutine(b)
                 || new Date(a.issued_at) - new Date(b.issued_at))
    .slice(0, 8)

  return (
    <div className="row g-4">

      {/* ── Connection status bar ── */}
      <div className="col-12">
        <div className={`alert py-2 small d-flex align-items-center gap-2 mb-0
          ${connected ? 'alert-success' : 'alert-warning'}`}>
          <i className={`bi ${connected ? 'bi-broadcast' : 'bi-wifi-off'}`}/>
          {connected
            ? `Live — last updated ${lastUpdate?.toLocaleTimeString('en-PK') || '...'}`
            : 'Connecting to live queue...'}
        </div>
      </div>

      {/* ── NOW SERVING ── */}
      <div className="col-md-4">
        <div className="card text-center h-100">
          <div className="card-header"><i className="bi bi-broadcast me-1"/>Now Serving</div>
          <div className="card-body d-flex flex-column justify-content-center py-4">
            {currentToken ? (
              <>
                <div className="token-label mb-2">{currentToken.counter_name}</div>
                <div className="token-now mb-2">{currentToken.token_number}</div>
                {currentToken.customer_name && (
                  <div className="text-muted small">
                    <i className="bi bi-person me-1"/>{currentToken.customer_name}
                  </div>
                )}
                <div className="text-muted small mt-1">
                  <i className="bi bi-clock me-1"/>
                  {currentToken.called_at
                    ? `Called at ${new Date(currentToken.called_at).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'})}`
                    : 'In service'}
                </div>
              </>
            ) : (
              <div className="text-muted py-4">
                <i className="bi bi-hourglass display-4 d-block mb-3 opacity-25"/>
                No patient currently being served.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── QUEUE LIST ── */}
      <div className="col-md-8">
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span><i className="bi bi-list-ol me-1"/>Up Next</span>
            <span className="badge bg-light text-dark">{waitingTokens.length} waiting</span>
          </div>
          <div className="card-body p-3">
            {waitingTokens.length > 0 ? waitingTokens.map((t, i) => (
              <div key={t.id} className={`queue-row ${t.priority || 'routine'} d-flex align-items-center`}>
                <div style={{minWidth:130}}>
                  <span className="fw-bold fs-5">{t.token_number}</span>
                </div>
                <div className="flex-grow-1">
                  <div className="fw-semibold">{t.customer_name || 'Patient'}</div>
                  <div className="text-muted small">{t.counter_name}</div>
                </div>
                <div className="me-3">{priorityBadge(t)}</div>
                <div className="text-end" style={{minWidth:70}}>
                  {t.eta_min != null
                    ? <><div className="fw-semibold text-primary">~{Math.round(t.eta_min)} min</div>
                        <div className="text-muted" style={{fontSize:'.75rem'}}>est. wait</div></>
                    : <div className="text-muted small">Position {t.position ?? i+1}</div>
                  }
                </div>
              </div>
            )) : (
              <div className="text-center text-muted py-5">
                <i className="bi bi-check-circle display-4 d-block mb-2 text-success opacity-50"/>
                Queue is currently empty.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Station status ── */}
      <div className="col-12">
        <div className="card">
          <div className="card-header"><i className="bi bi-hdd-rack me-1"/>Imaging Station Status</div>
          <div className="card-body">
            <div className="row g-3">
              {snapshot?.counters?.map(c => (
                <div key={c.counter.id} className="col-md-3 col-6">
                  <div className={`p-3 rounded-3 border text-center
                    ${c.counter.is_active
                      ? 'border-success bg-success bg-opacity-10'
                      : 'border-danger bg-danger bg-opacity-10'}`}>
                    <div className="fw-semibold">{c.counter.name}</div>
                    <div className="small">
                      <i className={`bi bi-circle-fill me-1 ${c.counter.is_active ? 'text-success' : 'text-danger'}`}
                         style={{fontSize:'.6rem'}}/>
                      {c.counter.is_active ? 'Active' : 'Inactive'}
                    </div>
                    <div className="text-muted" style={{fontSize:'.78rem'}}>{c.waiting_count} waiting</div>
                    {(() => {
                      const cur = c.tokens.find(t => t.status === 'in_service' || t.status === 'called')
                      return cur && <div className="fw-bold mt-1">Now: {cur.token_number}</div>
                    })()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
