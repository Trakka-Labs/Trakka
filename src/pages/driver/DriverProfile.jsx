import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useDriverAuth } from '../../context/DriverAuthContext'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { ROUTES } from '../../lib/routes'

const DriverProfile = () => {
  const navigate = useNavigate()
  const { user, logout } = useDriverAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogout = async () => {
    setLoading(true)
    setError('')
    try {
      await logout()
      navigate(ROUTES.driverLogin, { replace: true })
    } catch {
      setError('Failed to sign out. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6">
      <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>

      <div className="mt-5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--soft-fill)] p-5">
        <dl className="space-y-4">
          <div>
            <dt className="text-xs uppercase tracking-wider text-[var(--color-paper-faint)]">
              Name
            </dt>
            <dd className="mt-1 font-medium">{user?.displayName || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[var(--color-paper-faint)]">
              Phone
            </dt>
            <dd className="mt-1 font-medium">{user?.phone || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[var(--color-paper-faint)]">
              Businesses
            </dt>
            <dd className="mt-1 font-medium">
              {user?.businesses?.length
                ? user.businesses.map((b) => b.name).join(', ')
                : '—'}
            </dd>
          </div>
        </dl>
      </div>

      {error && (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      <Button className="mt-6 min-h-12 w-full" onClick={handleLogout} disabled={loading}>
        {loading ? <Loader size={16} /> : 'Sign out'}
      </Button>
    </div>
  )
}

export default DriverProfile
