import { Navigate, useLocation } from 'react-router-dom'
import { AUTH_STATUS } from '../auth/AuthContext'
import { useAuth } from '../auth/useAuth'
import { AuthLoadingScreen } from './RequireAuth'

function RequireRole({ allowedRoles = [], children }) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === AUTH_STATUS.INITIALIZING) {
    return <AuthLoadingScreen />
  }

  if (status !== AUTH_STATUS.AUTHENTICATED || !user) {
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

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/forbidden" replace />
  }

  return children
}

export default RequireRole
