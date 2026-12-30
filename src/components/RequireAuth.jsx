import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { AUTH_STATUS } from '../auth/AuthContext'
import { useAuth } from '../auth/useAuth'

export function AuthLoadingScreen() {
  return (
    <main
      className="auth-page auth-loading-page"
      role="status"
      aria-live="polite"
    >
      <div className="auth-loading-card">
        <span className="auth-loading-spinner" aria-hidden="true" />
        <p>Checking your session...</p>
      </div>
    </main>
  )
}

function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === AUTH_STATUS.INITIALIZING) {
    return <AuthLoadingScreen />
  }

  if (status !== AUTH_STATUS.AUTHENTICATED) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    )
  }

  return <Outlet />
}

export default RequireAuth
