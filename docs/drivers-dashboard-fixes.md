# Drivers Dashboard — Implementation Plan

Created: 2026-11-30
Updated: 2026-11-30 — added driver login portal (driver-facing device screens)
Status: Draft — not implemented
Scope: driver-facing mobile workspace + business Drivers page accuracy

## Goal

Give drivers a proper mobile portal on their own devices (login, active routes,
history, profile), make the existing rider workspace survive refresh/navigation,
surface new assignments without a manual refresh, and make the business Drivers
page stats truthful for fleets larger than one page.

## Current state

- Business management page exists: `src/pages/business/dashboard/Drivers.jsx`
- Rider workspace exists: `src/pages/rider/RiderDashboard.jsx`,
  `src/pages/rider/RiderRouteMessages.jsx`
- Access today is token-only: dispatch sends a WhatsApp link
  (`/rider/dashboard#route=…&access=…`); there is no rider account or session
- Backend drivers API exists: `Trakka-backend/src/dispatch/drivers.controller.ts`
- `ROUTES.driverLogin` / `ROUTES.driverSignup` exist but are unused and unregistered
- Riders have no credentials table; `riders` has name, phone, status

## Tasks

### 1. Driver login portal (high)

Drivers see these screens on their phones. No public self-signup: a driver is
created by a business (existing onboarding), then activates the portal.

Auth choice: **phone + 6-digit code delivered over WhatsApp**, then a long-lived
device session. Rationale: riders are onboarded with a phone, not an email; the
WhatsApp sender already exists (`whatsapp.service.ts`); no password support cost.
A 4-digit PIN can be added later as a fast re-entry option.

Screens (mobile-first, 390 px baseline):
- `/driver/login` — phone number entry, copy: "We'll send a code on WhatsApp"
- `/driver/verify` — 6-digit code input, resend countdown (reuse `OtpInput`)
- `/driver` — home: greeting, active assignment(s), today's routes, past routes,
  "Open route", logout; bottom nav Home / Routes / Profile
- `/driver/profile` — name, phone, businesses served, sign out
- Route execution reuses the existing rider screens and tools (stops, Maps,
  verify, GPS ping, delay, chat)
- Existing WhatsApp token links keep working and deep-link straight into a route

Backend:
- Migration `008_rider_portal.sql`:
  - `rider_login_codes(id, rider_id, code_hash, expires_at, attempts, used_at, created_at)`
  - `rider_sessions(id, rider_id, token_hash, expires_at, created_at, last_seen_at, revoked_at, device_label)`
  - indexes on `rider_login_codes(rider_id, created_at DESC)` and
    `rider_sessions(token_hash)`
- Endpoints under `/api/v1/driver`:
  - `POST /auth/request-code` { phone } → always accepted (no enumeration);
    unknown phone gets no message
  - `POST /auth/verify-code` { phone, code } → sets an HttpOnly, Secure,
    SameSite=Lax session cookie (same pattern as business auth)
  - `GET /me` → rider profile + businesses
  - `GET /routes` → active and past routes across businesses
  - `POST /auth/logout` → revoke session
- Route authorization accepts **either** the rider session cookie **or** the
  existing `x-rider-route-token` header, so links and portal share one service
- Security: 10-minute code, max 5 attempts per code, invalidate prior codes on
  request, 30-day rolling session, revoke all sessions on logout
- Throttle: add `/api/v1/driver` bucket (10/min per IP) in `security-limits.ts`;
  code requests and verifies also inherit the tight auth-style budget
- Local/test: return `localTestCode` exactly like password reset does today

Acceptance:
- A driver on a phone can log in with phone + code and see only their own routes.
- A driver cannot see another rider's assignment (403/404).
- Token links from WhatsApp still work without logging in.
- Logout revokes the session; expired/revoked sessions return 401 and land on
  `/driver/login`.
- No enumeration: unknown numbers get the same response as known ones.

### 2. Persist rider route context (high)

Problem: `getRouteLink()` (`RiderDashboard.jsx:31-44`) strips the URL hash after
reading it. Token is saved to `sessionStorage`, but the key requires `route` from
the hash, so a refresh or the bottom-nav Home link lands on the empty state.

Changes:
- Store a session record: `trakka-rider-route` → `{ routeRunId, token }`.
- On load: hash values win; otherwise restore the record.
- Keep removing the hash from the address bar.
- Include the hash on the Home link (`RiderDashboard.jsx:269`), or point Home at
  the restored route.
- Once the portal session exists, fall back to it instead of a route token.

