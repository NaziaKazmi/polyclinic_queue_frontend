// GET /api/v1/analytics/summary?from=...&to=...&tz_offset_minutes=300
// GET /api/v1/tokens?limit=100
import { useState, useEffect } from 'react'
import { Bar, Line } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
         PointElement, Tooltip, Legend, Filler } from 'chart.js'
import api from '../api/axios'
ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend, Filler)

const TZ = -new Date().getTimezoneOffset()
const HEAT_COLORS = ['#fad7a0','#f0b27a','#e59866','#e74c3c']
const STATUS_BADGE = {
  served:     <span className="badge bg-success">Served</span>,
  waiting:    <span className="badge bg-secondary">Waiting</span>,
  called:     <span className="badge bg-primary">Called</span>,
  in_service: <span className="badge bg-info">In Service</span>,
  no_show:    <span className="badge bg-warning text-dark">No Show</span>,
  declined:   <span className="badge bg-danger">Declined</span>,
}

// Dates are handled in local (Pakistan) time, not UTC, so a day starts at 00:00 PKT
function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
function today() { return ymd(new Date()) }
function weekAgo() { const d = new Date(); d.setDate(d.getDate()-7); return ymd(d) }
function rangeISO(dateFrom, dateTo) {
  return {
    from: new Date(dateFrom + 'T00:00:00').toISOString(),
    to:   new Date(dateTo   + 'T23:59:59').toISOString(),
  }
}
function csvCell(v) {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export default function Reports() {
  const [summary,   setSummary]   = useState(null)
  const [tokens,    setTokens]    = useState([])
  const [dateFrom,  setDateFrom]  = useState(weekAgo())
  const [dateTo,    setDateTo]    = useState(today())
  const [loading,   setLoading]   = useState(true)

  const load = () => {
    setLoading(true)
    const { from, to } = rangeISO(dateFrom, dateTo)
    Promise.all([
      api.get(`/analytics/summary?from=${from}&to=${to}&tz_offset_minutes=${TZ}`),
      api.get(`/tokens?limit=100&issued_from=${from}&issued_to=${to}`)
    ]).then(([s, t]) => {
      setSummary(s.data)
      setTokens(t.data.items)
    }).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])  // eslint-disable-line

  const exportCSV = async () => {
    const { from, to } = rangeISO(dateFrom, dateTo)
    // The API returns at most 500 rows per request, so page through them
    const rows = []
    try {
      for (let offset = 0; ; offset += 500) {
        const res = await api.get(`/tokens?limit=500&offset=${offset}&issued_from=${from}&issued_to=${to}`)
        rows.push(...res.data.items)
        if (res.data.items.length < 500 || rows.length >= res.data.total) break
      }
    } catch {
      alert('Export failed — could not load tokens from the server.')
      return
    }
    const csv  = ['Token,Patient,Phone,CNIC,Referred From,Priority,Status,Issued,Called,Completed']
    rows.forEach(r => csv.push([
      r.token_number, r.customer_name, r.customer_phone, r.cnic, r.referral_source,
      r.priority, r.status, r.issued_at, r.called_at, r.completed_at
    ].map(csvCell).join(',')))
    const blob = new Blob([csv.join('\n')], {type:'text/csv'})
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob)
    a.download=`polyclinic_queue_${dateFrom}_${dateTo}.csv`; a.click()
  }

  const s = summary || {}

  // Hourly heatmap data
  const heatmap = (s.hourly||[]).filter(h => h.hour >= 8 && h.hour <= 15)
  const maxCount = Math.max(...heatmap.map(h=>h.count), 1)

  return (
    <div>
      {/* Filter bar */}
      <div className="card mb-4">
        <div className="card-body p-3">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label small fw-semibold">From</label>
              <input type="date" className="form-control form-control-sm"
                value={dateFrom} onChange={e => setDateFrom(e.target.value)}/>
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold">To</label>
              <input type="date" className="form-control form-control-sm"
                value={dateTo} onChange={e => setDateTo(e.target.value)}/>
            </div>
            <div className="col-md-3 d-flex gap-2">
              <button className="btn btn-poli btn-sm flex-grow-1" onClick={load}>
                <i className="bi bi-funnel me-1"/>Filter
              </button>
              <button className="btn btn-outline-secondary btn-sm" onClick={exportCSV}>
                <i className="bi bi-download me-1"/>CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {loading ? <div className="text-center py-5"><div className="spinner-border text-primary"/></div> : <>

        {/* Summary cards */}
        <div className="row g-3 mb-4">
          {[
            { val: s.issued      ?? '—', lbl:'Total Issued',      cls:'' },
            { val: s.served      ?? '—', lbl:'Served',            cls:'success' },
            { val: s.no_shows    ?? '—', lbl:'No Shows',          cls:'warning' },
            { val: s.avg_wait_min ? `${Math.round(s.avg_wait_min)} min` : '—',
                                         lbl:'Avg Wait',           cls:'danger'  },
          ].map((m,i)=>(
            <div key={i} className="col-6 col-md-3">
              <div className={`metric-card ${m.cls}`}>
                <div className="metric-val">{m.val}</div>
                <div className="metric-lbl">{m.lbl}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Charts */}
        <div className="row g-4 mb-4">
          <div className="col-lg-6">
            <div className="card h-100">
              <div className="card-header"><i className="bi bi-bar-chart me-1"/>Tokens by Status</div>
              <div className="card-body p-3">
                <Bar data={{
                  labels:['Served','No Shows','Declined','Waiting'],
                  datasets:[{label:'Tokens',
                    data:[s.served||0,s.no_shows||0,s.declined||0,s.waiting_now||0],
                    backgroundColor:['#27ae60','#f39c12','#e74c3c','#2980b9'],
                    borderRadius:5}]
                }} options={{responsive:true,plugins:{legend:{display:false}},
                  scales:{y:{beginAtZero:true}}}}/>
              </div>
            </div>
          </div>
          <div className="col-lg-6">
            <div className="card h-100">
              <div className="card-header"><i className="bi bi-clock-history me-1"/>Peak-Hour Heatmap</div>
              <div className="card-body p-4">
                <div className="d-flex gap-2 align-items-end">
                  {heatmap.map(h => {
                    const intensity = Math.min(Math.floor((h.count/maxCount)*4),3)
                    return (
                      <div key={h.hour} className="text-center flex-grow-1">
                        <div className="rounded-2 d-flex align-items-center justify-content-center fw-bold"
                          style={{height:48,fontSize:'.85rem',
                            background:HEAT_COLORS[intensity],
                            color:intensity>=2?'#fff':'#2c3e50'}}>
                          {h.count}
                        </div>
                        <div className="text-muted mt-1" style={{fontSize:'.72rem'}}>
                          {h.hour <= 12 ? `${h.hour}am` : `${h.hour-12}pm`}
                        </div>
                      </div>
                    )
                  })}
                </div>
                {s.peak_hour != null && (
                  <div className="text-center text-muted small mt-3">
                    Peak hour: {`${s.peak_hour % 12 || 12}:00 ${s.peak_hour < 12 ? 'AM' : 'PM'}`}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Records table */}
        <div className="card">
          <div className="card-header d-flex justify-content-between">
            <span><i className="bi bi-table me-1"/>Token Records</span>
            <span className="text-white-50 small">Last {tokens.length}</span>
          </div>
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover table-sm mb-0">
                <thead>
                  <tr><th>Token</th><th>Patient</th><th>Priority</th><th>Status</th><th>Issued</th><th>Actual Wait</th></tr>
                </thead>
                <tbody>
                  {tokens.map(t => (
                    <tr key={t.id}>
                      <td className="fw-semibold">{t.token_number}</td>
                      <td>{t.customer_name || '—'}</td>
                      <td className="text-capitalize small">{t.priority || 'routine'}</td>
                      <td>{STATUS_BADGE[t.status] || t.status}</td>
                      <td className="small text-muted">
                        {new Date(t.issued_at).toLocaleString('en-PK',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}
                      </td>
                      <td>{t.called_at
                        ? `${Math.round((new Date(t.called_at) - new Date(t.issued_at)) / 60000)} min`
                        : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </>}
    </div>
  )
}
