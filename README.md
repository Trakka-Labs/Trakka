# Trakka

Trakka is a web-based logistics management platform that helps logistics businesses create, manage, track, and complete deliveries while giving customers real-time visibility into their packages through a unique WhatsApp tracking link.

This project contains the React/Vite frontend and a standalone NestJS backend
under `Trakka-backend/`. Local testing uses a PostgreSQL + PostGIS database
(started with `npm --prefix Trakka-backend run db:up`) and does not require
seeded accounts.

## Setup

Install both projects:

```bash
npm install
npm --prefix Trakka-backend install
```

Start the backend in one terminal:

```bash
cd Trakka-backend
npm run db:up
npm run migrate
npm run start:dev
```

From inside `Trakka-backend/`, the equivalent compiled-server workflow is:

```bash
npm run build && npm run start:compiled
```

`npm run start:dev` runs the TypeScript source directly. `npm run db:up`
starts PostgreSQL 16 + PostGIS on `127.0.0.1:5432`; `npm run migrate` applies
the numbered migrations before the server boots.

Start the frontend in another:

```bash
npm run dev
```

Vite proxies `/api/*` to `http://127.0.0.1:8080`. Register a new business
through the UI; no demo credentials or seeded operational data exist. Local
records persist in the PostgreSQL database started by `db:up`.

### Create a test delivery in the browser

With the frontend and backend running, create a delivery without filling the
form manually:

```bash
npm run delivery:create
```

The Playwright script at `automation/create-delivery.js` launches a visible
Chrome window, shows each form action as it happens, submits randomized valid
test data, and prints the new tracking ID. Deliveries are created for the
business signed into the automation browser. On the first run, sign into the
business that should receive the deliveries; that session is then reused from
`.cache/trakka-delivery-browser/`. The script never creates a separate
automation business.

Useful options:

```bash
npm run delivery:create -- --count=5
TRAKKA_APP_URL=http://127.0.0.1:5174 npm run delivery:create
TRAKKA_EMAIL=owner@example.com TRAKKA_PASSWORD='your-password' npm run delivery:create
TRAKKA_ACTION_DELAY_MS=600 TRAKKA_SUCCESS_HOLD_MS=5000 npm run delivery:create
```

When `TRAKKA_EMAIL` and `TRAKKA_PASSWORD` are provided, the script switches to
that account even if another session was previously saved. Without credentials,
it opens the login page and waits up to five minutes for interactive sign-in.

Optional delivery overrides include `TRAKKA_PICKUP_ADDRESS`,
`TRAKKA_DROPOFF_ADDRESS`, `TRAKKA_RECIPIENT_NAME`,
`TRAKKA_RECIPIENT_PHONE`, `TRAKKA_PACKAGE_DESCRIPTION`,
`TRAKKA_DECLARED_VALUE`, and `TRAKKA_DELIVERY_FEE`.

Google sign-in/sign-up requires a Google Web Client ID in `Trakka-backend/.env`
and starting the API with `npm --prefix Trakka-backend run start:env`. Full
setup: [`Trakka-backend/docs/GOOGLE_AUTH.md`](Trakka-backend/docs/GOOGLE_AUTH.md).

Validation commands:

```bash
npm run lint
npm run build
npm --prefix Trakka-backend run typecheck
npm --prefix Trakka-backend test
```

## Structure

```
src/
  components/
    ui/          → shared primitives (Button, Card, Badge, Logo, RouteTicker, Reveal, ScrollProgressBar, SectionHeading, Container)
    sections/    → landing-page content
    Navbar.jsx
    Footer.jsx
  hooks/         → useScrollReveal, useActiveSection, usePrefersReducedMotion, useCountUp
```