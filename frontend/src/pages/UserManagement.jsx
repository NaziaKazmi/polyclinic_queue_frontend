// ─────────────────────────────────────────────────────────────────────────────
// UserManagement.jsx — Admin only
// GET    /api/v1/personnel          — list all staff
// POST   /api/v1/personnel          — create personnel (+ optional account)
// GET    /api/v1/counters            — assign counter to personnel
// POST   /api/v1/personnel/{id}/set-login  { enabled: false }  ← BLOCK user
// POST   /api/v1/personnel/{id}/activate / deactivate
// POST   /api/v1/personnel/{id}/reset-password { new_password }
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import api from '../api/axios'

export default function UserManagement() {
  const [personnel, setPersonnel] = useState([])
  const [counters,  setCounters]  = useState([])
  const [form,      setForm]      = useState({
    name:'', title:'', counter_id:'', account_email:'', account_password:''
  })
  const [msg,   setMsg]   = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resetPwd, setResetPwd] = useState({ show:false, id:null, pwd:'' })

  const load = () => Promise.all([
    api.get('/personnel'),
    api.get('/counters'),
  ]).then(([p, c]) => { setPersonnel(p.data); setCounters(c.data) }).catch(() => {})

  useEffect(() => { load() }, [])

  const flash = (m, isErr=false) => {
    if (isErr) { setError(m); setMsg('') }
    else       { setMsg(m);   setError('') }
    setTimeout(() => { setMsg(''); setError('') }, 4000)
  }

  const createPersonnel = async e => {
    e.preventDefault(); setLoading(true)
    try {
      const payload = {
        name:  form.name,
        title: form.title || null,
        counter_id: form.counter_id ? parseInt(form.counter_id) : null,
        ...(form.account_email ? {
          account_email:    form.account_email,
          account_password: form.account_password
        } : {})
      }
      await api.post('/personnel', payload)
      flash(`Staff member "${form.name}" created.`)
      setForm({ name:'', title:'', counter_id:'', account_email:'', account_password:'' })
      load()
    } catch (err) { flash(err.response?.data?.detail || 'Failed', true)
    } finally { setLoading(false) }
  }

  const toggleBlock = async (p) => {
    if (!p.user_id) return alert('This personnel has no login account to block.')
    const block = p.account_is_active !== false
    if (!confirm(`${block?'Block':'Unblock'} "${p.name}"?`)) return
    try {
      await api.post(`/personnel/${p.id}/set-login`, { enabled: !block })
      flash(`${p.name} ${block?'blocked':'unblocked'}.`)
      load()
    } catch (err) { flash(err.response?.data?.detail||'Failed', true) }
  }

  const toggleActive = async (p) => {
    try {
      await api[p.is_active ? 'delete' : 'post'](`/personnel/${p.is_active ? p.id : `${p.id}/activate`}`)
      flash(`${p.name} ${p.is_active?'deactivated':'activated'}.`)
      load()
    } catch (err) { flash(err.response?.data?.detail||'Failed', true) }
  }

  const resetPassword = async () => {
    if (!resetPwd.pwd || resetPwd.pwd.length < 8) return alert('Password must be at least 8 characters')
    try {
      await api.post(`/personnel/${resetPwd.id}/reset-password`, { new_password: resetPwd.pwd })
      flash('Password reset successfully.')
      setResetPwd({ show:false, id:null, pwd:'' })
    } catch (err) { flash(err.response?.data?.detail||'Failed', true) }
  }

  return (
    <div className="row g-4">

      {/* Create form */}
      <div className="col-lg-4">
        <div className="card">
          <div className="card-header"><i className="bi bi-person-plus me-2"/>Add Staff Member</div>
          <div className="card-body p-4">
            {msg   && <div className="alert alert-success py-2 small">{msg}</div>}
            {error && <div className="alert alert-danger  py-2 small">{error}</div>}
            <form onSubmit={createPersonnel}>
              <div className="mb-3">
                <label className="form-label fw-semibold">Full Name <span className="text-danger">*</span></label>
                <input className="form-control" required value={form.name}
                  onChange={e=>setForm(f=>({...f,name:e.target.value}))}/>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Title / Role</label>
                <input className="form-control" placeholder="e.g. Radiographer" value={form.title}
                  onChange={e=>setForm(f=>({...f,title:e.target.value}))}/>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Assign to Counter</label>
                <select className="form-select" value={form.counter_id}
                  onChange={e=>setForm(f=>({...f,counter_id:e.target.value}))}>
                  <option value="">None</option>
                  {counters.filter(c=>c.is_active).map(c=>(
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <hr/>
              <p className="small text-muted mb-2">Login Account (optional)</p>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Email</label>
                <input type="email" className="form-control form-control-sm"
                  placeholder="staff@polyclinic.gov.pk" value={form.account_email}
                  onChange={e=>setForm(f=>({...f,account_email:e.target.value}))}/>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Password</label>
                <input type="password" className="form-control form-control-sm" minLength={8}
                  placeholder="Min 8 characters" value={form.account_password}
                  onChange={e=>setForm(f=>({...f,account_password:e.target.value}))}/>
              </div>
              <button className="btn btn-poli w-100" type="submit" disabled={loading}>
                {loading ? 'Creating...' : <><i className="bi bi-plus-circle me-2"/>Add Staff</>}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Staff list */}
      <div className="col-lg-8">
        <div className="card">
          <div className="card-header"><i className="bi bi-people me-2"/>All Staff</div>
          <div className="card-body p-0">
            <table className="table table-hover mb-0">
              <thead>
                <tr><th>Name</th><th>Title</th><th>Counter</th><th>Login</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {personnel.map(p => {
                  const counter = counters.find(c=>c.id===p.counter_id)
                  const hasLogin = !!p.user_id
                  const isBlocked = hasLogin && p.account_is_active === false
                  return (
                    <tr key={p.id} className={!p.is_active?'table-secondary':isBlocked?'table-danger':''}>
                      <td className="fw-semibold">{p.name}</td>
                      <td className="text-muted small">{p.title||'—'}</td>
                      <td className="small">{counter?.name||'—'}</td>
                      <td>
                        {hasLogin
                          ? <><i className="bi bi-check-circle-fill text-success me-1"/>
                              <span className="small">{p.account_email||'linked'}</span></>
                          : <span className="text-muted small">No account</span>
                        }
                      </td>
                      <td>
                        {!p.is_active
                          ? <span className="badge bg-secondary">Inactive</span>
                          : isBlocked
                          ? <span className="badge bg-danger">Blocked</span>
                          : <span className="badge bg-success">Active</span>
                        }
                      </td>
                      <td>
                        <div className="d-flex gap-1 flex-wrap">
                          {hasLogin && (
                            <button className={`btn btn-sm ${isBlocked?'btn-outline-success':'btn-outline-danger'}`}
                              onClick={()=>toggleBlock(p)}>
                              <i className={`bi ${isBlocked?'bi-unlock':'bi-ban'} me-1`}/>
                              {isBlocked?'Unblock':'Block'}
                            </button>
                          )}
                          {hasLogin && (
                            <button className="btn btn-sm btn-outline-secondary"
                              onClick={()=>setResetPwd({show:true,id:p.id,pwd:''})}>
                              <i className="bi bi-key me-1"/>Reset Pwd
                            </button>
                          )}
                          <button className={`btn btn-sm ${p.is_active?'btn-outline-warning':'btn-outline-success'}`}
                            onClick={()=>toggleActive(p)}>
                            {p.is_active?'Deactivate':'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="alert alert-info mt-3 small">
          <i className="bi bi-info-circle me-2"/>
          <strong>Block:</strong> Sets login to inactive. The staff member gets a 401 on their next request
          and is redirected to the login page immediately — even if currently logged in.
          Their personnel record stays visible for audit purposes.
        </div>
      </div>

      {/* Reset password modal */}
      {resetPwd.show && (
        <div className="modal d-block" style={{background:'rgba(0,0,0,.5)'}}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header bg-primary text-white">
                <h5 className="modal-title">Reset Password</h5>
                <button className="btn-close btn-close-white"
                  onClick={()=>setResetPwd({show:false,id:null,pwd:''})}/>
              </div>
              <div className="modal-body">
                <label className="form-label fw-semibold">New Password (min 8 chars)</label>
                <input type="password" className="form-control" minLength={8}
                  value={resetPwd.pwd}
                  onChange={e=>setResetPwd(r=>({...r,pwd:e.target.value}))}/>
                <div className="form-text">All existing sessions for this user will be invalidated.</div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary"
                  onClick={()=>setResetPwd({show:false,id:null,pwd:''})}>Cancel</button>
                <button className="btn btn-primary" onClick={resetPassword}>Reset</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
