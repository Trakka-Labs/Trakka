const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function request(path, options = {}) {
  const { headers = {}, body, ...requestOptions } = options
  // Fastify rejects `content-type: application/json` with an empty body, so
  // only declare JSON when a body is actually being sent (POST endpoints like
  // rider accept/decline and batch cancel are body-less).
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { body }),
    ...requestOptions,
  })

  const payload = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const message = payload?.error?.message
    if (response.status === 404 && path === '/auth/google/config') {
      throw new Error('Google authentication route is unavailable. Rebuild and restart the backend.')
    }
    if (response.status === 404 && path.startsWith('/communications/')) {
      throw new Error('Communications routes are unavailable. Restart the backend with "npm run dev:backend".')
    }
    throw new Error(
      Array.isArray(message) ? message.join(' ') : message || 'The backend could not complete this request.',
    )
  }
  return payload
}

const json = (body) => JSON.stringify(body)

export async function registerBusiness(values) {
  const { account } = await request('/auth/register', {
    method: 'POST',
    body: json(values),
  })
  return account
}

export async function loginBusiness(values) {
  const { account } = await request('/auth/login', {
    method: 'POST',
    body: json(values),
  })
  return account
}

export function getGoogleAuthenticationConfig() {
  return request('/auth/google/config')
}

export async function authenticateWithGoogle({ credential, intent }) {
  const { account } = await request('/auth/google', {
    method: 'POST',
    body: json({ credential, intent }),
  })
  return account
}

export async function getCurrentAccount() {
  const { account } = await request('/auth/me')
  return account
}

export async function logoutBusiness() {
  await request('/auth/logout', { method: 'POST', body: '{}' })
}

export async function requestPasswordReset({ email }) {
  return request('/auth/password/forgot', {
    method: 'POST',
    body: json({ email }),
  })
}

export async function verifyOtp({ email, code }) {
  return request('/auth/password/verify', {
    method: 'POST',
    body: json({ email, code }),
  })
}

export async function resetPassword({ email, password, resetToken }) {
  return request('/auth/password/reset', {
    method: 'POST',
    body: json({ email, password, resetToken }),
  })
}

export async function getBusinessProfile() {
  const { business } = await request('/businesses/current')
  return business
}

export async function completeCompanySetup(payload) {
  const { business } = await request('/businesses/current/onboarding', {
    method: 'PATCH',
    body: json(payload),
  })
  return business
}

export async function createDelivery(payload) {
  const { order } = await request('/orders', {
    method: 'POST',
    body: json(payload),
  })
  return order
}

// Returns the paginated payload: { deliveries, total, page, pageSize }.
export async function getDeliveries({
  page = 1,
  pageSize = 20,
  status,
  driverId,
  serviceType,
  from,
  to,
} = {}) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  if (status) params.set('status', status)
  if (driverId) params.set('driverId', driverId)
  if (serviceType) params.set('serviceType', serviceType)
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  return request(`/orders?${params.toString()}`)
}

export async function getDelivery(deliveryId) {
  const { delivery } = await request(`/orders/${encodeURIComponent(deliveryId)}`)
  return delivery
}

export function getDashboard() {
  return request('/dashboard')
}

export function getOnboardingStatus() {
  return request('/onboarding/status')
}

export function markOnboarding(action) {
  return request('/onboarding/status', {
    method: 'PATCH',
    body: json({ action }),
  })
}

export async function getAnalytics() {
  const { analytics } = await request('/analytics')
  return analytics
}

export function getBreadcrumbs(path) {
  return request(`/navigation/breadcrumbs?path=${encodeURIComponent(path)}`)
}

// Paginated full lists behind the dashboard "View more" links.
export function getDeliveryFlow({ page = 1, pageSize = 12 } = {}) {
  return request(`/dashboard/trips?page=${page}&pageSize=${pageSize}`)
}

export function getActivityFeed({ page = 1, pageSize = 20 } = {}) {
  return request(`/dashboard/activity?page=${page}&pageSize=${pageSize}`)
}

export function getDispatchWorkspace() {
  return request('/dispatch')
}

export async function getRouteRuns() {
  const { routes } = await request('/dispatch/routes')
  return routes
}

export async function getRouteRunMonitor(routeRunId) {
  const { route } = await request(
    `/dispatch/routes/${encodeURIComponent(routeRunId)}`,
  )
  return route
}

export function getDrivers({ page = 1, pageSize = 20 } = {}) {
  return request(`/drivers?page=${page}&pageSize=${pageSize}`)
}

export function getDriverSummary() {
  return request('/drivers/summary')
}

export function searchWorkspace(query, limit = 6, page = 1) {
  return request(
    `/search?q=${encodeURIComponent(query)}&limit=${limit}&page=${page}`,
  )
}

export function createDriver(payload) {
  return request('/drivers', {
    method: 'POST',
    body: json(payload),
  })
}

export function updateDriver(driverId, payload) {
  return request(`/drivers/${driverId}`, {
    method: 'PATCH',
    body: json(payload),
  })
}

export function setDriverStatus(driverId, status) {
  return request(`/drivers/${driverId}/status`, {
    method: 'POST',
    body: json({ status }),
  })
}

export function updateDriverCapacity(driverId, capacity) {
  return request(`/drivers/${driverId}/capacity`, {
    method: 'PATCH',
    body: json({ capacity }),
  })
}

export function getCommunicationRoutes() {
  return request('/communications/routes')
}

export function getBusinessRouteMessages(routeRunId) {
  return request(`/communications/routes/${encodeURIComponent(routeRunId)}/messages`)
}

export function sendBusinessRouteMessage(routeRunId, body, clientMessageId) {
  return request(`/communications/routes/${encodeURIComponent(routeRunId)}/messages`, {
    method: 'POST',
    body: json({ body, clientMessageId }),
  })
}

