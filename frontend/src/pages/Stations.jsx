// ─────────────────────────────────────────────────────────────────────────────
// Stations.jsx — Admin only: imaging stations (backend calls them "counters")
// GET    /api/v1/counters                 — list (active and inactive)
// POST   /api/v1/counters                 { name, type }
// PATCH  /api/v1/counters/{id}            { name?, type? }
// DELETE /api/v1/counters/{id}            — deactivate (refused while patients are waiting)
// POST   /api/v1/counters/{id}/activate   — reactivate
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import api from '../api/axios'

const TYPES = ['X-Ray', 'Ultrasound', 'CT Scan', 'MRI', 'Mammography', 'Fluoroscopy']
const EMPTY = { name: '', type: 'X-Ray' }

function errText(err, fallback) {
  const d = err.response?.data?.detail
  if (typeof d === 'string') return d.replace(/counter/gi, 'station')   // backend calls stations "counters"
  if (Array.isArray(d)) return d.map(x => x.msg).join(', ')
  return fallback
}

export default function Stations() {
  const [stations, setStations] = useState([])
  const [form,     setForm]     = useState(EMPTY)
  const [editing,  setEditing]  = useState(null)      // { id, name, type }
  const [msg,      setMsg]      = useState('')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)

  const load = () => api.get('/counters').then(r => setStations(r.data)).catch(() => {})
  useEffect(() => { load() }, [])

  const flash = text => { setMsg(text); setError(''); setTimeout(() => setMsg(''), 3000) }

  const create = async e => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      await api.post('/counters', { name: form.name.trim(), type: form.type || null })
      flash(`Station "${form.name.trim()}" added`)
      setForm(EMPTY); load()
    } catch (err) {
      setError(errText(err, 'Could not add the station'))
    } finally { setLoading(false) }
  }

  const saveEdit = async () => {
    try {
      await api.patch(`/counters/${editing.id}`, { name: editing.name.trim(), type: editing.type || null })
      flash('Station updated'); setEditing(null); load()
    } catch (err) { setError(errText(err, 'Could not update the station')) }
  }

  const toggle = async s => {
    if (s.is_active && !window.confirm(`Close "${s.name}"? Patients can no longer be registered for it.`)) return
    try {
      if (s.is_active) await api.delete(`/counters/${s.id}`)
      else             await api.post(`/counters/${s.id}/activate`)
      flash(s.is_active ? `"${s.name}" closed` : `"${s.name}" reopened`); load()
    } catch (err) { setError(errText(err, 'Could not change the station')) }
  }

  return (
    <div className="row g-4">
      {/* Add station */}
      <div className="col-lg-4">
        <div className="card">
          <div className="card-header"><i className="bi bi-plus-circle me-1"/>Add Imaging Station</div>
          <div className="card-body">
            <form onSubmit={create}>
              <div className="mb-3">
                <label className="form-label fw-semibold">Station name *</label>
                <input className="form-control" required maxLength={128}
                  placeholder="e.g. X-Ray Room 1"
                  value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}/>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Type</label>
                <select className="form-select" value={form.type}
                  onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                  {TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <button className="btn btn-primary w-100" disabled={loading || !form.name.trim()}>
                {loading ? <span className="spinner-border spinner-border-sm"/> : <><i className="bi bi-plus-lg me-1"/>Add Station</>}
              </button>
            </form>
            <div className="text-muted small mt-3">
              Add one station per room or machine (e.g. "X-Ray Room 1", "X-Ray Room 2"). Then assign
              technicians to stations under <b>Staff</b>.
            </div>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="col-lg-8">
        {msg   && <div className="alert alert-success py-2">{msg}</div>}
        {error && <div className="alert alert-danger py-2">{error}</div>}
        <div className="card">
          <div className="card-header"><i className="bi bi-hospital me-1"/>Imaging Stations ({stations.length})</div>
          <div className="card-body p-0">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr><th>#</th><th>Name</th><th>Type</th><th>Status</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {stations.length === 0 && (
                  <tr><td colSpan={5} className="text-center text-muted py-4">
                    No stations yet — add your first one on the left.
                  </td></tr>
                )}
                {stations.map(s => editing?.id === s.id ? (
                  <tr key={s.id}>
                    <td>{s.id}</td>
                    <td><input className="form-control form-control-sm" value={editing.name}
                      onChange={e => setEditing(x => ({ ...x, name: e.target.value }))}/></td>
                    <td><select className="form-select form-select-sm" value={editing.type || ''}
                      onChange={e => setEditing(x => ({ ...x, type: e.target.value }))}>
                      {!TYPES.includes(editing.type) && editing.type && <option>{editing.type}</option>}
                      {TYPES.map(t => <option key={t}>{t}</option>)}
                    </select></td>
                    <td/>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-success me-1" onClick={saveEdit}
                        disabled={!editing.name.trim()}>Save</button>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(null)}>Cancel</button>
                    </td>
                  </tr>
                ) : (
                  <tr key={s.id} className={s.is_active ? '' : 'text-muted'}>
                    <td>{s.id}</td>
                    <td className="fw-semibold">{s.name}</td>
                    <td>{s.type || '—'}</td>
                    <td>{s.is_active
                      ? <span className="badge bg-success">Open</span>
                      : <span className="badge bg-secondary">Closed</span>}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-outline-primary me-1"
                        onClick={() => setEditing({ id: s.id, name: s.name, type: s.type })}>
                        <i className="bi bi-pencil"/>
                      </button>
                      <button className={`btn btn-sm ${s.is_active ? 'btn-outline-danger' : 'btn-outline-success'}`}
                        onClick={() => toggle(s)}>
                        {s.is_active ? 'Close' : 'Reopen'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="text-muted small mt-2">
          A station with patients waiting or in service cannot be closed — finish or move its queue first.
        </div>
      </div>
    </div>
  )
}
