# Analytics Framework — Formulas, Assumptions & Metrics

Every monetary figure in the dashboard is reproducible from the formulas below. Implementations live
in `src/lib/engine/`. Tunable assumptions live in `src/lib/domain/constants.ts` (`ASSUMPTIONS`) and
in production move to a per-tenant configuration table.

---

## 1. Assumptions (defaults)

| Key | Default | Meaning |
| --- | --- | --- |
| `failedSearchConversionRate` | 0.18 | Probability an unmet search would have booked if inventory existed |
| `abandonmentTimeoutMinutes` | 30 | Inactivity before a session is marked abandoned |
| `monthlyUtilizationDays` | 20 | Billable days/month per vehicle (fleet-acquisition ROI) |
| `searchesPerRecommendedUnit` | 25 | Failed searches that justify one additional unit |
| `industryRecoveryRate` | 8.5% | Benchmark abandoned-cart recovery rate |
| `recoverableFromStage` | `DATES_SELECTED` | Minimum stage for a session to become a lead |

> These are explicit, documented, and editable. Sensitivity to each should be reviewed quarterly
> against realized conversion data.

---

## 2. Lost revenue formulas

Let `B` = abandoned bookings, `S` = failed-search records.

**Abandoned Booking Lost Revenue** — only bookings that reached a recoverable stage and were not
recovered (earlier exits are browsing, not lost intent):
```
abandonedBookingRevenue = Σ b.estimatedRevenue
  for b in B where b.recoveryStatus ≠ RECOVERED and isRecoverable(b.lastStageReached)
```

**Failed Search Lost Revenue (expected value):**
```
potentialRevenue(s)   = s.searchCount × class.avgDailyRate × class.avgRentalDays   (stored on the record)
failedSearchRevenue   = Σ s.potentialRevenue × failedSearchConversionRate
```

**Payment Failure Lost Revenue:**
```
paymentFailureRevenue = Σ b.estimatedRevenue  for b in B where b.reason = PAYMENT_FAILURE and not recovered
```

**Pricing Abandonment Lost Revenue** (reason ∈ {Price Shock, Deposit Too High, Insurance Too High}):
```
pricingAbandonmentRevenue = Σ b.estimatedRevenue  for those reasons, not recovered
```

**Total Lost Revenue** (payment + pricing are *subsets* of abandoned, so they are reported as a
breakdown, not added again):
```
totalLostRevenue = abandonedBookingRevenue + failedSearchRevenue
```

**Recovered Revenue & Recovery Rate:**
```
recoveredRevenue = Σ b.estimatedRevenue  where b.recoveryStatus = RECOVERED
recoveryRate     = recoveredCount / totalLeadCount × 100
```

---

## 3. Rate metrics

**Checkout abandonment rate** (standard, defensible definition):
```
reachedCheckout      = sessions with DATES_SELECTED in history
abandonedCheckout    = reachedCheckout where status = ABANDONED
checkoutAbandonment  = abandonedCheckout / reachedCheckout × 100
```

**Search failure rate:**
```
searchFailureRate = failedSearchCount / (failedSearchCount + successfulSearches) × 100
```

---

## 4. Funnel metrics (`engine/funnel.ts`)

For each ordered stage `i`:
```
count(i)            = sessions whose deepest stage index ≥ i
conversionFromTop   = count(i) / count(0) × 100
dropoffFromPrev     = (count(i-1) − count(i)) / count(i-1) × 100
lostRevenueAtStage  = Σ estimatedRevenue of sessions that abandoned exactly at stage i-1
```

---

## 5. Abandonment reason inference (`engine/inference.ts`)

Ordered, explainable rules — highest-signal first. Hard signals (technical error, zero inventory,
verification failure, payment decline) short-circuit at high confidence. Otherwise the rule is
conditioned on the deepest stage reached and friction properties (deposit amount, insurance cost).
Confidence is bounded 0–100. Example: a session that stalls at `PAYMENT_INITIATED` with a $1,000
deposit → **Deposit Too High**, confidence `min(90, 60 + (1000−500)/50) = 70`.

---

## 6. Demand-gap sizing (`engine/demand.ts`)

Group failed searches by (location, class):
```
recommendedUnits        = ceil(totalSearches / searchesPerRecommendedUnit)
projectedMonthlyRevenue = recommendedUnits × class.avgDailyRate × monthlyUtilizationDays
demandScore             = searchCount-weighted blend of volume and rate value (0–100)
```
Every gap card renders this calculation line-by-line so the operator can audit it before spending
capital.

---

## 7. Revenue attribution & success metrics

Recovered revenue is attributed to the recovery campaign step that preceded conversion (SMS / email
/ discount / manual). Track per-step conversion to optimize the cadence. Program-level success
metrics and targets are in the [PRD §6](PRD.md).
