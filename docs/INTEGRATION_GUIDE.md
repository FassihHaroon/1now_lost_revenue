# Integration Guide — Wiring into 1Now.ai

Three steps to take this from a self-contained app to a module inside the 1Now platform:
**(1)** emit events from the booking site, **(2)** swap the data layer to PostgreSQL,
**(3)** mount the dashboard behind 1Now auth.

---

## 1. Emit telemetry from the booking site

Add a tiny tracker that posts at each funnel step. No SDK required.

```ts
// tracker.ts — drop into the 1Now booking website
const LRD = process.env.NEXT_PUBLIC_LRD_URL!; // e.g. https://lrd.1now.ai
const sessionId =
  sessionStorage.getItem('lrd_sid') ??
  (() => { const s = `sess_${crypto.randomUUID()}`; sessionStorage.setItem('lrd_sid', s); return s; })();

export function track(type: string, properties: Record<string, unknown> = {}) {
  navigator.sendBeacon(
    `${LRD}/api/events`,
    new Blob([JSON.stringify({ sessionId, type, properties })], { type: 'application/json' }),
  );
}

// usage
track('AVAILABILITY_SEARCH', { location: 'MIA', vehicleClass: 'SUV (Midsize)',
                               startDate, endDate, zeroResults: results.length === 0 });
track('PAYMENT_INITIATED', { depositRequired: deposit, totalPrice: total });
```

`sendBeacon` survives page unloads, so exit-driven abandonment is still captured. Batch + retry can
be layered on later. Abandonment itself is detected server-side by the inactivity sweep — you do not
have to emit `SESSION_TIMEOUT` from the client (though you may).

---

## 2. Swap the data layer to PostgreSQL

The entire app reads/writes through `getRepository()` in `src/lib/data/repository.ts`. Implement the
same surface against Prisma and the dashboard is unchanged.

```ts
// src/lib/data/repository.pg.ts
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export const repository = {
  getSessions: () => prisma.session.findMany({ where: { tenantId } }),
  getAbandonedBookings: () => prisma.abandonedBooking.findMany({ where: { tenantId } }),
  getFailedSearches: () => prisma.failedSearch.findMany({ where: { tenantId } }),
  getRecommendations: () => prisma.recommendation.findMany({ where: { tenantId } }),
  ingestEvent: async (e) => { /* upsert session, append event, run inference, persist */ },
  logOutreach: (id, step) => prisma.abandonedBooking.update({ /* push campaign step */ }),
  recoverBooking: (id) => prisma.abandonedBooking.update({ where: { id }, data: { recoveryStatus: 'RECOVERED' } }),
  applyRecommendation: (id) => prisma.recommendation.update({ where: { id }, data: { status: 'APPLIED' } }),
};
```

The calculation **engines do not change** — they are pure functions of the records. Use the schema
in [Database Design](DATABASE_DESIGN.md) (`prisma db push` / `migrate`). Set `DATABASE_URL`.

> Tip: keep the engines exactly as-is and only move persistence. That preserves the documented
> formulas and your test suite.

---

## 3. Auth, tenancy & CORS

- **Auth**: mount the dashboard behind the 1Now shell (SSO/JWT). Read `tenantId` + role from the
  verified token and set it per request (`set_config('app.tenant_id', …)` for RLS).
- **Tenancy**: every table is tenant-scoped; enable the RLS policies from the DB doc so isolation is
  enforced in the database, not just the app.
- **CORS**: `POST /api/events` is currently `Access-Control-Allow-Origin: *`. Restrict it to your
  booking domains and require an ingestion key/JWT before go-live.
- **Rate limiting**: add per-tenant quotas at the gateway; ingestion is safe to make idempotent on a
  client-supplied event id.

---

## 4. Recovery automations (going live)

The recovery cadence is modeled and logged here. To send for real, connect `logOutreach` to your
delivery providers (e.g. Twilio for SMS, SendGrid/Resend for email) behind a durable workflow
(Temporal/Step Functions) so retries and the 30m→2h→24h→72h schedule are reliable. Attribute
conversions back to the step that preceded them (see [Analytics Framework §7](ANALYTICS_FRAMEWORK.md)).

---

## 5. Rollout checklist

- [ ] Tracker deployed to booking site (staging first)
- [ ] PostgreSQL repository implemented + migrations applied
- [ ] RLS policies enabled and verified with a cross-tenant test
- [ ] CORS locked to known domains + ingestion auth
- [ ] Abandonment sweep scheduled (cron/stream) at the configured timeout
- [ ] Delivery providers connected for SMS/email
- [ ] Dashboards mounted behind 1Now SSO with role gates
- [ ] Analytics-validation suite green against a golden dataset
