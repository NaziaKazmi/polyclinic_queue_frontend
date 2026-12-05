// ─────────────────────────────────────────────────────────────────────────────
// Technician.jsx — Staff Workspace (Mockup 4)
// GET  /api/v1/staff/workspace
// POST /api/v1/tokens/{id}/call
// POST /api/v1/tokens/{id}/start
// POST /api/v1/tokens/{id}/complete
// POST /api/v1/tokens/{id}/no-show
// POST /api/v1/tokens/{id}/decline   { reason }
// PATCH /api/v1/staff/status         { work_status: available | on_break | off_duty }
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from 'react'
import api from '../api/axios'
import { useWebSocket } from '../hooks/useWebSocket'

const PRIORITY_BADGE = {
  urgent:  <span className="badge bg-danger">Urgent</span>,
  elderly: <span className="badge bg-warning text-dark">Elderly / Disabled</span>,
  routine: <span className="badge bg-light text-dark border">Routine</span>,
}

const STATUS_MAP = {
  waiting:    { label:'Waiting',    cls:'secondary' },
  called:     { label:'Called',     cls:'primary'   },
  in_service: { label:'In Service', cls:'success'   },
  served:     { label:'Served',     cls:'info'      },
  no_show:    { label:'No Show',    cls:'warning'   },
  declined:   { label:'Declined',   cls:'danger'    },
}

