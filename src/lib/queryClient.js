import { QueryClient } from '@tanstack/react-query'

/**
 * Central query keys. Keeping them in one place makes cache invalidation
 * predictable across pages and mutations.
 */
export const queryKeys = {
  account: ['account'],
  dashboard: ['business', 'dashboard'],
  reports: ['business', 'reports'],
  activityFeed: (page) => ['business', 'activity', page],
  deliveryFlow: (page) => ['business', 'delivery-flow', page],
  routeRuns: ['business', 'routes'],
  routeMonitor: (routeRunId) => ['business', 'route-monitor', routeRunId],
  dispatch: ['business', 'dispatch'],
  communicationsRoutes: ['business', 'communications', 'routes'],
  communicationsConversation: (routeRunId) =>
    ['business', 'communications', 'conversation', routeRunId],
  driverMe: ['driver', 'me'],
  driverRoutes: ['driver', 'routes'],
  driverRoute: (routeRunId) => ['driver', 'route', routeRunId],
  riderRoute: (routeRunId, token) => ['rider', 'route', routeRunId, token ?? ''],
  riderMessages: (routeRunId, token) => ['rider', 'messages', routeRunId, token ?? ''],
  tracking: (token) => ['tracking', token],
}

/**
 * Query client defaults:
 * - `staleTime` keeps navigation snappy without showing stale data for long.
 * - Background refetching pauses when the tab is hidden (React Query default),
 *   matching the old `usePolling` behaviour.
 * - Auth/session queries override `retry` to fail fast.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        gcTime: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: 0,
      },
    },
  })
}

export const queryClient = createQueryClient()