Acceptance:
- Refresh keeps the route and assignment state.
- Home returns to the same route without losing access.
- A newly opened link overrides the stored route.
- Expired access still shows the existing "ask dispatch for a fresh link" state.

### 3. Poll the rider dashboard (medium)

Problem: `RiderDashboard` loads once (`:71`) but copy says the page updates when
an assignment arrives (`:177`).

Changes:
- Reuse `src/hooks/usePolling.js` with ~7 s interval, enabled when a route
  context exists (session or token).
- Pause when the tab is hidden (hook already handles this).
- Keep the manual refresh button.
- Only show the "updates once an assignment arrives" copy while the assignment is
  genuinely pending; otherwise use neutral wording.

Acceptance:
- A dispatch assignment appears within one polling interval, no manual refresh.
- One request per tick per open rider tab.

### 4. Correct Drivers stat cards (medium)

Problem (`Drivers.jsx:136,167-169`):
- `available` counts only the current page.
- "On active routes" = `page length - available`, so disabled drivers are counted
  as on-route.

Changes:
- Add `GET /drivers/summary` (tenant-scoped) returning:
  `{ total, available, onActiveRoutes, disabled }`.
  available = rider active AND zero open assignments (mirror `listDrivers`).
- Replace the three page-scoped cards with fleet-scoped values.
- Add a Disabled card (or fold it into the subtitle) so the numbers reconcile.
- Optional: show portal activation state per driver (invited / active) once Task 1
  ships; not required for this task.

Acceptance:
- Correct with 50+ drivers across multiple pages.
- Disabled drivers never appear under "On active routes".
- total = available + onActiveRoutes + disabled.

### 5. Wire the driver routes and preview link (low)

- Register `ROUTES.driverLogin` (and keep `driverSignup` only if an activation
  screen is added; otherwise remove it).
- `Topbar.jsx:125` / `PreviewHeader.jsx:7` Rider preview: disable it with
  "Open a rider link to preview" when there is no route context, instead of
  linking to an empty `/rider/dashboard`.

Acceptance:
- No clickable path leads to the empty rider state from the business UI.
- `/driver/login` resolves to the portal; no dead route constants.

## Files to touch

Frontend:
- `src/App.jsx` (driver routes)
- `src/pages/driver/DriverLogin.jsx`, `DriverVerify.jsx`, `DriverHome.jsx`,
  `DriverProfile.jsx` (new)
- `src/components/driver/DriverShell.jsx` (new mobile shell/nav)
- `src/pages/rider/RiderDashboard.jsx`, `RiderRouteMessages.jsx`
- `src/pages/business/dashboard/Drivers.jsx`
- `src/components/dashboard/Topbar.jsx`, `PreviewHeader.jsx`
- `src/lib/routes.js`, `src/lib/api.js`

Backend:
- `Trakka-backend/migrations/008_rider_portal.sql`
- `src/driver/` (new module: controller, service, schemas) or extend `tracking`
- `src/repositories/contracts.ts` + sqlite/postgres implementations
- `src/common/security-limits.ts`
- `src/tracking/whatsapp.service.ts` (reuse for code delivery)
- `test/local-flow-http.spec.ts`

## Verification

- Frontend: `npx oxlint src` + `npm run build` clean.
- Backend: `npm run typecheck` + `npx vitest run` clean; migration applies on both
  SQLite and Postgres paths.
- Portal flow test: request code → verify → me → routes → logout; unknown phone,
  wrong code, expired code, cross-rider access, revoked session.
- Mobile browser check at 390 px with puppeteer-core + Brave (no Playwright):
  login, verify, home, route open, refresh, Home nav, no overflow, console clean.
- Stats check against the seeded 50-driver dataset.

## Out of scope

- Driver earnings, payments, ratings, and per-driver detail pages for businesses.
- PWA install prompt / offline route execution.
- Self-service driver signup without a business relationship.
- Password-reset email work (separate plan).

## Risks

- OTP delivery depends on WhatsApp credentials; if WhatsApp is unavailable, add an
  SMS fallback before launch.
- Session cookie must stay first-party: the frontend proxies `/api` to
  `api.trakka.online` so this works, but verify on the deployed domain.
- Multi-route riders: the "last route" record may hide other active links until a
  route list exists in the portal; Task 1's `/driver/routes` removes this limit.
- Added polling: ~9 requests/min per open rider tab, within the 240/min GET budget.

## Done when

- Drivers can log in on their phones and see only their own work.
- Token links still work for WhatsApp-driven access.
- Rider workspace survives refresh and Home navigation.
- Assignments arrive without manual refresh.
- Drivers stats are fleet-wide and reconcile.
- Lint, build, backend tests and the mobile browser check pass.
