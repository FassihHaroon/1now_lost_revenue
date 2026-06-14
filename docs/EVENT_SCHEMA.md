# Event Schema & Tracking Plan

A Segment-style event taxonomy. The booking site emits these; the ingestion endpoint
(`POST /api/events`) validates and stores them. This is a **contract** — changing it is a versioned
event.

---

## Naming conventions

- Event `type` values are `SCREAMING_SNAKE_CASE` and map to funnel stages or signals.
- `sessionId` is required and stable for the life of one booking attempt.
- `anonymousId` identifies the device/browser before login; `userId` is set once known.
- `timestamp` is ISO-8601 UTC; the server stamps it if omitted.
- `properties` is an open bag; documented keys below are interpreted by the engines, unknown keys
  are stored verbatim (forward-compatible).

---

## Funnel-stage events (ordered)

| `type` | Emitted when | Notable properties |
| --- | --- | --- |
| `VEHICLE_PAGE_VIEWED` | A vehicle/listing page renders | `location`, `vehicleClass`, `channel`, `deviceType` |
| `AVAILABILITY_SEARCH` | A date/location search runs | `location`, `vehicleClass`, `startDate`, `endDate`, `zeroResults` |
| `VEHICLE_SELECTED` | A vehicle is chosen | `vehicleId`, `totalPrice` |
| `DATES_SELECTED` | Rental dates confirmed | `startDate`, `endDate` |
| `DRIVER_INFO_STARTED` | Driver form opened | — |
| `DRIVER_INFO_COMPLETED` | Driver/insurance step done | `insuranceSelected`, `insuranceCost` |
| `PAYMENT_INITIATED` | Payment screen reached | `depositRequired`, `totalPrice` |
| `PAYMENT_COMPLETED` | Charge authorized | `totalPrice` |
| `BOOKING_CONFIRMED` | Booking finalized | `totalPrice` |

## Signal events

| `type` | Meaning | Properties |
| --- | --- | --- |
| `SEARCH_FAILED` | Search returned zero inventory (or `AVAILABILITY_SEARCH` with `zeroResults:true`) | `location`, `vehicleClass`, `startDate`, `endDate` |
| `PAYMENT_FAILED` | Gateway decline | `paymentDeclined:true` |
| `SESSION_TIMEOUT` | Inactivity beyond the abandonment window | friction props for inference (`depositRequired`, `insuranceCost`, `verificationFailed`, …) |

## Interpreted property keys

| Key | Type | Used by |
| --- | --- | --- |
| `location` | string (code, e.g. `MIA`) | session, failed search, demand |
| `vehicleClass` | string | session, demand, revenue |
| `startDate` / `endDate` | `YYYY-MM-DD` | session, failed search |
| `totalPrice` | number | sets `estimatedRevenue` |
| `depositRequired` | number | inference (Deposit Too High) |
| `insuranceSelected` / `insuranceCost` | bool / number | inference (Insurance Too High) |
| `paymentDeclined` | bool | inference (Payment Failure) |
| `verificationFailed` | bool | inference (Verification Failure) |
| `zeroResults` | bool | failed-search detection |
| `technicalError` | bool | inference (Technical Error) |
| `deviceType` | `desktop\|mobile\|tablet` | session |
| `channel` | `direct_website\|turo\|marketplace\|referral` | session, attribution |

## Example payloads

Search that found nothing:
```json
{ "sessionId": "sess_9f2", "anonymousId": "anon_77", "type": "AVAILABILITY_SEARCH",
  "properties": { "location": "MIA", "vehicleClass": "SUV (Midsize)",
                  "startDate": "2026-07-10", "endDate": "2026-07-14", "zeroResults": true } }
```

Abandon at payment due to deposit:
```json
{ "sessionId": "sess_9f2", "type": "SESSION_TIMEOUT",
  "properties": { "depositRequired": 1000 } }
```

## Versioning

Breaking changes (renamed/removed `type`, changed property semantics) bump a `schemaVersion` header
and are dual-emitted for one release cycle. Additive properties are non-breaking.
