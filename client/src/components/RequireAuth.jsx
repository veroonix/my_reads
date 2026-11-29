import { Navigate, useLocation } from 'react-router-dom'
import { buildLoginUrl } from '../utils/returnUrl'

function RequireAuth({ isAuthenticated, children }) {
  const location = useLocation()

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}`
    return <Navigate to={buildLoginUrl(returnTo)} replace />
  }

  return children
}

export default RequireAuth
