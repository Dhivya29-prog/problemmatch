import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute() {
  const { user, loading, profileComplete, profileLoading } = useAuth()
  const location = useLocation()

  if (loading || (user && (profileLoading || profileComplete === null))) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-sm font-medium text-slate-600">
          Checking session...
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (profileComplete === false && location.pathname !== '/profile') {
    return <Navigate to="/profile" replace />
  }

  return <Outlet />
}
