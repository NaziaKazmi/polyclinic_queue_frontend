import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './hooks/useAuth'
import Navbar        from './components/Navbar'
import Login         from './pages/Login'
import Registration  from './pages/Registration'
import QueueDisplay  from './pages/QueueDisplay'
import AdminDashboard from './pages/AdminDashboard'
import Technician    from './pages/Technician'
import Reports       from './pages/Reports'
import Notifications from './pages/Notifications'
import UserManagement from './pages/UserManagement'
import Stations      from './pages/Stations'

function Protected({ children, roles }) {
  const { user, loading } = useAuth()
  if (loading) return (
    <div className="d-flex justify-content-center align-items-center" style={{height:'60vh'}}>
      <div className="spinner-border text-primary"/>
    </div>
  )
  if (!user) return <Navigate to="/login" replace/>
  if (roles && !roles.includes(user.role)) return (
    <div className="container mt-5">
      <div className="alert alert-danger d-flex gap-2">
        <i className="bi bi-shield-lock fs-5"/>
        <div>
          <strong>Access Denied</strong><br/>
          Your role (<code>{user.role}</code>) does not have permission to view this page.
        </div>
      </div>
    </div>
  )
  return children
}

function Layout({ children }) {
  return (
    <>
      <Navbar/>
      <main className="container-fluid px-4 py-3">{children}</main>
      <footer className="text-center text-muted py-3 small border-top mt-4">
        Federal Government Polyclinic Hospital, Islamabad &nbsp;·&nbsp;
        Radiology Queue Management System &nbsp;·&nbsp; Spring 2026
      </footer>
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public — no auth needed */}
        <Route path="/login"        element={<Login/>}/>

        {/* Waiting-area TV screen — full screen, no navbar. Needs a staff/admin
            login because the live queue feed is scoped to one hospital. */}
        <Route path="/queue-screen" element={
          <Protected roles={['admin','staff']}>
            <div className="container-fluid px-4 py-3">
              <div className="d-flex align-items-center gap-2 mb-3">
                <i className="bi bi-hospital fs-3 text-primary"/>
                <div>
                  <div className="fw-bold fs-4">Radiology Department — Live Queue</div>
                  <div className="text-muted small">Federal Government Polyclinic Hospital, Islamabad</div>
                </div>
              </div>
              <QueueDisplay/>
            </div>
          </Protected>
        }/>

        {/* Admin only */}
        <Route path="/dashboard" element={
          <Protected roles={['admin']}>
            <Layout><AdminDashboard/></Layout>
          </Protected>
        }/>
        <Route path="/reports" element={
          <Protected roles={['admin']}>
            <Layout><Reports/></Layout>
          </Protected>
        }/>
        <Route path="/users" element={
          <Protected roles={['admin']}>
            <Layout><UserManagement/></Layout>
          </Protected>
        }/>
        <Route path="/stations" element={
          <Protected roles={['admin']}>
            <Layout><Stations/></Layout>
          </Protected>
        }/>

        {/* Staff + admin */}
        <Route path="/workspace" element={
          <Protected roles={['admin','staff']}>
            <Layout><Technician/></Layout>
          </Protected>
        }/>
        <Route path="/notifications" element={
          <Protected roles={['admin','staff']}>
            <Layout><Notifications/></Layout>
          </Protected>
        }/>
        <Route path="/register" element={
          <Protected roles={['admin','staff']}>
            <Layout><Registration/></Layout>
          </Protected>
        }/>

        {/* Default redirect by role */}
        <Route path="/" element={<RoleRedirect/>}/>
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>
    </AuthProvider>
  )
}

function RoleRedirect() {
  const { user, loading } = useAuth()
  if (loading) return null
  if (!user)   return <Navigate to="/login" replace/>
  return <Navigate to={user.role === 'admin' ? '/dashboard' : '/workspace'} replace/>
}
