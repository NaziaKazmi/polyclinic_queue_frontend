// GET /api/v1/overview/admin?tz_offset_minutes=300  (PKT = UTC+5)
//     → { live:{waiting,called,in_service}, today:{issued,served,no_shows,declined,avg_wait_min},
//         counters:[{counter_id,waiting_count,current_token_number,...}], staff:[...], hourly:[...] }
// GET /api/v1/counters
// GET /api/v1/predictions/wait?counter_id=N  → AI wait estimate per station (Module 2)
// WebSocket for live updates
import { useState, useEffect, useCallback } from 'react'
import { Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js'
import api from '../api/axios'
import { useWebSocket } from '../hooks/useWebSocket'
ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const TZ = -new Date().getTimezoneOffset()  // PKT = 300

export default function AdminDashboard() {
  const [overview,  setOverview]  = useState(null)
  const [counters,  setCounters]  = useState([])
  const [preds,     setPreds]     = useState({})   // counter_id → prediction
  const [loading,   setLoading]   = useState(true)

  const load = () => {
    Promise.all([
      api.get(`/overview/admin?tz_offset_minutes=${TZ}`),
      api.get('/counters'),
    ]).then(([ov, ct]) => {
      setOverview(ov.data)
      setCounters(ct.data)
      // AI wait-time prediction for every active station
      Promise.all(ct.data.filter(c => c.is_active).map(c =>
        api.get(`/predictions/wait?counter_id=${c.id}`).then(r => r.data).catch(() => null)
      )).then(list => {
        const m = {}
        list.filter(Boolean).forEach(p => { m[p.counter_id] = p })
        setPreds(m)
      })
    }).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const onMessage = useCallback(frame => {
    if (frame.event === 'queue') load()
  }, [])
  useWebSocket(onMessage)

  if (loading) return <div className="text-center py-5"><div className="spinner-border text-primary"/></div>

  const ov    = overview || {}
  const live  = ov.live  || {}
  const today = ov.today || {}

  // Per-station live info from the overview
  const liveWaiting = {}, nowServing = {}
  ;(ov.counters || []).forEach(c => {
    liveWaiting[c.counter_id] = c.waiting_count
    nowServing[c.counter_id]  = c.current_token_number
  })

  // Predicted wait chart: one bar per active station
  const activeCounters = counters.filter(c => c.is_active)
  const predData   = activeCounters.map(c => preds[c.id]?.estimated_wait_min ?? 0)
  const mlData     = activeCounters.map(c => preds[c.id]?.ml_estimate_min ?? null)
  const predColors = predData.map(v => v > 45 ? '#e74c3c' : v > 20 ? '#f39c12' : '#2980b9')

  return (
    <div>
      {/* Metric cards */}
      <div className="row g-3 mb-4">
        {[
          { val: today.issued ?? '—',      lbl: 'Patients Today',      cls: '' },
          { val: live.waiting ?? '—',      lbl: 'Waiting Now',          cls: 'warning' },
          { val: live.in_service ?? '—',   lbl: 'In Service',           cls: 'danger' },
          { val: today.avg_wait_min != null
              ? `${Math.round(today.avg_wait_min)} min` : '—',
                                           lbl: 'Avg Wait Today',       cls: 'success' },
        ].map((m,i) => (
          <div key={i} className="col-6 col-md-3">
            <div className={`metric-card ${m.cls}`}>
              <div className="metric-val">{m.val}</div>
              <div className="metric-lbl">{m.lbl}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-4 mb-4">
        {/* Queue load per counter */}
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-header"><i className="bi bi-bar-chart-steps me-1"/>Queue Load per Station</div>
            <div className="card-body p-4">
              {counters.map(c => {
                const w = liveWaiting[c.id] ?? 0
                return (
                  <div key={c.id} className="mb-3">
                    <div className="d-flex justify-content-between mb-1">
                      <span className="fw-semibold small">{c.name}</span>
                      <span className="text-muted small">
                        {c.is_active ? `${w} waiting` : <span className="text-danger">Inactive</span>}
                      </span>
                    </div>
                    <div className="progress" style={{height:10}}>
                      <div className={`progress-bar ${!c.is_active ? 'bg-danger' : w>10 ? 'bg-warning' : 'bg-primary'}`}
                           style={{width:`${Math.min(w*6,100)}%`}}/>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* AI predicted wait per station */}
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-header"><i className="bi bi-graph-up me-1"/>AI Predicted Wait for a New Patient</div>
            <div className="card-body p-3">
              {activeCounters.length ? (
                <>
                  <Bar data={{
                    labels: activeCounters.map(c => c.name),
                    datasets:[
                      { label:'Live estimate (min)', data:predData,
                        backgroundColor:predColors, borderRadius:5 },
                      { label:'Random Forest model (min)', data:mlData,
                        backgroundColor:'#95a5a6', borderRadius:5 },
                    ]
                  }} options={{ responsive:true,
                    plugins:{ legend:{display:true, position:'bottom'} },
                    scales:{y:{beginAtZero:true,title:{display:true,text:'Minutes'}}} }}/>
                  <div className="text-muted small mt-2">
                    Live estimate = patients ahead × this hospital's measured service time
                    {Object.values(preds)[0]?.method ? ` (method: ${Object.values(preds)[0].method})` : ''}.
                  </div>
                </>
              ) : <div className="text-muted text-center py-5">No active stations yet.</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Counters table */}
      <div className="card">
        <div className="card-header"><i className="bi bi-hdd-rack me-1"/>Equipment Status</div>
        <div className="card-body p-0">
          <table className="table table-hover mb-0">
            <thead><tr><th>Station</th><th>Type</th><th>Status</th><th>Waiting Now</th><th>Now Serving</th><th>Predicted Wait</th></tr></thead>
            <tbody>
              {counters.map(c => (
                <tr key={c.id}>
                  <td className="fw-semibold">{c.name}</td>
                  <td className="text-muted small">{c.type || '—'}</td>
                  <td>
                    {c.is_active
                      ? <span className="badge bg-success">Active</span>
                      : <span className="badge bg-danger">Inactive</span>}
                  </td>
                  <td>{liveWaiting[c.id] ?? 0}</td>
                  <td className="fw-semibold">{nowServing[c.id] || '—'}</td>
                  <td>{preds[c.id] ? `~${Math.round(preds[c.id].estimated_wait_min)} min` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
