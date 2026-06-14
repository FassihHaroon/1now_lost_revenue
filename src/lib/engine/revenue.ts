/**
 * Lost Revenue Calculation Engine
 * -------------------------------
 * Every figure on the Executive Overview is produced here, from the raw
 * abandoned-booking and failed-search records. Formulas are documented in
 * /docs/ANALYTICS_FRAMEWORK.md and mirrored as comments below so the numbers
 * are defensible to a CFO.
 */
import type {
  AbandonedBooking,
  FailedSearch,
  OverviewMetrics,
  BookingSession,
  AbandonmentReason,
} from '../domain/types';
import { REASON_LABELS } from '../domain/types';
import { ASSUMPTIONS } from '../domain/constants';
import { isRecoverableStage } from './inference';

const PRICING_REASONS: AbandonmentReason[] = ['PRICE_SHOCK', 'DEPOSIT_TOO_HIGH', 'INSURANCE_TOO_HIGH'];

/**
 * Abandoned Booking Lost Revenue
 *   = Σ estimatedRevenue for abandoned, non-recovered bookings
 * Only bookings that reached a recoverable stage count — earlier exits are
 * browsing, not lost intent.
 */
export function abandonedBookingRevenue(bookings: AbandonedBooking[]): number {
  return bookings
    .filter((b) => b.recoveryStatus !== 'RECOVERED' && isRecoverableStage(b.lastStageReached))
    .reduce((sum, b) => sum + b.estimatedRevenue, 0);
}

/**
 * Failed Search Lost Revenue (expected value)
 *   = Σ (potentialRevenue × failedSearchConversionRate)
 * potentialRevenue already encodes searchCount × dailyRate × rentalDays.
 */
export function failedSearchRevenue(searches: FailedSearch[]): number {
  const gross = searches.reduce((sum, s) => sum + s.potentialRevenue, 0);
  return gross * ASSUMPTIONS.failedSearchConversionRate;
}

/** Payment Failure Lost Revenue = Σ estimatedRevenue where reason = PAYMENT_FAILURE, not recovered. */
export function paymentFailureRevenue(bookings: AbandonedBooking[]): number {
  return bookings
    .filter((b) => b.inferredReason === 'PAYMENT_FAILURE' && b.recoveryStatus !== 'RECOVERED')
    .reduce((sum, b) => sum + b.estimatedRevenue, 0);
}

/** Pricing Abandonment Revenue = Σ estimatedRevenue where reason ∈ {price, deposit, insurance}. */
export function pricingAbandonmentRevenue(bookings: AbandonedBooking[]): number {
  return bookings
    .filter((b) => PRICING_REASONS.includes(b.inferredReason) && b.recoveryStatus !== 'RECOVERED')
    .reduce((sum, b) => sum + b.estimatedRevenue, 0);
}

/** Recovered Revenue = Σ estimatedRevenue for bookings marked RECOVERED. */
export function recoveredRevenue(bookings: AbandonedBooking[]): number {
  return bookings
    .filter((b) => b.recoveryStatus === 'RECOVERED')
    .reduce((sum, b) => sum + b.estimatedRevenue, 0);
}

