# Product Requirements Document — Lost Revenue Dashboard

**Product:** 1Now.ai · **Module:** Lost Revenue Dashboard · **Status:** Ready for build
**Owner:** Product · **Last updated:** 2026-06-14

---

## 1. Problem

1Now operators run their business on *completed* bookings. Everything that didn't complete —
abandoned checkouts, searches that returned no inventory, price-driven drop-offs, failed payments —
is invisible. That invisible activity is quantifiable lost revenue, and today nobody on the operator
side can see it, size it, or act on it.

## 2. Vision

A single module that converts raw booking activity into actionable business intelligence and answers:

1. How much revenue was lost? 2. Where? 3. Why? 4. Which vehicles? 5. Which locations?
6. Which dates? 7. Which customers abandoned? 8. Which are recoverable? 9. Which failed searches
indicate unmet demand? 10. What should the operator do **right now**?

We do **not** duplicate existing 1Now functionality (fleet, bookings, payments, agreements, Turo,
AI assistants). We sit on top of the telemetry those systems already emit and surface the gap.

## 3. Target users

| Segment | Fleet size | Primary need | What this module gives them |
| --- | --- | --- | --- |
| Small Fleet Owner | 1–20 | More bookings, simple insight | Recovery queue + one clear weekly action |
| Medium Operator | 20–100 | Fleet optimization, demand forecasting | Demand gaps + funnel diagnostics |
| Enterprise Operator | 100+ | Revenue analytics, utilization, location perf. | Full analytics, attribution, multi-location |

## 4. Core features (this build)

1. **Abandoned booking tracking** — every funnel stage timestamped per session (anonymous or known
   user), with abandonment detection (configurable timeout, default 30 min).
2. **Abandonment reason engine** — explainable inference of the most-likely reason + confidence
   (e.g. *Price Shock 82%*). See [Analytics Framework](ANALYTICS_FRAMEWORK.md).
3. **Recovery engine** — staged outreach workflow (SMS 30m → email 2h → follow-up 24h → discount
   72h) and a worklist with per-lead outreach/recover actions.
4. **Failed search tracking** — every zero-availability query stored with location, class, dates,
   demand score, and potential/lost revenue.
5. **Demand gap analytics** — unmet demand grouped by location × class with transparent
   fleet-acquisition sizing ("add N units → +$X/mo").
6. **Lost revenue calculation engine** — documented formulas for abandoned, failed-search, payment,
   and pricing leakage, plus a total.
7. **AI insights** — prioritised, plain-English recommendations, each with auditable ROI math
   (rule-grounded now; LLM-backed design in [AI Engine doc](AI_RECOMMENDATION_ENGINE.md)).
8. **Operator dashboard** — 7 screens (see README), responsive, dark SaaS UI in 1Now brand style.

## 5. Out of scope (this build)

Real production data ingestion at scale (Kafka/warehouse — specified, not built); actual SMS/email
delivery (we model the workflow and log sends); auth/SSO (assumed provided by the 1Now shell —
integration points documented); building the booking site itself.

## 6. Success metrics

| Metric | Definition | Target (90 days post-launch) |
| --- | --- | --- |
| Revenue recovered | Σ value of recovered abandoned bookings | ≥ 3% of monthly GMV |
| Recovery rate | Recovered / total abandoned leads | ≥ 12% (industry ~8.5%) |
| Checkout abandonment rate | Abandoned after checkout / reached checkout | Trend ↓ quarter over quarter |
| Search failure rate | Failed searches / total searches | Trend ↓ as gaps are filled |
| Demand-gap actions taken | Recommendations applied | ≥ 1 per active operator / month |
| Time-to-insight | Operator login → identified action | < 60 seconds |

## 7. Functional requirements (selected)

- FR-1 Ingestion endpoint accepts validated events cross-origin from the booking site.
- FR-2 A session inactive > timeout (default 30 min) is marked abandoned and, if it reached the
  checkout stage, becomes a recoverable lead with an inferred reason + confidence.
- FR-3 Failed searches aggregate by (location, class) and roll into demand-gap sizing.
- FR-4 Every monetary figure is reproducible from the documented formulas and assumptions.
- FR-5 All tenant data is isolated (multi-tenant; row-level security in production).
- FR-6 Recommendations regenerate from current data and preserve applied/dismissed state.

## 8. Non-functional requirements

Multi-tenant isolation · sub-second dashboard reads (materialized aggregates in production) ·
PII handling per [Architecture §Security](TECHNICAL_ARCHITECTURE.md) · auditable calculations ·
horizontal scalability of ingestion.

## 9. Release plan

90-day MVP → production rollout → future roadmap. See [ROADMAP.md](ROADMAP.md).
