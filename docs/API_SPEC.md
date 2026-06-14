# API Specification

Base URL: `/api`. All responses are JSON. Read endpoints are `GET`; mutations are `POST`. In
production every request carries a tenant-scoped JWT; the current build uses the demo tenant.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/events` | Ingest a telemetry event (the integration surface) |
| GET | `/events` | Recent server action log (simulator console) |
| GET | `/metrics/overview` | Executive KPIs, breakdown, reason mix, 7-day trend |
| GET | `/funnel` | Stage conversion, drop-off, lost revenue, reason counts |
| GET | `/failed-searches` | Failed-search log, summary, demand heatmap |
| GET | `/demand-gaps` | Unmet-demand analysis with sizing math |
| GET | `/abandoned-bookings?status=&q=` | Recovery queue (filterable) |
| POST | `/abandoned-bookings/:id/outreach` | Log a recovery outreach step |
| POST | `/abandoned-bookings/:id/recover` | Mark a lead recovered |
| GET | `/recommendations` | AI recommendations + total projected impact |
| POST | `/recommendations/:id/apply` | Mark a recommendation applied |
| POST | `/admin/reset` | Re-seed the store to baseline |

---

## POST /events

The booking site calls this at every funnel step. Validated by zod; CORS-open (lock to your domains
in production). Returns **202 Accepted**.

**Request**
```json
{
  "sessionId": "sess_abc123",
  "anonymousId": "anon_xyz",
  "userId": "usr_42",
  "type": "PAYMENT_INITIATED",
  "timestamp": "2026-06-14T15:04:00.000Z",
  "properties": {
    "location": "MIA",
    "vehicleClass": "SUV (Midsize)",
    "startDate": "2026-07-10",
    "endDate": "2026-07-14",
    "totalPrice": 620.0,
    "depositRequired": 1000,
    "paymentDeclined": false
  }
}
```
`type` ∈ the 9 funnel stages plus `SEARCH_FAILED`, `PAYMENT_FAILED`, `SESSION_TIMEOUT`
(see [Event Schema](EVENT_SCHEMA.md)). Only `sessionId` and `type` are required.

**Response 202**
```json
{ "ok": true, "sessionCreated": false,
  "session": { "id": "sess_abc123", "status": "ABANDONED", "lastStage": "PAYMENT_INITIATED" } }
```

**Response 422** (validation)
```json
{ "error": "Validation failed",
  "details": { "fieldErrors": { "type": ["Invalid option: expected one of ..."] } } }
```

---

## GET /metrics/overview

```json
{
  "totalLostRevenue": 264267.57,
  "recoveredRevenue": 37262.71,
  "recoveryRate": 14.54,
  "pendingLeads": 244,
  "abandonmentRate": 63.42,
  "searchFailureRate": 27.82,
  "breakdown": {
    "abandonedBookingRevenue": 231765.33,
    "failedSearchRevenue": 31602.24,
    "paymentFailureRevenue": 10559.14,
    "pricingAbandonmentRevenue": 178575.79
  },
  "reasonBreakdown": [{ "reason": "PRICE_SHOCK", "label": "Price Shock", "value": 150171.4, "count": 262 }],
  "dailyTrend": [{ "date": "Jun 14", "lost": 39702.96, "recovered": 7507.73 }],
  "generatedAt": "2026-06-14T15:04:00.000Z"
}
```

## GET /funnel
```json
{ "stages": [{ "stage": "AVAILABILITY_SEARCH", "label": "Availability Search",
               "count": 1180, "conversionFromTop": 84.3, "dropoffFromPrev": 15.7,
               "lostRevenueAtStage": 119085.63 }],
  "totalLeads": 387, "reasonCounts": { "PRICE_SHOCK": 262, "DEPOSIT_TOO_HIGH": 17 } }
```

## GET /failed-searches
```json
{ "searches": [{ "id": "fs_0", "locationName": "Miami Int'l Airport", "vehicleClass": "SUV (Midsize)",
                 "searchCount": 92, "demandScore": 72, "potentialRevenue": 40940 }],
  "summary": { "totalSearchCount": 331, "totalPotentialRevenue": 175568,
               "topLocation": { "name": "Miami Int'l Airport", "share": 55 } },
  "heatmap": { "days": ["Mon"], "hours": ["08:00"], "grid": [[12]] } }
```

## GET /demand-gaps
```json
{ "gaps": [{ "locationCode": "MIA", "vehicleClass": "SUV (Midsize)", "totalSearches": 92,
             "recommendedUnits": 4, "projectedMonthlyRevenue": 7120,
             "calculation": [{ "label": "Recommended units", "value": "ceil(92 / 25) = 4" }] }],
  "totalProjectedMonthlyRevenue": 41200 }
```

## GET /abandoned-bookings
Query params: `status` ∈ `ALL|PENDING|CONTACTED|RECOVERED|EXPIRED`, `q` free-text.
```json
{ "bookings": [{ "id": "ab_1", "customerName": "Alice Smith", "estimatedRevenue": 620,
                 "inferredReason": "PRICE_SHOCK", "confidenceScore": 82,
                 "recoveryStatus": "PENDING", "campaignStepsSent": [] }], "total": 1 }
```

## POST /abandoned-bookings/:id/outreach
Body `{ "channel": "EMAIL" }` (`SMS|EMAIL|MANUAL|DISCOUNT`) → `{ "ok": true, "booking": {…} }`.

## POST /abandoned-bookings/:id/recover
No body → `{ "ok": true, "booking": { "recoveryStatus": "RECOVERED" } }`.

## GET /recommendations
```json
{ "recommendations": [{ "id": "rec_fleet_x", "type": "FLEET_ACQUISITION", "title": "Add 4 SUV (Midsize) to Miami Int'l Airport",
                        "impactEstimate": 7120, "status": "OPEN",
                        "calculation": [{ "label": "Recommended units", "value": "ceil(92 / 25) = 4" }] }],
  "totalProjectedMonthly": 57000 }
```

## Error model
`400` malformed JSON · `404` resource not found · `422` validation failed (with `details`).
Mutations are idempotent where it matters (ingestion keys on event id in production).
