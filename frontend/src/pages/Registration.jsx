// ─────────────────────────────────────────────────────────────────────────────
// Registration.jsx — Mockup 1
// Issues a token via POST /api/v1/tokens
//   { counter_id, customer_name, customer_phone, cnic, referral_source, priority }
//   priority: routine | urgent | elderly  (backend moves urgent/elderly ahead)
// Also calls GET /api/v1/counters to list available imaging stations
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import api from '../api/axios'

const EMPTY_FORM = { counter_id:'', customer_name:'', customer_phone:'', cnic:'', referral_source:'', priority:'routine' }

export default function Registration() {
  const [counters,   setCounters]   = useState([])
  const [form,       setForm]       = useState(EMPTY_FORM)
  const [result,     setResult]     = useState(null)  // token issued
  const [stats,      setStats]      = useState({ total:0, waiting:0 })
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState('')

  // Load counters (imaging stations) on mount
  useEffect(() => {
    api.get('/counters').then(r => setCounters(r.data)).catch(() => {})
    loadStats()
  }, [])

  const loadStats = () => {
    // Local midnight, so "today" matches the hospital's day, not UTC's
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0)
    Promise.all([
      api.get('/queue'),
      api.get(`/tokens?limit=1&issued_from=${encodeURIComponent(midnight.toISOString())}`),
    ]).then(([q, t]) => {
      let waiting = 0
      q.data.counters?.forEach(c => { waiting += c.waiting_count })
      setStats({ total: t.data.total, waiting })
    }).catch(() => {})
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setError(''); setLoading(true); setResult(null)
    try {
      const payload = {
        counter_id:      parseInt(form.counter_id),
        customer_name:   form.customer_name.trim() || null,
        customer_phone:  form.customer_phone.trim() || null,
        cnic:            form.cnic.trim() || null,
        referral_source: form.referral_source || null,
        priority:        form.priority,          // routine | urgent | elderly
      }
      const res = await api.post('/tokens', payload)
      setResult({ ...res.data, counter_id: payload.counter_id })
      setForm(f => ({ ...EMPTY_FORM, counter_id: f.counter_id }))
      loadStats()
    } catch (err) {
      const d = err.response?.data?.detail
      setError(typeof d === 'string' ? d : 'Failed to register patient')
    } finally { setLoading(false) }
  }

  const counter = counters.find(c => c.id === (result?.counter_id ?? parseInt(form.counter_id)))

  return (
    <div className="row g-4">

      {/* ── LEFT: form ── */}
      <div className="col-lg-7">
        <div className="card h-100">
          <div className="card-header d-flex align-items-center gap-2">
            <i className="bi bi-person-plus-fill"/>
            Patient Registration &amp; Token Generation
          </div>
          <div className="card-body p-4">
            {error && <div className="alert alert-danger py-2 small">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Patient Name</label>
                  <input className="form-control" placeholder="Full name (optional)"
                    value={form.customer_name}
                    onChange={e => setForm(f => ({...f, customer_name: e.target.value}))}/>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Contact / WhatsApp</label>
                  <div className="input-group">
                    <span className="input-group-text"><i className="bi bi-whatsapp text-success"/></span>
                    <input className="form-control" placeholder="03XX-XXXXXXX"
                      value={form.customer_phone}
                      onChange={e => setForm(f => ({...f, customer_phone: e.target.value}))}/>
                  </div>
                  <div className="form-text">WhatsApp notification will be sent here.</div>
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-8">
                  <label className="form-label fw-semibold">Imaging Station (Counter) <span className="text-danger">*</span></label>
                  <select className="form-select" required value={form.counter_id}
                    onChange={e => setForm(f => ({...f, counter_id: e.target.value}))}>
                    <option value="">Select imaging station</option>
                    {counters.filter(c => c.is_active).map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}{c.type ? ` — ${c.type}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Priority</label>
                  <select className="form-select" value={form.priority}
                    onChange={e => setForm(f => ({...f, priority: e.target.value}))}>
                    <option value="routine">Routine</option>
                    <option value="urgent">Urgent (Emergency)</option>
                    <option value="elderly">Elderly / Disabled</option>
                  </select>
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">CNIC</label>
                  <input className="form-control" placeholder="XXXXX-XXXXXXX-X (optional)"
                    value={form.cnic}
                    onChange={e => setForm(f => ({...f, cnic: e.target.value}))}/>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Referred From</label>
                  <select className="form-select" value={form.referral_source}
                    onChange={e => setForm(f => ({...f, referral_source: e.target.value}))}>
                    <option value="">Not specified</option>
                    <option value="opd">OPD</option>
                    <option value="emergency">Emergency</option>
                    <option value="ward">Ward</option>
                  </select>
                </div>
              </div>

              {/* Priority indicator */}
              <div className={`alert py-2 mb-4 small d-flex align-items-center gap-2
                ${form.priority==='urgent'  ? 'alert-danger'  :
                  form.priority==='elderly' ? 'alert-warning' : 'alert-success'}`}>
                <i className={`bi ${form.priority==='urgent'  ? 'bi-exclamation-triangle-fill' :
                                    form.priority==='elderly' ? 'bi-person-fill' :
                                    'bi-check-circle-fill'}`}/>
                {form.priority==='urgent'  ? 'Emergency — patient will be placed at the front of the queue' :
                 form.priority==='elderly' ? 'Elderly / Disabled — patient will be placed at the front of the queue' :
                 'Routine patient — standard queue order'}
              </div>

              <button type="submit" className="btn btn-poli w-100 py-2 fw-semibold fs-5" disabled={loading}>
                <i className="bi bi-ticket-perforated me-2"/>
                {loading ? 'Registering...' : 'Register & Generate Token'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* ── RIGHT: result + stats ── */}
      <div className="col-lg-5">
        {result ? (
          <div className="card mb-4">
            <div className="card-body p-4 text-center">
              <div className="token-label mb-1">Token Generated</div>
              <div className="token-now mb-2">{result.token_number}</div>
              <span className="badge bg-secondary mb-1">{counter?.name || 'Counter'}</span>
              {result.priority !== 'routine' && (
                <span className={`badge ms-1 mb-1 ${result.priority === 'urgent' ? 'bg-danger' : 'bg-warning text-dark'}`}>
                  {result.priority === 'urgent' ? 'Urgent' : 'Elderly / Disabled'}
                </span>
              )}
              {result.position != null && (
                <div className="text-muted small mt-1">Position in queue: {result.position}</div>
              )}
              {result.eta_min != null && (
                <>
                  <hr/>
                  <div className="token-label mb-1">AI Predicted Wait</div>
                  <div style={{fontSize:'2.5rem',fontWeight:700,color:'#e67e22'}}>
                    ~{Math.round(result.eta_min)} min
                  </div>
                </>
              )}
              {result.customer_phone && (
                <>
                  <hr/>
                  <div className="d-flex align-items-center justify-content-center gap-2 text-success small">
                    <i className="bi bi-whatsapp fs-5"/>
                    WhatsApp updates will go to {result.customer_phone}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="card mb-4">
            <div className="card-body p-4 text-center text-muted py-5">
              <i className="bi bi-ticket-perforated display-4 d-block mb-3 opacity-25"/>
              Token and AI wait estimate will appear here after registration.
            </div>
          </div>
        )}

        <div className="card">
          <div className="card-header d-flex align-items-center gap-2">
            <i className="bi bi-calendar-check"/> Today's Summary
          </div>
          <div className="card-body p-3">
            <div className="row g-2 text-center">
              <div className="col-6"><div className="metric-card p-2">
                <div className="metric-val fs-3">{stats.total}</div>
                <div className="metric-lbl">Registered Today</div>
              </div></div>
              <div className="col-6"><div className="metric-card warning p-2">
                <div className="metric-val fs-3">{stats.waiting}</div>
                <div className="metric-lbl">Currently Waiting</div>
              </div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
