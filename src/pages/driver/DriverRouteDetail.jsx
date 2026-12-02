import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  MapPin,
  MapPinned,
  Navigation,
  PackageCheck,
  RotateCw,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import Loader from '../../components/ui/Loader'
import RouteMap from '../../components/map/RouteMap'
import useRiderLocation from '../../hooks/useRiderLocation'
import {
  acceptRiderAssignment,
  declineRiderAssignment,
  getRiderRoute,
  prepareDeliveryVerification,
  updateStopStatus,
  verifyDeliveryOtp,
} from '../../lib/api'
import {
  driverNextStopAction,
  driverRouteIsAccepted,
  driverRouteLabel,
  driverStopCanVerify,
  driverStopDisplayMeta,
  driverStopLabel,
} from '../../lib/driverStatus'
import { ROUTES } from '../../lib/routes'

const POLL_MS = 15000

const FINISHED_STATUSES = ['completed', 'cancelled', 'rejected', 'declined']

const LOCATION_META = {
  idle: { label: 'Waiting for GPS', dot: 'bg-[var(--color-paper-faint)]' },
  live: { label: 'Live location', dot: 'bg-[var(--color-emerald)]' },
  denied: { label: 'Location sharing off', dot: 'bg-[var(--color-dispatch-orange)]' },
  unsupported: { label: 'Location unavailable', dot: 'bg-[var(--color-paper-faint)]' },
  error: { label: 'Location retrying', dot: 'bg-[var(--color-dispatch-orange)]' },
}

const STOP_TONE_CLASS = {
  complete: 'bg-[var(--color-emerald)]/15 text-[var(--color-mint)]',
  active: 'bg-[var(--color-route-cyan)]/15 text-[var(--color-route-cyan)]',
  attention: 'bg-[var(--color-dispatch-orange)]/15 text-[var(--color-dispatch-orange-bright)]',
  neutral: 'bg-white/[0.07] text-[var(--color-paper-dim)]',
}

