import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { SkeletonCard } from '../components'
import { useAuth } from '../store/AuthContext'

interface ProtectedRouteProps {
  allowedRoles?: string[]
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, isBootstrapping, user, isStaff } = useAuth()
  const location = useLocation()

  if (isBootstrapping) {
    return (
      <div className="mx-auto grid max-w-4xl gap-4 p-6 sm:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = (user?.role || 'Owner').toLowerCase()
    const permitted = allowedRoles.some((r) => r.toLowerCase() === userRole)
    if (!permitted) {
      return <Navigate to={isStaff ? '/home' : '/'} replace />
    }
  }

  return <Outlet />
}
