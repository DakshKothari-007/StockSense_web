import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../store/AuthContext'

export function PublicOnlyRoute() {
  const { isAuthenticated, isStaff } = useAuth()

  if (isAuthenticated) {
    return <Navigate to={isStaff ? '/home' : '/'} replace />
  }

  return <Outlet />
}