function StopStatus({ stop }) {
  const meta = driverStopDisplayMeta(stop)
  return (
    <span
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ${
        STOP_TONE_CLASS[meta.tone] ?? STOP_TONE_CLASS.neutral
      }`}
    >
      {meta.tone === 'complete' ? <Check size={13} /> : <Clock3 size={13} />}
      {meta.label}
    </span>
  )
}

const DriverRouteDetail = () => {
  const { routeRunId } = useParams()
  const navigate = useNavigate()

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [responding, setResponding] = useState('')
  const [busyStop, setBusyStop] = useState('')
  const [otpFor, setOtpFor] = useState(null)
  const [otpValue, setOtpValue] = useState('')
  const [showMap, setShowMap] = useState(true)
  const [recenterSignal, setRecenterSignal] = useState(0)
  const mounted = useRef(true)

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!routeRunId) return
      if (silent) setRefreshing(true)
      else setLoading(true)
      setError('')
      try {
        const result = await getRiderRoute(routeRunId, '')
        if (mounted.current) setData(result)
      } catch (err) {
        if (mounted.current) setError(err.message || 'Failed to load this route.')
      } finally {
        if (mounted.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [routeRunId],
  )

  useEffect(() => {
    mounted.current = true
    load()
    const interval = setInterval(() => load({ silent: true }), POLL_MS)
    return () => {
      mounted.current = false
      clearInterval(interval)
    }
  }, [load])

  const route = data?.route
  const stops = data?.stops ?? []
  const assignmentStatus = route?.assignment?.status
  const routeStatus = route?.routeStatus
  const finished = FINISHED_STATUSES.includes(assignmentStatus) || FINISHED_STATUSES.includes(routeStatus)
  const accepted = !finished && driverRouteIsAccepted(routeStatus, assignmentStatus)

  const { position: livePosition, state: locationState } = useRiderLocation(
    routeRunId,
    accepted,
  )

  const completed = stops.filter(
    (s) => s.status === 'delivered' || s.status === 'completed',
  ).length
  const total = route?.stopCount ?? stops.length
  const pct = total ? Math.round((completed / total) * 100) : 0
  const nextStopId = stops.find(
    (s) => !['delivered', 'completed', 'failed', 'skipped'].includes(s.status),
  )?.routeTaskId

  const mapPosition = livePosition
    ? {
        lat: livePosition.lat,
        lng: livePosition.lng,
        headingDegrees: livePosition.headingDegrees,
      }
    : data?.lastPosition ?? null

  const mapStops = stops
    .filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng))
    .map((stop) => ({ ...stop, name: stop.recipientName }))

  const locationMeta = LOCATION_META[locationState] ?? LOCATION_META.idle

  const respond = async (decision) => {
    if (responding) return
    setResponding(decision)
    setError('')
    try {
      if (decision === 'accept') {
        await acceptRiderAssignment(routeRunId, '')
        await load({ silent: true })
      } else {
        await declineRiderAssignment(routeRunId, '')
        navigate(ROUTES.driverRoutes, { replace: true })
      }
    } catch (err) {
      setError(err.message || `Failed to ${decision} this route.`)
    } finally {
      setResponding('')
    }
  }

  const act = async (stop, action) => {
    if (busyStop) return
    setBusyStop(stop.orderId)
    setError('')
    setNotice('')
    try {
      if (action.kind === 'status') {
        await updateStopStatus(routeRunId, '', stop.orderId, action.status)
        setNotice(`Stop ${stop.stopNumber} — ${driverStopLabel(action.status).toLowerCase()}.`)
      } else if (action.kind === 'prepare') {
        const result = await prepareDeliveryVerification(routeRunId, '', stop.orderId)
        setOtpFor(stop.orderId)
        setOtpValue('')
        setNotice(
          result.testCode
            ? `Test code: ${result.testCode}. Ask the customer to read theirs out.`
            : 'Verification code sent to the customer over WhatsApp. Ask them to read it out.',
        )
      } else if (action.kind === 'verify') {
        await verifyDeliveryOtp(routeRunId, '', stop.orderId, otpValue)
        setOtpFor(null)
        setOtpValue('')
        setNotice('Code verified. You can now mark the delivery complete.')
      } else if (action.kind === 'deliver') {
        await updateStopStatus(routeRunId, '', stop.orderId, 'delivered')
        setNotice(`Stop ${stop.stopNumber} delivered.`)
      }
      await load({ silent: true })
    } catch (err) {
      setError(err.message || 'That action could not be completed.')
    } finally {
      setBusyStop('')
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(ROUTES.driverRoutes)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-medium text-[var(--color-paper-dim)] active:scale-95"
        >
          <ArrowLeft size={18} /> Routes
        </button>
        <button
          type="button"
          onClick={() => load({ silent: true })}
          aria-label="Refresh route"
          disabled={refreshing}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--color-border-subtle)] text-[var(--color-paper-dim)] active:scale-95 disabled:opacity-60"
        >
          <RotateCw size={17} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </div>

      {loading && !data ? (
        <div className="flex min-h-64 items-center justify-center">
          <Loader size={28} />
        </div>
      ) : error && !data ? (
        <section className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] p-5">
          <Alert tone="error">{error}</Alert>
          <p className="text-sm leading-6 text-[var(--color-paper-dim)]">
            This route may no longer be assigned to you. Ask dispatch to confirm
            your assignment.
          </p>
          <Button variant="secondary" onClick={() => load()}>
            <RotateCw size={16} /> Try again
          </Button>
        </section>
      ) : (
        <>
          <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--soft-fill)] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--color-paper-faint)]">
                  Route
                </p>
                <h1 className="mt-1 text-xl font-semibold">Route details</h1>
                <p className="mt-1 text-sm text-[var(--color-paper-dim)]">
                  Assigned to {route?.riderName}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--color-paper-dim)]">
                  <Navigation size={14} />
                  {route?.delayMinutes
                    ? `${route.delayMinutes} min reported delay`
                    : 'No reported delays'}
                </p>
              </div>
              <span className="rounded-full border border-[var(--color-route-cyan)]/30 bg-[var(--soft-fill)] px-3 py-1.5 text-xs font-medium text-[var(--color-route-cyan)]">
                {driverRouteLabel(routeStatus, assignmentStatus)}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-[var(--color-paper-dim)]">
                {completed} of {total} stops complete
              </span>
              <span className="font-semibold text-[var(--color-route-cyan)]">{pct}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[var(--color-route-cyan)] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </section>

          {error && (
            <div className="mt-4">
              <Alert tone="error">{error}</Alert>
            </div>
          )}

          {notice && !error && (
            <div className="mt-4">
              <Alert tone="neutral">{notice}</Alert>
            </div>
          )}

          {assignmentStatus === 'pending' && (
            <section className="mt-4 rounded-2xl border border-[var(--color-route-cyan)]/40 bg-[var(--color-route-cyan)]/[0.06] p-5">
              <p className="text-sm font-semibold">New route assignment</p>
              <p className="mt-1 text-sm leading-5 text-[var(--color-paper-dim)]">
                Review the stops below, then accept to unlock the live map and
                start sharing your location with dispatch.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Button
                  className="min-h-12"
                  disabled={Boolean(responding)}
                  onClick={() => respond('accept')}
                >
                  {responding === 'accept' ? (
                    <Loader size={16} />
                  ) : (
                    <>
                      <Check size={16} /> Accept route
                    </>
                  )}
                </Button>
                <Button
                  variant="secondary"
                  className="min-h-12"
                  disabled={Boolean(responding)}
                  onClick={() => respond('decline')}
                >
                  {responding === 'decline' ? (
                    <Loader size={16} />
                  ) : (
                    <>
                      <X size={16} /> Decline
                    </>
                  )}
                </Button>
              </div>
            </section>
          )}

          <section className="mt-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-[var(--color-paper-faint)]">
                <MapPinned size={15} /> Live map
              </h2>
              {accepted && (
                <button
                  type="button"
                  onClick={() => setShowMap((value) => !value)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-paper-dim)]"
                >
                  {showMap ? 'Hide' : 'Show'}
                  <ChevronDown
                    size={14}
                    className={showMap ? 'rotate-180 transition-transform' : 'transition-transform'}
                  />
                </button>
              )}
            </div>

            {accepted ? (
              <>
                {showMap && (
                  <div className="relative h-[300px] overflow-hidden rounded-2xl border border-[var(--color-border-subtle)]">
                    <RouteMap
                      stops={mapStops}
                      track={data?.track ?? []}
                      position={mapPosition}
                      recenterSignal={recenterSignal}
                    />
                    <div className="pointer-events-none absolute left-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface)]/95 px-3 py-1.5 text-[11px] font-medium text-[var(--color-paper-dim)] shadow-sm backdrop-blur">
                      <span className={`h-2 w-2 rounded-full ${locationMeta.dot}`} />
                      {locationMeta.label}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecenterSignal((value) => value + 1)}
                      disabled={!mapPosition}
                      aria-label="Center map on my location"
                      className="absolute bottom-3 right-3 z-[500] inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface)]/95 px-3 text-xs font-medium text-[var(--color-paper-dim)] shadow-sm backdrop-blur active:scale-95 disabled:opacity-50"
                    >
                      <Navigation size={14} /> Center on me
                    </button>
                  </div>
                )}
                {locationState === 'denied' && (
                  <p className="mt-2 text-xs leading-5 text-[var(--color-dispatch-orange-bright)]">
                    Location sharing is off. Enable location access in your browser
                    so dispatch can follow your route.
                  </p>
                )}
                {locationState === 'unsupported' && (
                  <p className="mt-2 text-xs leading-5 text-[var(--color-paper-dim)]">
                    This browser cannot share live location.
                  </p>
                )}
              </>
            ) : (
              !finished && (
                <div className="rounded-2xl border border-dashed border-[var(--color-border-subtle)] px-4 py-8 text-center">
                  <MapPinned className="mx-auto text-[var(--color-paper-faint)]" size={24} />
                  <p className="mt-3 text-sm text-[var(--color-paper-dim)]">
                    Accept the route to unlock the live map and start sharing your
                    location.
                  </p>
                </div>
              )
            )}
          </section>

          <section className="mt-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-paper-faint)]">
              Stops
            </h2>

            {!stops.length ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-border-subtle)] px-4 py-10 text-center">
                <PackageCheck className="mx-auto text-[var(--color-paper-faint)]" size={24} />
                <p className="mt-3 text-sm text-[var(--color-paper-dim)]">
                  No stops have been added to this route yet.
                </p>
              </div>
            ) : (
              <ol className="space-y-3">
                {stops.map((stop) => {
                  const isNext = stop.routeTaskId === nextStopId
                  const delivered =
                    stop.status === 'delivered' ||
                    stop.status === 'completed' ||
                    stop.orderStatus === 'delivered'
                  const verified = stop.verificationState === 'verified'
                  const nextAction = driverNextStopAction(stop)
                  const canVerify = !delivered && !verified && driverStopCanVerify(stop)
                  const busy = busyStop === stop.orderId
                  return (
                    <li
                      key={stop.routeTaskId}
                      className={`rounded-2xl border p-4 ${
                        isNext
                          ? 'border-[var(--color-route-cyan)]/40 bg-[var(--color-route-cyan)]/[0.06]'
                          : 'border-[var(--color-border-subtle)] bg-[var(--soft-fill)]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--soft-fill)] font-mono text-sm font-semibold text-[var(--color-route-cyan)]">
                          {stop.stopNumber}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-sm font-semibold">
                              {stop.recipientName}
                            </p>
                            <StopStatus stop={stop} />
                          </div>
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[var(--color-paper-dim)]">
                            <MapPin size={13} className="mt-0.5 shrink-0" />
                            <span className="min-w-0">
                              {stop.dropoffAddress || stop.dropoffNeighborhood}
                              {stop.zone ? ` · ${stop.zone}` : ''}
                            </span>
                          </p>
                          <p className="mt-1 truncate text-xs text-[var(--color-paper-faint)]">
                            {stop.trackingId}
                            {stop.paymentType ? ` · ${stop.paymentType.replaceAll('_', ' ')}` : ''}
                          </p>
                        </div>
                      </div>

                      {accepted && !delivered && (
                        <div className="mt-3 space-y-3 border-t border-[var(--color-border-subtle)] pt-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {nextAction && (
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  act(stop, { kind: 'status', status: nextAction.status })
                                }
                              >
                                {busy ? (
                                  <Loader size={13} />
                                ) : (
                                  <Navigation size={13} />
                                )}{' '}
                                {nextAction.label}
                              </Button>
                            )}
                            {canVerify && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={busy}
                                onClick={() => act(stop, { kind: 'prepare' })}
                              >
                                <ShieldCheck size={13} />
                                {otpFor === stop.orderId ? 'New code' : 'Get customer code'}
                              </Button>
                            )}
                            {verified && (
                              <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[var(--color-emerald)]/15 px-3 text-xs font-medium text-[var(--color-mint)]">
                                <CheckCircle2 size={13} /> Code verified
                              </span>
                            )}
                            {verified && (
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() => act(stop, { kind: 'deliver' })}
                              >
                                {busy ? (
                                  <Loader size={13} />
                                ) : (
                                  <TriangleAlert size={13} />
                                )}{' '}
                                Mark delivered
                              </Button>
                            )}
                          </div>
                          {otpFor === stop.orderId && !verified && (
                            <div className="flex gap-2">
                              <input
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                maxLength={6}
                                value={otpValue}
                                onChange={(event) =>
                                  setOtpValue(event.target.value.replace(/\D/g, ''))
                                }
                                placeholder="Customer's 6-digit code"
                                aria-label={`Verification code for stop ${stop.stopNumber}`}
                                className="min-w-0 flex-1 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-paper)] outline-none focus:border-[var(--color-route-cyan)]"
                              />
                              <Button
                                size="sm"
                                disabled={otpValue.length !== 6 || busy}
                                onClick={() => act(stop, { kind: 'verify' })}
                              >
                                {busy ? <Loader size={13} /> : <ShieldCheck size={13} />}{' '}
                                Verify
                              </Button>
                            </div>
                          )}
                        </div>
                      )}

                      {isNext && (
                        <p className="mt-3 flex items-center gap-1.5 border-t border-[var(--color-border-subtle)] pt-3 text-xs font-medium text-[var(--color-route-cyan)]">
                          <ChevronRight size={14} /> Next stop
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default DriverRouteDetail
