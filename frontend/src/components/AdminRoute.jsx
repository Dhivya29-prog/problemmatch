import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'

export default function AdminRoute() {
  const { user, loading: authLoading } = useAuth()
  const [checkingRole, setCheckingRole] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    let active = true

    async function checkAdmin() {
      if (!user) {
        if (active) {
          setIsAdmin(false)
          setCheckingRole(false)
        }
        return
      }

      setCheckingRole(true)
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle()

      if (!active) return
      setIsAdmin(!error && data?.role === 'admin')
      setCheckingRole(false)
    }

    checkAdmin()
    return () => {
      active = false
    }
  }, [user])

  if (authLoading || checkingRole) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm font-medium text-slate-600">
          Verifying admin access...
        </p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
