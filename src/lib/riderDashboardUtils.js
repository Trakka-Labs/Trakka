const TERMINAL_STOP_STATUSES = new Set(['completed', 'failed', 'skipped', 'delivered'])
const TERMINAL_ROUTE_STATUSES = new Set(['completed', 'cancelled', 'rejected'])
const ACTIVE_ROUTE_STATUSES = new Set(['accepted', 'active', 'paused'])

export function getNextRiderStops(stops = [], limit = 3) {
  const count = Math.max(0, Math.floor(Number(limit) || 0))
  return stops
    .filter((stop) => !TERMINAL_STOP_STATUSES.has(stop.status))
    .slice(0, count)
}

export function isCompletedRiderStop(status) {
  return status === 'completed' || status === 'delivered'
}

export function shouldTrackRiderLocation(route) {
  if (!route || Number(route.stopCount) <= 0) return false
  if (route.routeStatus === 'active' || route.routeStatus === 'accepted') return true
  return route.routeStatus === 'pending' && route.assignment?.status === 'accepted'
}

export function riderDashboardPollInterval(route) {
  const routeStatus = route?.routeStatus
  const assignmentStatus = route?.assignment?.status

  if (TERMINAL_ROUTE_STATUSES.has(routeStatus) || TERMINAL_ROUTE_STATUSES.has(assignmentStatus)) {
    return 60_000
  }
  if (routeStatus === 'pending' && assignmentStatus !== 'accepted') return 7_000
  if (ACTIVE_ROUTE_STATUSES.has(routeStatus) || assignmentStatus === 'accepted') return 20_000
  return 15_000
}

export function riderWorkspacePollInterval(tab) {
  return tab === 'chat' ? 10_000 : 15_000
}