export default function Technician() {
  const [workspace, setWorkspace]   = useState(null)
  const [loading,   setLoading]     = useState(true)
  const [decline,   setDecline]     = useState({ show:false, tokenId:null, reason:'' })
  const [actionMsg, setActionMsg]   = useState('')
  const [loadError, setLoadError]   = useState('')

  const load = () => {
    const tz = -new Date().getTimezoneOffset()
    api.get(`/staff/workspace?tz_offset_minutes=${tz}`)
      .then(r => { setWorkspace(r.data); setLoadError('') })
      .catch(err => setLoadError(
        err.response?.status === 404
          ? 'This login is not linked to a staff (personnel) record. Admin accounts do not have a technician workspace. Create a staff member with a login under Users, then sign in as them.'
          : 'Could not load the workspace. Check that the server is running.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const onMessage = useCallback(frame => {
    if (frame.event === 'queue') load()
  }, [])
  useWebSocket(onMessage)

  const action = async (path, body) => {
    try {
      await (body ? api.post(path, body) : api.post(path))
      setActionMsg('Done'); setTimeout(() => setActionMsg(''), 2000)
      load()
    } catch (err) {
      alert(err.response?.data?.detail || 'Action failed')
    }
  }

  const setStatus = async (status) => {
    try { await api.patch('/staff/status', { work_status: status }); load() }
    catch (err) { alert(err.response?.data?.detail || 'Failed') }
  }

  if (loading) return <div className="text-center py-5"><div className="spinner-border text-primary"/></div>
  if (!workspace) return <div className="alert alert-warning">{loadError || 'No staff workspace found. Ask your admin to link your account to a personnel record.'}</div>

  const ws = workspace
  const queue = ws.queue?.tokens || []
  const calledToken = queue.find(t => t.status === 'called' || t.status === 'in_service')
  const waitingTokens = queue.filter(t => t.status === 'waiting')

  return (
    <div>
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <h4 className="mb-0 fw-bold">
            <i className="bi bi-clipboard2-pulse me-2 text-primary"/>
            {ws.counter ? ws.counter.name : 'No Counter Assigned'} — Queue
          </h4>
          <div className="text-muted small">{ws.name}{ws.title ? ` · ${ws.title}` : ''}</div>
        </div>
        <div className="d-flex gap-2 align-items-center">
          {actionMsg && <span className="badge bg-success fs-6">{actionMsg}</span>}
          <span className="badge bg-primary fs-6">{waitingTokens.length} waiting</span>
          <select className="form-select form-select-sm" style={{width:'auto'}}
            value={ws.work_status} onChange={e => setStatus(e.target.value)}>
            <option value="available">Available</option>
            <option value="on_break">On Break</option>
            <option value="off_duty">Off Duty</option>
          </select>
        </div>
      </div>

      {/* Priority alert */}
      {waitingTokens.some(t => t.priority === 'urgent' || t.priority === 'elderly') && (
        <div className="alert-priority d-flex gap-3 p-3 mb-4 rounded">
          <i className="bi bi-exclamation-triangle-fill fs-4 mt-1"/>
          <div>
            <div className="fw-semibold">Priority patients waiting</div>
            <div>
              {waitingTokens.filter(t => t.priority !== 'routine')
                .map(t => `${t.token_number} (${t.priority === 'urgent' ? 'Urgent' : 'Elderly/Disabled'})`)
                .join(', ')}
            </div>
          </div>
        </div>
      )}

      {/* Queue table */}
      <div className="card mb-4">
        <div className="card-header"><i className="bi bi-list-check me-1"/>Patient Queue</div>
        <div className="card-body p-0">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>Token</th><th>Patient</th><th>Priority</th><th>Status</th><th>Est. Wait</th><th>Arrived</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {queue.length > 0 ? queue.map(t => {
                const st = STATUS_MAP[t.status] || { label: t.status, cls:'secondary' }
                return (
                  <tr key={t.id}
                    className={t.status==='called'?'table-primary':t.status==='in_service'?'table-success':''}>
                    <td className="fw-bold fs-5">{t.token_number}</td>
                    <td>{t.customer_name || '—'}</td>
                    <td>{PRIORITY_BADGE[t.priority] || PRIORITY_BADGE.routine}</td>
                    <td><span className={`badge bg-${st.cls}`}>{st.label}</span></td>
                    <td className="text-primary fw-semibold">
                      {t.status === 'waiting' && t.eta_min != null ? `~${Math.round(t.eta_min)} min` : '—'}
                    </td>
                    <td className="text-muted small">
                      {t.issued_at ? new Date(t.issued_at).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'}) : '—'}
                    </td>
                    <td>
                      <div className="d-flex gap-1 flex-wrap">
                        {t.status === 'waiting' && (
                          <button className="btn btn-sm btn-outline-primary"
                            onClick={() => action(`/tokens/${t.id}/call`)}>
                            <i className="bi bi-megaphone me-1"/>Call
                          </button>
                        )}
                        {t.status === 'called' && (
                          <button className="btn btn-sm btn-outline-success"
                            onClick={() => action(`/tokens/${t.id}/start`)}>
                            <i className="bi bi-play-circle me-1"/>Start
                          </button>
                        )}
                        {t.status === 'in_service' && (
                          <button className="btn btn-sm btn-success"
                            onClick={() => action(`/tokens/${t.id}/complete`)}>
                            <i className="bi bi-check-circle me-1"/>Complete
                          </button>
                        )}
                        {['waiting','called'].includes(t.status) && (
                          <button className="btn btn-sm btn-outline-warning"
                            onClick={() => action(`/tokens/${t.id}/no-show`)}>
                            No Show
                          </button>
                        )}
                        {['waiting','called'].includes(t.status) && (
                          <button className="btn btn-sm btn-outline-danger"
                            onClick={() => setDecline({show:true, tokenId:t.id, reason:''})}>
                            Decline
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              }) : (
                <tr><td colSpan={7} className="text-center text-muted py-4">
                  <i className="bi bi-check-circle text-success me-2"/>Queue is clear
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Today's stats */}
      {ws.today && (
        <div className="row g-3">
          {[
            { val: ws.today.served_by_me,    lbl:'Served Today',   cls:'success' },
            { val: ws.today.no_shows_by_me,  lbl:'No Shows',       cls:'warning' },
            { val: ws.today.declined_by_me,  lbl:'Declined',       cls:'danger'  },
            { val: ws.today.avg_service_min != null ? `${Math.round(ws.today.avg_service_min * 10) / 10} min` : '—',
                                              lbl:'Avg Service',    cls:''        },
          ].map((m,i) => (
            <div key={i} className="col-6 col-md-3">
              <div className={`metric-card ${m.cls}`}>
                <div className="metric-val">{m.val}</div>
                <div className="metric-lbl">{m.lbl}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Decline modal */}
      {decline.show && (
        <div className="modal d-block" style={{background:'rgba(0,0,0,.5)'}}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header bg-primary text-white">
                <h5 className="modal-title">Decline Token</h5>
                <button className="btn-close btn-close-white"
                  onClick={() => setDecline({show:false,tokenId:null,reason:''})}/>
              </div>
              <div className="modal-body">
                <label className="form-label fw-semibold">Reason <span className="text-danger">*</span></label>
                <textarea className="form-control" rows={3} required
                  value={decline.reason}
                  onChange={e => setDecline(d => ({...d, reason:e.target.value}))}
                  placeholder="State the reason for declining this token..."/>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary"
                  onClick={() => setDecline({show:false,tokenId:null,reason:''})}>Cancel</button>
                <button className="btn btn-danger"
                  onClick={() => {
                    if (!decline.reason.trim()) return
                    action(`/tokens/${decline.tokenId}/decline`, { reason: decline.reason.trim() })
                    setDecline({show:false,tokenId:null,reason:''})
                  }}>Decline</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
