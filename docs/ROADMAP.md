# Engineering Roadmap

From this build to production and beyond. Phases are sequential; weeks are indicative for a small
squad (2 BE, 1 FE, 1 data, shared PM/QA).

---

## What's already done (this repository)

- Domain model, calculation engines (inference, revenue, funnel, demand, recommendations)
- REST API incl. validated ingestion endpoint
- 7-screen dashboard reading through the API
- Deterministic seed + repository behind a swappable interface
- Full specification set (PRD, architecture, DB, API, events, analytics, AI, integration)

This is a working, demoable, integratable application — the foundation the phases below build on.

---

## 90-Day MVP plan

### Phase 1 — Real data foundation (Weeks 1–4)
- Implement PostgreSQL repository (schema from [DB doc](DATABASE_DESIGN.md)); migrations.
- Deploy booking-site tracker to **staging**; verify event flow into the ingestion endpoint.
- Server-side abandonment sweep (cron) at configurable timeout.
- Lock CORS + add ingestion auth; enable RLS; cross-tenant isolation test.
- **Exit:** real staging telemetry renders correct numbers on every screen.

### Phase 2 — Recovery that sends (Weeks 5–8)
- Connect SMS (Twilio) + email (SendGrid/Resend) behind a durable workflow.
- Implement the 30m→2h→24h→72h cadence with per-step attribution.
- Recovery-campaign performance reporting.
- **Exit:** an abandoned lead receives real outreach and recovery is attributed.

### Phase 3 — Analytics hardening & launch (Weeks 9–12)
- Materialized aggregates for sub-second reads; Redis cache on hot KPIs.
- Analytics-validation suite vs a golden dataset (every formula asserted).
- Observability (OTel traces, ingestion-lag + failure-rate alerts).
- Pilot with 3–5 design-partner operators; tune assumptions against realized conversion.
- **Exit:** GA to pilot cohort with monitored SLOs.

**90-day success criteria:** real data end-to-end · recovery sending & attributed · sub-second
dashboards · pilot operators recovering measurable revenue.

---

## Production rollout

1. **Dark launch**: ingest from all operators; dashboards visible to internal + opt-in operators.
2. **Staged GA**: enable per operator tier (small → medium → enterprise), watching ingestion load.
3. **Scale ingestion**: introduce Kafka + stream processor when single-service ingestion approaches
   throughput limits; warehouse sink + dbt models for historical analytics.
4. **SOC2 path**: audit logging (already emitted), least-privilege roles, change management, vendor
   review for SMS/email/CRM.

---

## Future roadmap

- **LLM recommendations** (Claude-backed, grounded) — see [AI Engine doc](AI_RECOMMENDATION_ENGINE.md).
- **Dynamic pricing suggestions** from price-shock elasticity.
- **Demand forecasting** (seasonality per location/class) to pre-position fleet.
- **Turo/marketplace channel attribution** for cross-channel leakage.
- **Auto-actions**: one-click apply that writes deposit/pricing changes back into 1Now config.
- **Benchmarking**: anonymized cohort comparisons ("your SUV abandonment vs peers").
- **Alerting**: proactive notifications when leakage or a demand gap crosses a threshold.

---

## Risks & mitigations

| Risk | Mitigation |
| --- | --- |
| Assumption drift (conversion rates) | Quarterly recalibration vs realized data; assumptions are config, not code |
| Ingestion data quality | zod validation + schema versioning + dead-letter on invalid events |
| PII exposure | Column encryption, masking in non-prod, access logs, erasure flow |
| Recommendation distrust | Mandatory auditable `calculation`; LLM constrained to grounded numbers |
| Scale | Stateless ingestion, partitioned events, materialized reads, Kafka when needed |
