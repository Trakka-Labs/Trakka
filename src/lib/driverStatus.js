// Driver-portal vocabulary. The backend hands us two different statuses:
//   route/assignment status  — pending → accepted → active → completed
//   route-task status        — per stop, pending until the rider starts it
// Acceptance is route-level, so a stop is still `pending` after accepting.
// These helpers keep the portal from leaking raw enum values and give the
// route screen a consistent sequence of rider actions.

export const DRIVER_STOP_META = {
  pending: { label: 'Scheduled', tone: 'neutral' },
  pickup_in_progress: { label: 'At pickup', tone: 'active' },
  picked_up: { label: 'Picked up', tone: 'active' },
  active: { label: 'En route', tone: 'active' },
  in_transit: { label: 'En route', tone: 'active' },
  arriving: { label: 'Arriving', tone: 'active' },
  completed: { label: 'Delivered', tone: 'complete' },
  delivered: { label: 'Delivered', tone: 'complete' },
  failed: { label: 'Failed', tone: 'attention' },
  returned: { label: 'Returned', tone: 'attention' },
  skipped: { label: 'Skipped', tone: 'neutral' },
}

export const DRIVER_STOP_TERMINAL = new Set([
  'completed',
  'delivered',
  'failed',
  'skipped',
])

export function driverStopMeta(status) {
  return (
    DRIVER_STOP_META[status] ?? {
      label: String(status ?? '—').replaceAll('_', ' '),
      tone: 'neutral',
    }
  )
}

/**
 * The route-task row is coarse: every in-progress rider action is stored as
 * `active`, so the order status is the only source that distinguishes
 * "in transit" from "arriving". Prefer it when it is more specific.
 */
export function driverStopDisplayMeta(stop) {
  const orderStatus = stop?.orderStatus
  if (orderStatus && DRIVER_STOP_META[orderStatus]) {
    return DRIVER_STOP_META[orderStatus]
  }
  return driverStopMeta(stop?.status)
}

const ORDER_TERMINAL = new Set(['delivered', 'failed', 'returned', 'cancelled'])
const ORDER_ARRIVED = new Set(['arriving'])

export function driverStopLabel(status) {
  return driverStopMeta(status).label
}

/**
 * The next order status the rider can move this stop to, or null when the stop
 * is finished or waiting on delivery confirmation.
 */
export function driverNextStopAction(stop) {
  const status = stop?.status
  const orderStatus = stop?.orderStatus
  if (DRIVER_STOP_TERMINAL.has(status)) return null
  if (ORDER_TERMINAL.has(orderStatus) || ORDER_ARRIVED.has(orderStatus)) return null
  if (orderStatus === 'in_transit') {
    return { status: 'arriving', label: 'Arrived' }
  }
  if (orderStatus === 'pickup_in_progress' || orderStatus === 'picked_up') {
    return { status: 'in_transit', label: 'On the way' }
  }
  return { status: 'in_transit', label: 'Start delivery' }
}

/** True once the rider is on the way and can request the customer's code. */
export function driverStopCanVerify(stop) {
  const status = stop?.status
  const orderStatus = stop?.orderStatus
  if (DRIVER_STOP_TERMINAL.has(status)) return false
  if (ORDER_TERMINAL.has(orderStatus)) return false
  return ['in_transit', 'arriving', 'active', 'pickup_in_progress', 'picked_up'].includes(
    orderStatus,
  )
}

const ROUTE_STATUS_LABELS = {
  draft: 'Draft',
  dispatched: 'Dispatched',
  pending: 'Assigned',
  accepted: 'Active',
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected: 'Declined',
  declined: 'Declined',
}

/**
 * Human label for the route itself, preferring the assignment state because
 * route_runs can trail it (e.g. still "pending" on older rows).
 */
export function driverRouteLabel(routeStatus, assignmentStatus) {
  if (assignmentStatus === 'pending') return 'Assigned'
  if (assignmentStatus === 'accepted') return 'Active'
  if (assignmentStatus === 'rejected' || assignmentStatus === 'declined') return 'Declined'
  const status = routeStatus || assignmentStatus
  return ROUTE_STATUS_LABELS[status] ?? String(status ?? '—').replaceAll('_', ' ')
}

export function driverRouteIsOpen(routeStatus, assignmentStatus) {
  return (
    ['pending', 'accepted', 'active', 'paused', 'dispatched'].includes(routeStatus) ||
    ['pending', 'accepted'].includes(assignmentStatus)
  )
}

export function driverRouteIsAccepted(routeStatus, assignmentStatus) {
  return (
    ['accepted', 'active', 'paused', 'dispatched'].includes(routeStatus) ||
    ['accepted'].includes(assignmentStatus)
  )
}
