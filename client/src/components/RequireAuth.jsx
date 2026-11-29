import { Navigate, useLocation } from 'react-router-dom'
import { buildLoginUrl } from '../utils/returnUrl'

function RequireAuth({ status, children }) {
  const location = useLocation()

  // Не редиректим, пока silent auth не завершён.
  if (status === 'loading') {
    return <div className="page-loading">Проверяем сессию…</div>
  }

  if (status !== 'authenticated') {
    const returnTo = `${location.pathname}${location.search}`
    return <Navigate to={buildLoginUrl(returnTo)} replace />
  }

  return children
}

export default RequireAuth
