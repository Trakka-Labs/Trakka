import { useEffect, useRef, useState } from 'react'
import { sendRiderPing } from '../lib/api'

// watchPosition can fire several times a second; cap uploads to keep within the
// API rate limit while still giving the business dashboard a smooth trail.
const MIN_PING_INTERVAL_MS = 6_000

function newEventId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

/**
 * Streams the rider's GPS position to the backend while `enabled` is true and
 * returns the local fix for the on-screen map.
 *
 * Works with the driver portal session cookie (no route token needed) because
 * the ping endpoint accepts either a token or the rider session.
 */
export default function useRiderLocation(routeRunId, enabled) {
  const [position, setPosition] = useState(null)
  // idle | live | denied | unsupported | error
  const [state, setState] = useState('idle')
  const lastSentRef = useRef(0)
  const eventIdRef = useRef(null)

  useEffect(() => {
    if (!enabled || !routeRunId) {
      setState('idle')
      return undefined
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setState('unsupported')
      return undefined
    }

    if (!eventIdRef.current) eventIdRef.current = newEventId()

    let cancelled = false
    const watchId = navigator.geolocation.watchPosition(
      (fix) => {
        if (cancelled) return
        const heading = Number.isFinite(fix.coords.heading) ? fix.coords.heading : null
        const next = {
          lat: fix.coords.latitude,
          lng: fix.coords.longitude,
          accuracy: fix.coords.accuracy || 50,
          headingDegrees: heading,
          capturedAt: new Date(fix.timestamp).toISOString(),
        }
        setPosition(next)

        const now = Date.now()
        if (now - lastSentRef.current < MIN_PING_INTERVAL_MS) {
          setState('live')
          return
        }
        lastSentRef.current = now

        sendRiderPing(routeRunId, '', {
          eventId: eventIdRef.current,
          lat: next.lat,
          lng: next.lng,
          accuracy: next.accuracy,
          speed: Number.isFinite(fix.coords.speed) ? fix.coords.speed : undefined,
          heading: heading ?? undefined,
          capturedAt: next.capturedAt,
        })
          .then(() => {
            if (cancelled) return
            eventIdRef.current = newEventId()
            setState('live')
          })
          .catch(() => {
            if (!cancelled) setState('error')
          })
      },
      () => {
        if (!cancelled) setState('denied')
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    )

    return () => {
      cancelled = true
      navigator.geolocation.clearWatch(watchId)
    }
  }, [routeRunId, enabled])

  return { position, state }
}
