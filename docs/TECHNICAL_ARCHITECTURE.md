# Technical Architecture

Two views: **(A)** what this repository builds today, and **(B)** the production target it is designed
to grow into. The contract between them — the domain types, the API surface, and the event schema —
is identical, so production is an infrastructure swap, not a rewrite.

---

## A. Current build (this repository)

```
┌─────────────────────┐      POST /api/events (zod-validated, CORS)
│ Booking site /       │ ───────────────────────────────────────────┐
│ Telemetry Simulator  │                                             ▼
└─────────────────────┘                              ┌──────────────────────────────┐
                                                     │  Next.js Route Handlers (API) │
   GET /api/{metrics,funnel,failed-searches,         │  src/app/api/**               │
       demand-gaps,abandoned-bookings,recommendations}└───────────────┬──────────────┘
                                                                     │ calls
                                                     ┌───────────────▼──────────────┐
                                                     │  Repository  (data layer)     │
                                                     │  src/lib/data/repository.ts   │
                                                     │  • in-memory, seeded (PRNG)   │
                                                     │  • interface == prod contract │
                                                     └───────────────┬──────────────┘
                                                                     │ pure functions
        ┌────────────────────────────────────────────────────────────────────────────┐
        │  Engines (src/lib/engine): inference · revenue · funnel · demand · recommend │
        └────────────────────────────────────────────────────────────────────────────┘
                                                                     │ JSON
                            typed API client (src/lib/api) ──► React 19 + Recharts dashboard
```

**Key properties**
- Engines are **pure, I/O-free functions** → directly unit-testable, deterministic.
- The repository is the **only** stateful component and is hidden behind an interface.
- The seed uses a seeded PRNG → identical data on every restart/deploy (stable demos).
- Stateless API routes (`runtime = nodejs`, `dynamic = force-dynamic`).

**Layering / dependency rule**: UI → API client → API routes → repository → engines → domain.
Nothing points back up. Engines never import the repository.

---

## B. Production target

```
 Booking site (browser SDK)
        │  events (batched, retried)
        ▼
 API Gateway ──► Ingestion service ──► Kafka topic: telemetry.events
   (authN/Z,        (validate, enrich,        │
    rate limit)      tenant stamp)            ├─► Stream processor (sessionization,
                                              │     abandonment timer, reason inference)
                                              │        │
                                              │        ├─► OLTP: PostgreSQL (sessions, leads,
                                              │        │     failed_searches, recommendations) ── RLS per tenant
                                              │        └─► Recovery workflow engine ──► SMS/Email/CRM/Webhooks
                                              │
                                              └─► Sink ──► Warehouse (BigQuery/Redshift)
                                                            └─► dbt models ──► materialized aggregates
 Dashboard ──► Read API (cached, Redis) ──► OLTP + aggregates
```

| Concern | Production approach |
| --- | --- |
| Ingestion | API Gateway → stateless ingestion service → Kafka (`telemetry.events`), partitioned by `tenantId`/`sessionId` |
| Sessionization & abandonment | Stream processor (Flink/Kafka Streams or a scheduled sweep) with a per-session inactivity timer (default 30 min) |
| OLTP | PostgreSQL, row-level security per tenant, partitioned event tables (see [Database Design](DATABASE_DESIGN.md)) |
| Analytics | CDC/sink → warehouse → dbt → materialized views & aggregate tables for sub-second reads |
| Caching | Redis for hot KPIs; `stale-while-revalidate` on read endpoints |
| Recovery automations | Durable workflow engine (Temporal/Step Functions) driving SMS/email/CRM/webhooks |
| AuthN/Z | 1Now SSO/JWT at the gateway; tenant + role claims propagated; see Security below |
| Observability | OpenTelemetry traces, Prometheus/Grafana metrics, structured logs, alerting on ingestion lag & failure rates |
| Deploy | Vercel (dashboard) + AWS (services), Docker images, Terraform IaC, GitHub Actions CI/CD |

---

## Multi-tenancy

Every record carries `tenantId`. In production this is enforced with PostgreSQL **row-level
security** policies keyed on a session-scoped tenant claim, so a query can never cross tenants even
on a code bug. The current build stamps `tenantId` on every record and filters in the repository.

## Security & compliance (summary)

- **PII**: customer name/email/phone live only on the `abandoned_bookings`/lead records, encrypted
  at rest (column-level), masked in non-prod, access-logged.
- **Encryption**: TLS in transit; AES-256 at rest; secrets in a managed vault.
- **GDPR/CCPA**: right-to-erasure deletes session + lead PII while retaining anonymized aggregates;
  configurable data-retention windows (raw events 90d, aggregates indefinite).
- **SOC2**: audit logs on every mutating action (the repository already emits an action log),
  least-privilege roles, change management via CI/CD.
- **Rate limiting & abuse**: per-tenant quotas at the gateway; ingestion is idempotent on event id.

## Testing strategy

Unit (engines, pure) · integration (API routes against the repository) · contract (zod schema +
event taxonomy) · E2E (simulator → ingestion → dashboard) · load (ingestion throughput, p99 read
latency) · analytics validation (golden-dataset assertions on every formula). See
[ROADMAP.md](ROADMAP.md) for the QA milestones.
