import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function Login() {
  const { login, verifyInstitution } = useAuth()
  const navigate  = useNavigate()
  const [params]  = useSearchParams()

  const [step, setStep]             = useState('institution')  // institution → credentials
  const [institutionCode, setCode]  = useState('')
  const [institutionName, setName]  = useState('')
  const [email, setEmail]           = useState('')
  const [password, setPassword]     = useState('')
  const [error, setError]           = useState(params.get('reason') === 'blocked'
    ? 'Your account has been deactivated. Contact the administrator.' : '')
  const [loading, setLoading]       = useState(false)

  // Step 1 — verify institution code
  const handleVerify = async e => {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      const inst = await verifyInstitution(institutionCode)
      if (!inst.is_active) throw new Error('This institution is not accepting sign-ins.')
      setName(inst.name)
      setStep('credentials')
    } catch (err) {
      setError(err.message)
    } finally { setLoading(false) }
  }

  // Step 2 — login
  const handleLogin = async e => {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      const user = await login(institutionCode, email, password)
      const role = user?.role || 'staff'
      if (role === 'admin') navigate('/dashboard')
      else navigate('/workspace')
    } catch (err) {
      setError(err.message)
    } finally { setLoading(false) }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{background:'#f4f6f9'}}>
      <div className="card" style={{width:420}}>
        <div className="card-header text-center py-4">
          <i className="bi bi-hospital fs-2 d-block mb-2"/>
          <div className="fw-semibold fs-5">Polyclinic Radiology</div>
          <div className="text-white-50 small">Queue Management System</div>
        </div>
        <div className="card-body p-4">

          {error && (
            <div className="alert alert-danger py-2 small d-flex gap-2">
              <i className="bi bi-exclamation-triangle-fill mt-1"/>
              <span>{error}</span>
            </div>
          )}

          {step === 'institution' ? (
            <>
              <h6 className="fw-semibold mb-3 text-center">Enter Institution Code</h6>
              <form onSubmit={handleVerify}>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Institution Code</label>
                  <input className="form-control form-control-lg text-center text-uppercase fw-bold"
                    placeholder="e.g. POL-001" maxLength={8} required
                    value={institutionCode}
                    onChange={e => setCode(e.target.value.toUpperCase())}/>
                  <div className="form-text">Ask your admin for the institution code.</div>
                </div>
                <button className="btn btn-poli w-100 py-2" type="submit" disabled={loading}>
                  {loading ? <><span className="spinner-border spinner-border-sm me-2"/>Verifying...</>
                           : <><i className="bi bi-arrow-right-circle me-2"/>Continue</>}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="alert alert-success py-2 small mb-3 d-flex gap-2">
                <i className="bi bi-building-check mt-1"/>
                <div><strong>{institutionName}</strong><br/><span className="text-muted">{institutionCode}</span></div>
              </div>
              <form onSubmit={handleLogin}>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Email</label>
                  <div className="input-group">
                    <span className="input-group-text"><i className="bi bi-envelope"/></span>
                    <input type="email" className="form-control" placeholder="staff@polyclinic.gov.pk"
                      required value={email} onChange={e => setEmail(e.target.value)}/>
                  </div>
                </div>
                <div className="mb-4">
                  <label className="form-label fw-semibold">Password</label>
                  <div className="input-group">
                    <span className="input-group-text"><i className="bi bi-lock"/></span>
                    <input type="password" className="form-control" placeholder="Password"
                      required value={password} onChange={e => setPassword(e.target.value)}/>
                  </div>
                </div>
                <button className="btn btn-poli w-100 py-2 fw-semibold" type="submit" disabled={loading}>
                  {loading ? <><span className="spinner-border spinner-border-sm me-2"/>Logging in...</>
                           : <><i className="bi bi-box-arrow-in-right me-2"/>Login</>}
                </button>
                <button type="button" className="btn btn-link w-100 mt-2 small"
                  onClick={() => { setStep('institution'); setError('') }}>
                  ← Use a different institution code
                </button>
              </form>
            </>
          )}
        </div>
        <div className="card-footer text-center text-muted small py-3">
          Federal Government Polyclinic Hospital, Islamabad
        </div>
      </div>
    </div>
  )
}
