import { Navigate } from 'react-router'
import { DriverAuthProvider, useDriverAuth } from '../../context/DriverAuthContext'
import DriverShell from './DriverShell'
import Loader from '../ui/Loader'
import { ROUTES } from '../../lib/routes'

function Gate() {
  const { user, loading } = useDriverAuth()

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--color-ink)]">
        <Loader size={28} className="text-[var(--color-paper-faint)]" />
      </div>
    )
  }

  if (!user) return <Navigate to={ROUTES.driverLogin} replace />

  return <DriverShell />
}

export default function DriverGuard() {
  return (
    <DriverAuthProvider>
      <Gate />
    </DriverAuthProvider>
  )
}