export function createRiderRouteAccess(routeRunId) {
  return request(`/communications/routes/${encodeURIComponent(routeRunId)}/rider-access`, {
    method: 'POST',
    body: '{}',
  })
}

export function requestDriverCode(phone) {
  return request('/driver/auth/request-code', {
    method: 'POST',
    body: json({ phone }),
  })
}

export function verifyDriverCode(phone, code) {
  return request('/driver/auth/verify-code', {
    method: 'POST',
    body: json({ phone, code }),
  })
}

export function getDriverMe() {
  return request('/driver/me')
}

export function getDriverRoutes() {
  return request('/driver/routes')
}

export function logoutDriver() {
  return request('/driver/auth/logout', { method: 'POST', body: '{}' })
}

function riderAccessOptions(token, options = {}) {
  return token
    ? { ...options, headers: { ...options.headers, 'x-rider-route-token': token } }
    : options
}

export function getRiderRouteMessages(routeRunId, token) {
  return request(
    `/rider/communications/routes/${encodeURIComponent(routeRunId)}/messages`,
    riderAccessOptions(token),
  )
}

export function sendRiderRouteMessage(routeRunId, token, body, clientMessageId) {
  return request(
    `/rider/communications/routes/${encodeURIComponent(routeRunId)}/messages`,
    riderAccessOptions(token, {
      method: 'POST',
      body: json({ body, clientMessageId }),
    }),
  )
}

export function createDispatchBatches(orderIds) {
  return request('/dispatch/batches', {
    method: 'POST',
    body: json({ orderIds }),
  })
}

// ------------------------------------------------------------------ tracking

export function createOrderLink(payload = {}) {
  return request('/tracking/order-links', {
    method: 'POST',
    body: json(payload),
  })
}

export function getOrderLinks() {
  return request('/tracking/order-links')
}

export function rotateOrderLink(linkId) {
  return request(`/tracking/order-links/${encodeURIComponent(linkId)}/rotate`, {
    method: 'POST',
    body: '{}',
  })
}

export function disableOrderLink(linkId) {
  return request(`/tracking/order-links/${encodeURIComponent(linkId)}/disable`, {
    method: 'POST',
    body: '{}',
  })
}

export function getTrackingAlerts() {
  return request('/tracking/alerts')
}

export function shareRouteLinks(routeRunId, notify = false) {
  return request(`/tracking/routes/${encodeURIComponent(routeRunId)}/share-links`, {
    method: 'POST',
    body: json({ notify }),
  })
}

export function getIntakeConfig(token) {
  return request(`/intake/${encodeURIComponent(token)}`)
}

export function submitCustomerOrder(token, payload) {
  return request(`/intake/${encodeURIComponent(token)}`, {
    method: 'POST',
    body: json(payload),
  })
}

export function getTracking(token) {
  return request(`/track/${encodeURIComponent(token)}`)
}

export function verifyDeliveryQr(token) {
  return request('/track/verify-qr', {
    method: 'POST',
    body: json({ token }),
  })
}

export function submitDeliveryFeedback(token, payload) {
  return request(`/track/${encodeURIComponent(token)}/feedback`, {
    method: 'POST',
    body: json(payload),
  })
}

// -------------------------------------------------------------- rider (ops)

export function getRiderRoute(routeRunId, token) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}`,
    riderAccessOptions(token),
  )
}

export function acceptRiderAssignment(routeRunId, token) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}/assignment/accept`,
    riderAccessOptions(token, { method: 'POST', body: '{}' }),
  )
}

export function declineRiderAssignment(routeRunId, token) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}/assignment/decline`,
    riderAccessOptions(token, { method: 'POST', body: '{}' }),
  )
}

export function sendRiderPing(routeRunId, token, ping) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}/ping`,
    riderAccessOptions(token, { method: 'POST', body: json(ping) }),
  )
}

export function reportRiderDelay(routeRunId, token, reason, note) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}/delays`,
    riderAccessOptions(token, { method: 'POST', body: json({ reason, note }) }),
  )
}

export function prepareDeliveryVerification(routeRunId, token, orderId) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}/tasks/${encodeURIComponent(orderId)}/prepare-delivery`,
    riderAccessOptions(token, { method: 'POST', body: '{}' }),
  )
}

export function verifyDeliveryOtp(routeRunId, token, orderId, otp) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}/tasks/${encodeURIComponent(orderId)}/verify-delivery`,
    riderAccessOptions(token, {
      method: 'POST',
      body: json({ otp }),
    }),
  )
}

export function updateStopStatus(routeRunId, token, orderId, status) {
  return request(
    `/rider/routes/${encodeURIComponent(routeRunId)}/tasks/${encodeURIComponent(orderId)}/status`,
    riderAccessOptions(token, {
      method: 'POST',
      body: json({ status }),
    }),
  )
}

export function saveDispatchSequence(batchId, taskIds) {
  return request(`/dispatch/batches/${batchId}/sequence`, {
    method: 'PUT',
    body: json({ taskIds }),
  })
}

export function assignDispatchBatch(batchId, riderId) {
  return request(`/dispatch/batches/${batchId}/assign`, {
    method: 'POST',
    body: json({ riderId }),
  })
}

export function discontinueDispatchBatch(batchId) {
  return request(`/dispatch/batches/${batchId}/cancel`, { method: 'POST' })
}

export function assignSingleDelivery(orderId, riderId) {
  return request(`/dispatch/orders/${orderId}/assign`, {
    method: 'POST',
    body: json({ riderId }),
  })
}

export function maskEmail(email) {
  const [user, domain] = email.split('@')
  if (!domain) return email
  return `${user.slice(0, 2)}${'*'.repeat(Math.max(user.length - 2, 2))}@${domain}`
}
