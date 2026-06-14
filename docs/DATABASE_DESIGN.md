# Database Design (PostgreSQL)

The production schema. The current build's in-memory records map 1:1 to these tables (same field
names/types), so the PostgreSQL repository is a drop-in. Both a **Prisma schema** and raw **SQL DDL**
are given.

---

## ERD (logical)

```
tenants ─1─┬─< locations
           ├─< vehicle_classes ─1─< vehicles >─ locations
           ├─< sessions ─1─< events
           ├─< abandoned_bookings >─ sessions
           ├─< failed_searches
           └─< recommendations
```

- A **session** has many **events** and at most one **abandoned_booking** (a lead).
- **failed_searches** are aggregated demand records (location × class × date band).
- **recommendations** are generated artifacts with applied/dismissed state.

---

## Prisma schema (`prisma/schema.prisma`)

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum SessionStatus { ACTIVE ABANDONED CONVERTED }
enum RecoveryStatus { PENDING CONTACTED RECOVERED EXPIRED }
enum RecommendationStatus { OPEN APPLIED DISMISSED }

model Tenant {
  id        String   @id
  name      String
  createdAt DateTime @default(now())
  locations      Location[]
  sessions       Session[]
  abandoned      AbandonedBooking[]
  failedSearches FailedSearch[]
  recommendations Recommendation[]
}

model Location {
  id     String @id @default(cuid())
  tenant Tenant @relation(fields: [tenantId], references: [id])
  tenantId String
  code   String
  name   String
  city   String
  state  String
  @@unique([tenantId, code])
}

model VehicleClass {
  id           String @id @default(cuid())
  tenantId     String
  name         String
  avgDailyRate Decimal @db.Decimal(10,2)
  avgRentalDays Int
  @@unique([tenantId, name])
}

model Session {
  id              String        @id
  tenant          Tenant        @relation(fields: [tenantId], references: [id])
  tenantId        String
  anonymousId     String
  userId          String?
  status          SessionStatus @default(ACTIVE)
  lastStage       String
  history         String[]
  locationCode    String?
  vehicleClass    String?
  startDate       DateTime?     @db.Date
  endDate         DateTime?     @db.Date
  estimatedRevenue Decimal      @db.Decimal(10,2) @default(0)
  deviceType      String
  channel         String
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  events          Event[]
  lead            AbandonedBooking?
  @@index([tenantId, status])
  @@index([tenantId, createdAt])
}

model Event {
  id          String   @id @default(cuid())
  session     Session  @relation(fields: [sessionId], references: [id])
  sessionId   String
  tenantId    String
  type        String
  properties  Json
  timestamp   DateTime @default(now())
  @@index([tenantId, type, timestamp])
  @@index([sessionId, timestamp])
}

model AbandonedBooking {
  id               String         @id @default(cuid())
  tenant           Tenant         @relation(fields: [tenantId], references: [id])
  tenantId         String
  session          Session        @relation(fields: [sessionId], references: [id])
  sessionId        String         @unique
  customerName     String
  email            String
  phone            String
  vehicleName      String
  vehicleClass     String
  locationName     String
  startDate        DateTime       @db.Date
  endDate          DateTime       @db.Date
  estimatedRevenue Decimal        @db.Decimal(10,2)
  lastStageReached String
  inferredReason   String
  confidenceScore  Int
  recoveryStatus   RecoveryStatus @default(PENDING)
  campaignSteps    Json           @default("[]")
  createdAt        DateTime       @default(now())
  @@index([tenantId, recoveryStatus])
  @@index([tenantId, estimatedRevenue])
}

model FailedSearch {
  id              String   @id @default(cuid())
  tenantId        String
  locationCode    String
  locationName    String
  vehicleClass    String
  startDate       DateTime @db.Date
  endDate         DateTime @db.Date
  searchCount     Int      @default(1)
  demandScore     Int
  potentialRevenue Decimal @db.Decimal(12,2)
  timestamp       DateTime @default(now())
  @@unique([tenantId, locationCode, vehicleClass, startDate])
  @@index([tenantId, potentialRevenue])
}

model Recommendation {
  id             String               @id
  tenantId       String
  type           String
  title          String
  description    String
  metricAffected String
  impactEstimate Decimal              @db.Decimal(12,2)
  calculation    Json
  parameters     Json
  status         RecommendationStatus @default(OPEN)
  createdAt      DateTime             @default(now())
  @@index([tenantId, status])
}
```

---

## Raw SQL DDL (essentials)

```sql
CREATE TABLE sessions (
  id                TEXT PRIMARY KEY,
  tenant_id         TEXT NOT NULL REFERENCES tenants(id),
  anonymous_id      TEXT NOT NULL,
  user_id           TEXT,
  status            TEXT NOT NULL DEFAULT 'ACTIVE',
  last_stage        TEXT NOT NULL,
  history           TEXT[] NOT NULL DEFAULT '{}',
  location_code     TEXT,
  vehicle_class     TEXT,
  start_date        DATE,
  end_date          DATE,
  estimated_revenue NUMERIC(10,2) NOT NULL DEFAULT 0,
  device_type       TEXT NOT NULL,
  channel           TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_tenant_status  ON sessions (tenant_id, status);
CREATE INDEX idx_sessions_tenant_created ON sessions (tenant_id, created_at);

-- High-volume event table: range-partition by month.
CREATE TABLE events (
  id          TEXT NOT NULL,
  session_id  TEXT NOT NULL,
  tenant_id   TEXT NOT NULL,
  type        TEXT NOT NULL,
  properties  JSONB NOT NULL DEFAULT '{}',
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT now()
) PARTITION BY RANGE (timestamp);

CREATE TABLE events_2026_06 PARTITION OF events
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE INDEX idx_events_tenant_type_ts ON events (tenant_id, type, timestamp);
```

### Row-level security (multi-tenant isolation)

```sql
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sessions
  USING (tenant_id = current_setting('app.tenant_id', true));
-- repeat for every tenant-scoped table; set app.tenant_id from the JWT per request.
```

---

## Materialized views & aggregates

```sql
-- Daily lost-vs-recovered, refreshed every 5 min (or via dbt incremental).
CREATE MATERIALIZED VIEW mv_daily_revenue AS
SELECT tenant_id,
       date_trunc('day', created_at)::date AS day,
       SUM(CASE WHEN recovery_status <> 'RECOVERED' THEN estimated_revenue END) AS lost,
       SUM(CASE WHEN recovery_status =  'RECOVERED' THEN estimated_revenue END) AS recovered
FROM abandoned_bookings GROUP BY 1, 2;
CREATE UNIQUE INDEX ON mv_daily_revenue (tenant_id, day);
```

Funnel and demand-gap aggregates are similarly materialized so dashboard reads never scan raw events.

## Partitioning & retention

- **events**: monthly range partitions; raw events retained **90 days**, then dropped (partition
  detach) after the warehouse sink.
- **sessions / abandoned_bookings**: retained 13 months for trend comparison; PII purged on GDPR
  erasure or after the retention window, keeping anonymized aggregates.
- **failed_searches / recommendations**: retained indefinitely (low volume, high analytical value).

## Indexing rationale

Composite indexes lead with `tenant_id` (every query is tenant-scoped), then the dominant filter
(`status`, `recovery_status`, `type`) and a sort/time column. The `failed_searches` natural key
`(tenant_id, location_code, vehicle_class, start_date)` enforces the upsert/aggregation done by the
ingestion path.
