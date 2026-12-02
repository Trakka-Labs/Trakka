export const RIDER_ROUTE_CONTEXT_KEY = 'trakka-rider-route'

function readStoredContext() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(RIDER_ROUTE_CONTEXT_KEY) || 'null')
    return stored && typeof stored.routeRunId === 'string'
      ? { routeRunId: stored.routeRunId, token: typeof stored.token === 'string' ? stored.token : '' }
      : { routeRunId: '', token: '' }
  } catch {
    return { routeRunId: '', token: '' }
  }
}

function persistContext(routeRunId, token) {
  if (!routeRunId) return
  if (token) sessionStorage.setItem(`trakka-rider-route-access:${routeRunId}`, token)
  sessionStorage.setItem(RIDER_ROUTE_CONTEXT_KEY, JSON.stringify({ routeRunId, token }))
}

export function readRiderRouteContext() {
  const params = new URLSearchParams(window.location.hash.slice(1))
  const hashRoute = params.get('route') || ''
  const hashToken = params.get('access') || ''
  const stored = readStoredContext()
  const routeRunId = hashRoute || stored.routeRunId
  const token = hashRoute
    ? hashToken || sessionStorage.getItem(`trakka-rider-route-access:${hashRoute}`) || (
      stored.routeRunId === hashRoute ? stored.token : ''
    )
    : stored.token

  if (routeRunId) persistContext(routeRunId, token)
  if (window.location.hash) {
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}`,
    )
  }
  return { routeRunId, token }
}

export function riderDashboardHref(routeRunId, token = '') {
  if (!routeRunId) return '/rider/dashboard'
  const params = new URLSearchParams({ route: routeRunId })
  if (token) params.set('access', token)
  return `/rider/dashboard#${params.toString()}`
}

export function storedRiderDashboardHref() {
  const { routeRunId, token } = readStoredContext()
  return routeRunId ? riderDashboardHref(routeRunId, token) : null
}

export function riderRouteToken(routeRunId) {
  const context = readRiderRouteContext()
  if (context.routeRunId === routeRunId && context.token) return context.token
  return sessionStorage.getItem(`trakka-rider-route-access:${routeRunId}`)
    || (context.routeRunId === routeRunId ? context.token : '')
}
