/**
 * Recommendation Engine ("AI Insights")
 * -------------------------------------
 * Generates prioritised, plain-English actions from the analytics. This is the
 * deterministic, rule-grounded implementation chosen for the demo (no external
 * LLM). The production design that swaps this for a Claude-backed generator is
 * documented in /docs/AI_RECOMMENDATION_ENGINE.md — the input/output contract
 * (this Recommendation[] shape) stays identical, so the UI never changes.
 */
import type {
  AbandonedBooking,
  FailedSearch,
  Recommendation,
  AbandonmentReason,
} from '../domain/types';
import { REASON_LABELS } from '../domain/types';
import { DEMO_TENANT_ID } from '../domain/constants';
import { computeDemandGaps } from './demand';

function id(prefix: string, seed: string): string {
  // Stable id derived from content so re-generation is idempotent.
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return `${prefix}_${h.toString(36)}`;
}

export function generateRecommendations(
  bookings: AbandonedBooking[],
  searches: FailedSearch[],
  nowIso: string,
): Recommendation[] {
  const recs: Recommendation[] = [];

  // 1) Fleet acquisition — driven by the single biggest demand gap.
  const gaps = computeDemandGaps(searches);
  if (gaps.length > 0) {
    const g = gaps[0];
    recs.push({
      id: id('rec_fleet', `${g.locationCode}_${g.vehicleClass}`),
      tenantId: DEMO_TENANT_ID,
      type: 'FLEET_ACQUISITION',
      title: `Add ${g.recommendedUnits} ${g.vehicleClass} to ${g.locationName}`,
      description: `${g.locationName} logged ${g.totalSearches} failed searches for ${g.vehicleClass} with zero available inventory. Adding ${g.recommendedUnits} unit(s) is projected to capture ~$${g.projectedMonthlyRevenue.toLocaleString()}/month in unmet demand.`,
      metricAffected: 'Lost Revenue',
      impactEstimate: g.projectedMonthlyRevenue,
      calculation: g.calculation,
      parameters: {
        location: g.locationName,
        vehicleClass: g.vehicleClass,
        units: g.recommendedUnits,
      },
      status: 'OPEN',
      createdAt: nowIso,
    });
  }

  // 2) Deposit adjustment — if deposit is a top abandonment driver.
  const reasonTotals = tallyReasons(bookings);
  const depositCount = reasonTotals.get('DEPOSIT_TOO_HIGH')?.count ?? 0;
  const depositValue = reasonTotals.get('DEPOSIT_TOO_HIGH')?.value ?? 0;
  if (depositCount >= 3) {
    const projected = Math.round(depositValue * 0.45); // 45% est. recovery on deposit-blocked leads
    recs.push({
      id: id('rec_deposit', 'deposit'),
      tenantId: DEMO_TENANT_ID,
      type: 'SECURITY_DEPOSIT_ADJUSTMENT',
      title: 'Lower SUV security deposit from $1,000 to $500',
      description: `${depositCount} checkout abandonments were attributed to "Deposit Too High". Matching the local competitor deposit of $500 is projected to recover ~$${projected.toLocaleString()}/month.`,
      metricAffected: 'Conversion Rate',
      impactEstimate: projected,
      calculation: [
        { label: 'Deposit-blocked leads', value: `${depositCount}` },
        { label: 'Lost value from these leads', value: `$${depositValue.toLocaleString()}` },
        { label: 'Est. recovery rate', value: '45%' },
        {
          label: 'Projected monthly recovery',
          value: `$${depositValue.toLocaleString()} × 0.45 = $${projected.toLocaleString()}`,
        },
      ],
      parameters: { vehicleClass: 'SUV (Midsize)', currentDeposit: 1000, newDeposit: 500 },
      status: 'OPEN',
      createdAt: nowIso,
    });
  }

  // 3) Promotion — if pricing/insurance is a top driver.
  const priceCount =
    (reasonTotals.get('PRICE_SHOCK')?.count ?? 0) +
    (reasonTotals.get('INSURANCE_TOO_HIGH')?.count ?? 0);
  const priceValue =
    (reasonTotals.get('PRICE_SHOCK')?.value ?? 0) +
    (reasonTotals.get('INSURANCE_TOO_HIGH')?.value ?? 0);
  if (priceCount >= 3) {
    const projected = Math.round(priceValue * 0.3);
    recs.push({
      id: id('rec_promo', 'promo'),
      tenantId: DEMO_TENANT_ID,
      type: 'PROMOTION_CAMPAIGN',
      title: 'Launch a 12% weekend price-match promotion',
      description: `${priceCount} sessions abandoned at the price summary (price shock + insurance uplift). A targeted 12% weekend coupon is projected to recover ~$${projected.toLocaleString()}/month and improve utilization.`,
      metricAffected: 'Fleet Utilization',
      impactEstimate: projected,
      calculation: [
        { label: 'Price-sensitive abandonments', value: `${priceCount}` },
        { label: 'Lost value', value: `$${priceValue.toLocaleString()}` },
        { label: 'Est. recovery rate', value: '30%' },
        {
          label: 'Projected monthly recovery',
          value: `$${priceValue.toLocaleString()} × 0.30 = $${projected.toLocaleString()}`,
        },
      ],
      parameters: { discountPercent: 12, couponCode: 'WEEKEND12', appliesTo: 'weekend pickups' },
      status: 'OPEN',
      createdAt: nowIso,
    });
  }

  return recs.sort((a, b) => b.impactEstimate - a.impactEstimate);
}

function tallyReasons(
  bookings: AbandonedBooking[],
): Map<AbandonmentReason, { value: number; count: number }> {
  const map = new Map<AbandonmentReason, { value: number; count: number }>();
  for (const b of bookings) {
    if (b.recoveryStatus === 'RECOVERED') continue;
    const cur = map.get(b.inferredReason) ?? { value: 0, count: 0 };
    cur.value += b.estimatedRevenue;
    cur.count += 1;
    map.set(b.inferredReason, cur);
  }
  return map;
}

export { REASON_LABELS };
