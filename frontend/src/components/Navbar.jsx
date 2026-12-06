import { NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useState, useEffect } from 'react'

export default function Navbar() {
  const { user, logout } = useAuth()
  const [time, setTime] = useState('')

  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString('en-PK',
      { hour:'2-digit', minute:'2-digit' }))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  const isAdmin = user?.role === 'admin'
  const isStaff = user?.role === 'staff'

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-poli shadow-sm px-4">
      <NavLink className="navbar-brand d-flex align-items-center gap-2 fw-semibold" to="/">
        <i className="bi bi-hospital fs-5"/>
        Polyclinic Radiology
      </NavLink>

      <button className="navbar-toggler" type="button"
        data-bs-toggle="collapse" data-bs-target="#navMain">
        <span className="navbar-toggler-icon"/>
      </button>

      <div className="collapse navbar-collapse" id="navMain">
        <ul className="navbar-nav ms-auto gap-1 align-items-center">

          {/* Both admin and staff */}
          {user && (
            <>
              <li className="nav-item">
                <NavLink className={({isActive})=>`nav-link${isActive?' active':''}`}
                  to="/register">
                  <i className="bi bi-person-plus me-1"/>Registration
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className={({isActive})=>`nav-link${isActive?' active':''}`}
                  to="/workspace">
                  <i className="bi bi-clipboard2-pulse me-1"/>
                  {isAdmin ? 'Workspace' : 'My Queue'}
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className={({isActive})=>`nav-link${isActive?' active':''}`}
                  to="/notifications">
                  <i className="bi bi-whatsapp me-1"/>Notifications
                </NavLink>
              </li>
            </>
          )}

          {/* Admin only */}
          {isAdmin && (
            <>
              <li className="nav-item">
                <NavLink className={({isActive})=>`nav-link${isActive?' active':''}`}
                  to="/dashboard">
                  <i className="bi bi-speedometer2 me-1"/>Dashboard
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className={({isActive})=>`nav-link${isActive?' active':''}`}
                  to="/reports">
                  <i className="bi bi-bar-chart-line me-1"/>Reports
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className={({isActive})=>`nav-link${isActive?' active':''}`}
                  to="/users">
                  <i className="bi bi-people me-1"/>Staff
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className={({isActive})=>`nav-link${isActive?' active':''}`}
                  to="/stations">
                  <i className="bi bi-hospital me-1"/>Stations
                </NavLink>
              </li>
            </>
          )}

          {/* Queue display link — useful for a second screen */}
          {user && (
            <li className="nav-item">
              <a className="nav-link" href="/queue-screen" target="_blank" rel="noreferrer">
                <i className="bi bi-display me-1"/>Display
              </a>
            </li>
          )}

          {/* Clock + user info */}
          <li className="nav-item ms-2">
            <span className="badge bg-light text-primary fs-6 fw-normal">{time}</span>
          </li>

          {user && (
            <li className="nav-item ms-2 d-flex align-items-center gap-2">
              <span className={`badge ${isAdmin ? 'bg-danger' : 'bg-success'}`}>
                {user.role}
              </span>
              <span className="text-white-50 small d-none d-md-inline">
                {user.name || user.email}
              </span>
              <button className="btn btn-sm btn-outline-light" onClick={logout}
                title="Logout">
                <i className="bi bi-box-arrow-right"/>
              </button>
            </li>
          )}

        </ul>
      </div>
    </nav>
  )
}
