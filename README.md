# Lost Revenue Dashboard · 1Now.ai

A production-shaped module for the 1Now.ai fleet-operations platform that surfaces and recovers
**invisible revenue leakage** — abandoned bookings, failed searches, and unmet fleet demand — that
operators normally never see.

Most rental operators only see *completed* bookings. This dashboard answers the questions they
can't otherwise answer: **How much revenue did we lose, where, why, and what should we do about it
right now?**

---

## What this is (and what it isn't)

This repository is a **fully working, integratable application** — not a static mockup:

- A real **REST API** (Next.js route handlers) including a telemetry **ingestion endpoint** that
  1Now's booking site posts to at every funnel step.
- Real server-side **calculation engines**: lost-revenue formulas, an explainable
  abandonment-reason inference engine, funnel aggregation, demand-gap sizing, and a recommendation
  generator.
- A **repository data layer** behind a clean interface. It ships with a deterministically-seeded
  in-memory store so the app runs anywhere with zero setup; swapping it for your production
  PostgreSQL is a **single-file change** (see [`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md)).
- A **7-screen dashboard** that reads exclusively through the API.

**Honest scope note:** the dataset is realistic *simulated* telemetry, because real 1Now production
events are not bundled here. The engines, API contract, and schema are production-grade; point the
ingestion endpoint at real traffic and the same numbers compute on real data. The path from this
build to full production infrastructure (Kafka, warehouse, etc.) is specified in
[`docs/TECHNICAL_ARCHITECTURE.md`](docs/TECHNICAL_ARCHITECTURE.md) and
[`docs/ROADMAP.md`](docs/ROADMAP.md).

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000  → redirects to /dashboard
npm run build      # production build
npm start          # serve the production build
```

No environment variables or database are required to run the demo.

---

## Screens

| Screen | Route | Purpose |
| --- | --- | --- |
| Executive Overview | `/dashboard` | KPIs, leakage breakdown, lost-vs-recovered trend, top leads, headline AI insight |
| Abandonment Funnel | `/dashboard/funnel` | Stage-by-stage conversion, drop-off, lost revenue per stage, reason diagnostics |
| Failed Searches | `/dashboard/failed-searches` | Zero-availability queries, latent value, temporal demand heatmap |
| Demand Gaps | `/dashboard/demand-gaps` | Unmet demand by location × class with auditable fleet-acquisition sizing |
| Recovery Queue | `/dashboard/recovery` | Abandoned-lead worklist with outreach + recover actions |
| AI Action Center | `/dashboard/ai-actions` | Rule-grounded recommendations, each with transparent ROI math |
| Telemetry Simulator | `/dashboard/simulator` | Fire real events into the ingestion API and watch the dashboard update |

---

## Architecture at a glance

```
Booking site / Simulator
        │  POST /api/events  (validated by zod)
        ▼
  Repository (data layer)  ──►  in-memory seed store  (swap → PostgreSQL)
        │
        ├─ inference engine     (why a session was abandoned)
        ├─ revenue engine       (lost-revenue formulas)
        ├─ funnel engine        (stage conversion/drop-off)
        ├─ demand engine        (unmet-demand sizing)
        └─ recommendation engine(prioritised actions)
        │
        ▼
  REST API  ──►  typed API client  ──►  React/Recharts dashboard
```

Source map:

- `src/lib/domain/` — types, enums, reference data, business assumptions
- `src/lib/engine/` — pure calculation engines (unit-testable, no I/O)
- `src/lib/data/` — repository + deterministic seed generator
- `src/lib/validation/` — zod request schemas (the ingestion contract)
- `src/app/api/` — REST route handlers
- `src/app/dashboard/` — UI screens
- `docs/` — PRD, architecture, DB design, API spec, event schema, integration guide, roadmap

---

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · TailwindCSS v4 · Recharts · zod · lucide-react.

---

## Deploy

Vercel-ready as-is (the in-memory store works per-instance). For shared, durable state in
production, implement the PostgreSQL repository — see [`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md).

---

## Documentation

| Doc | Contents |
| --- | --- |
| [PRD](docs/PRD.md) | Vision, users, features, success metrics, scope, MVP |
| [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md) | Current build + production target system |
| [Database Design](docs/DATABASE_DESIGN.md) | Prisma schema, SQL DDL, indexes, partitioning, retention, materialized views |
| [API Spec](docs/API_SPEC.md) | Every endpoint with request/response examples |
| [Event Schema](docs/EVENT_SCHEMA.md) | Event taxonomy, naming, payloads, ingestion contract |
| [Analytics Framework](docs/ANALYTICS_FRAMEWORK.md) | Every formula + assumption + success metric |
| [AI Recommendation Engine](docs/AI_RECOMMENDATION_ENGINE.md) | Current rule engine + production LLM design |
| [Integration Guide](docs/INTEGRATION_GUIDE.md) | Wire into 1Now, swap to PostgreSQL, auth, CORS |
| [Roadmap](docs/ROADMAP.md) | 90-day MVP plan, production rollout, future roadmap |
