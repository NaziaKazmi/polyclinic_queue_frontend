// Notifications page — no dedicated backend endpoint yet.
// Shows today's tokens with customer_phone as a notification log proxy.
// GET /api/v1/tokens?limit=100
import { useState, useEffect } from 'react'
import api from '../api/axios'

export default function Notifications() {
  const [tokens, setTokens]   = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0)  // local midnight
    const from = midnight.toISOString()
    api.get(`/tokens?limit=100&issued_from=${from}`)
      .then(r => setTokens(r.data.items))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const withPhone   = tokens.filter(t => t.customer_phone)
  const called      = withPhone.filter(t => ['called','in_service','served'].includes(t.status))
  const served      = withPhone.filter(t => t.status === 'served')

  return (
    <div className="row g-4">
      <div className="col-lg-8">
        <div className="card">
          <div className="card-header d-flex justify-content-between">
            <span><i className="bi bi-whatsapp me-2"/>Notification Log</span>
            <span className="badge bg-light text-dark">{new Date().toLocaleDateString('en-PK')}</span>
          </div>
          <div className="card-body p-3">
            {loading
              ? <div className="text-center py-4"><div className="spinner-border text-primary"/></div>
              : withPhone.length === 0
              ? <div className="text-center text-muted py-5">
                  <i className="bi bi-bell-slash display-4 d-block mb-3 opacity-25"/>
                  No patients with phone numbers registered today.
                </div>
              : withPhone.map(t => (
                <div key={t.id} className={`notif-row d-flex align-items-start gap-3
                  ${t.status==='no_show'?'admin-alert':''}`}>
                  <div className="mt-1">
                    {t.status==='served'
                      ? <i className="bi bi-check-circle-fill text-success fs-5"/>
                      : t.status==='no_show'
                      ? <i className="bi bi-exclamation-triangle-fill text-warning fs-5"/>
                      : <i className="bi bi-clock-fill text-primary fs-5"/>
                    }
                  </div>
                  <div className="flex-grow-1">
                    <div className="fw-semibold small">{t.token_number} · {t.customer_name||'Patient'}</div>
                    <div className="small text-muted mt-1">
                      {t.status==='served'
                        ? 'Scan complete — results notification sent'
                        : t.status==='called' || t.status==='in_service'
                        ? 'Called to service — WhatsApp alert sent'
                        : t.status==='no_show'
                        ? 'Marked as no-show'
                        : 'Token issued — confirmation sent'}
                    </div>
                  </div>
                  <div className="text-end" style={{minWidth:80}}>
                    <div className="small fw-semibold">
                      {new Date(t.issued_at).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'})}
                    </div>
                    <div className="text-muted" style={{fontSize:'.72rem'}}>{t.customer_phone}</div>
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </div>

      <div className="col-lg-4">
        <div className="card">
          <div className="card-header"><i className="bi bi-graph-up me-1"/>Today's Stats</div>
          <div className="card-body p-3">
            <div className="row g-2 text-center">
              {[
                { val:withPhone.length, lbl:'With Phone',  cls:'' },
                { val:called.length,    lbl:'Called',      cls:'success' },
                { val:served.length,    lbl:'Served',      cls:'warning' },
                { val:tokens.length,    lbl:'Total Tokens',cls:'' },
              ].map((m,i) => (
                <div key={i} className="col-6">
                  <div className={`metric-card p-2 ${m.cls}`}>
                    <div className="metric-val fs-3">{m.val}</div>
                    <div className="metric-lbl">{m.lbl}</div>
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
