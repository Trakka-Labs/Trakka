import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router'
import { useDriverAuth } from '../../context/DriverAuthContext'
import { getDriverRoutes } from '../../lib/api'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { ROUTES, driverRouteDetailRoute } from '../../lib/routes'
import { driverRouteIsOpen, driverRouteLabel } from '../../lib/driverStatus'

function isOpenRoute(route) {
  return driverRouteIsOpen(route.routeStatus, route.assignmentStatus)
}

function routeStatusLabel(route) {
  return driverRouteLabel(route.routeStatus, route.assignmentStatus)
}

function RouteCard({ route }) {
  const isActive = isOpenRoute(route)
  const total = route.stopCount || 0
  const done = route.completedCount || 0
  const pct = total ? Math.round((done / total) * 100) : 0

  return (
    <li>
      <Link
        to={driverRouteDetailRoute(route.id)}
        className="block rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--soft-fill)] p-4 transition-colors active:scale-[0.99] hover:border-[var(--color-route-cyan)]/40"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{route.businessName}</p>
            <p className="mt-1 text-xs capitalize text-[var(--color-paper-dim)]">
              {routeStatusLabel(route)} · {done}/{total} stops
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
              isActive
                ? 'bg-[var(--color-emerald)]/15 text-[var(--color-mint)]'
                : 'bg-white/[0.07] text-[var(--color-paper-dim)]'
            }`}
          >
            {routeStatusLabel(route)}
          </span>
        </div>
        {total > 0 && (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[var(--color-route-cyan)]"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </Link>
    </li>
  )
}

const DriverHome = () => {
  const navigate = useNavigate()
  const { user, logout } = useDriverAuth()
  const [routes, setRoutes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    getDriverRoutes()
      .then((result) => {
        if (active) setRoutes(result.routes || [])
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load routes.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleLogout = async () => {
    setSigningOut(true)
    await logout()
    navigate(ROUTES.driverLogin, { replace: true })
  }

  const activeRoutes = routes.filter(isOpenRoute)
  const otherRoutes = routes.filter((r) => !isOpenRoute(r))

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-route-cyan)]">
            Rider portal
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Hello, {user?.displayName?.split(' ')[0] || 'rider'}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-paper-dim)]">
            {user?.businesses?.length
              ? `Delivering for ${user.businesses.map((b) => b.name).join(', ')}`
              : 'Your delivery assignments'}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout} disabled={signingOut}>
          {signingOut ? 'Signing out…' : 'Sign out'}
        </Button>
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center">
          <Loader size={28} />
        </div>
      ) : error ? (
        <div className="mt-6">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : !routes.length ? (
        <section className="mt-8 rounded-2xl border border-dashed border-[var(--color-border-subtle)] px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">No routes yet</h2>
          <p className="mt-2 text-sm text-[var(--color-paper-dim)]">
            Contact your dispatch team to receive your first assignment.
          </p>
        </section>
      ) : (
        <div className="mt-6 space-y-6">
          {activeRoutes.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-paper-faint)]">
                Active now
              </h2>
              <ul className="space-y-3">
                {activeRoutes.map((route) => (
                  <RouteCard key={route.id} route={route} />
                ))}
              </ul>
            </section>
          )}

          {otherRoutes.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-paper-faint)]">
                Recent
              </h2>
              <ul className="space-y-3">
                {otherRoutes.map((route) => (
                  <RouteCard key={route.id} route={route} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default DriverHome