/** Recovery Rate = recovered / (all closed leads) × 100. */
export function recoveryRate(bookings: AbandonedBooking[]): number {
  if (bookings.length === 0) return 0;
  const recovered = bookings.filter((b) => b.recoveryStatus === 'RECOVERED').length;
  return (recovered / bookings.length) * 100;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Assemble the full Executive Overview metrics object. Pure function of the
 * stored records — no side effects, fully deterministic.
 */
export function computeOverview(
  bookings: AbandonedBooking[],
  searches: FailedSearch[],
  sessions: BookingSession[],
  nowIso: string,
): OverviewMetrics {
  const abandoned = round2(abandonedBookingRevenue(bookings));
  const failedSearch = round2(failedSearchRevenue(searches));
  const payment = round2(paymentFailureRevenue(bookings));
  const pricing = round2(pricingAbandonmentRevenue(bookings));
  const recovered = round2(recoveredRevenue(bookings));

  const totalLost = round2(abandoned + failedSearch);

  // Checkout abandonment rate = sessions abandoned after reaching the checkout
  // (Dates Selected) / sessions that reached checkout. This is the standard,
  // defensible definition (browsers who never started checkout are excluded).
  const reachedCheckout = sessions.filter((s) => s.history.includes('DATES_SELECTED'));
  const abandonedCheckout = reachedCheckout.filter((s) => s.status === 'ABANDONED');
  const abandonmentRate =
    reachedCheckout.length > 0 ? (abandonedCheckout.length / reachedCheckout.length) * 100 : 0;

  // Search failure rate = failed searches / all searches.
  const totalSearchCount = searches.reduce((s, f) => s + f.searchCount, 0);
  const successfulSearches = sessions.filter((s) =>
    s.history.includes('VEHICLE_SELECTED'),
  ).length;
  const searchFailureRate =
    totalSearchCount + successfulSearches > 0
      ? (totalSearchCount / (totalSearchCount + successfulSearches)) * 100
      : 0;

  // Reason breakdown (lost revenue grouped by inferred reason).
  const reasonMap = new Map<AbandonmentReason, { value: number; count: number }>();
  for (const b of bookings) {
    if (b.recoveryStatus === 'RECOVERED') continue;
    const cur = reasonMap.get(b.inferredReason) ?? { value: 0, count: 0 };
    cur.value += b.estimatedRevenue;
    cur.count += 1;
    reasonMap.set(b.inferredReason, cur);
  }
  const reasonBreakdown = [...reasonMap.entries()]
    .map(([reason, v]) => ({
      reason,
      label: REASON_LABELS[reason],
      value: round2(v.value),
      count: v.count,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    totalLostRevenue: totalLost,
    recoveredRevenue: recovered,
    recoveryRate: round2(recoveryRate(bookings)),
    pendingLeads: bookings.filter((b) => b.recoveryStatus === 'PENDING').length,
    abandonmentRate: round2(abandonmentRate),
    searchFailureRate: round2(searchFailureRate),
    breakdown: {
      abandonedBookingRevenue: abandoned,
      failedSearchRevenue: failedSearch,
      paymentFailureRevenue: payment,
      pricingAbandonmentRevenue: pricing,
    },
    reasonBreakdown,
    dailyTrend: buildDailyTrend(bookings, searches, nowIso),
    generatedAt: nowIso,
  };
}

/** Build a 7-day lost-vs-recovered trend from record timestamps. */
function buildDailyTrend(
  bookings: AbandonedBooking[],
  searches: FailedSearch[],
  nowIso: string,
): { date: string; lost: number; recovered: number }[] {
  const now = new Date(nowIso);
  const days: { date: string; lost: number; recovered: number }[] = [];

  for (let i = 6; i >= 0; i--) {
    const day = new Date(now);
    day.setDate(now.getDate() - i);
    const key = day.toISOString().slice(0, 10);
    const label = day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const dayBookings = bookings.filter((b) => b.createdAt.slice(0, 10) === key);
    const daySearches = searches.filter((s) => s.timestamp.slice(0, 10) === key);

    const lost =
      dayBookings
        .filter((b) => b.recoveryStatus !== 'RECOVERED')
        .reduce((s, b) => s + b.estimatedRevenue, 0) +
      daySearches.reduce((s, f) => s + f.potentialRevenue, 0) *
        ASSUMPTIONS.failedSearchConversionRate;

    const recovered = dayBookings
      .filter((b) => b.recoveryStatus === 'RECOVERED')
      .reduce((s, b) => s + b.estimatedRevenue, 0);

    days.push({ date: label, lost: round2(lost), recovered: round2(recovered) });
  }
  return days;
}
