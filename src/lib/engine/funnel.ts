/**
 * Funnel Aggregation Engine
 * -------------------------
 * Computes stage-by-stage conversion and drop-off from raw sessions, plus the
 * lost revenue attributable to each drop-off transition.
 */
import type { BookingSession, FunnelStageStat } from '../domain/types';
import { FUNNEL_STAGES, STAGE_LABELS } from '../domain/types';

function maxStageIndex(session: BookingSession): number {
  return FUNNEL_STAGES.indexOf(session.lastStage);
}

export function computeFunnel(sessions: BookingSession[]): FunnelStageStat[] {
  // Count sessions that reached *at least* each stage.
  const reachedCounts = FUNNEL_STAGES.map(
    (_, idx) => sessions.filter((s) => maxStageIndex(s) >= idx).length,
  );

  const top = reachedCounts[0] || 1;

  return FUNNEL_STAGES.map((stage, idx) => {
    const count = reachedCounts[idx];
    const prev = idx === 0 ? count : reachedCounts[idx - 1];
    const dropoff = prev > 0 ? ((prev - count) / prev) * 100 : 0;

    // Lost revenue at this stage = Σ estimatedRevenue of sessions that
    // abandoned exactly here (reached prev stage but not this one).
    const lostHere =
      idx === 0
        ? 0
        : sessions
            .filter((s) => s.status === 'ABANDONED' && maxStageIndex(s) === idx - 1)
            .reduce((sum, s) => sum + s.estimatedRevenue, 0);

    return {
      stage,
      label: STAGE_LABELS[stage],
      count,
      conversionFromTop: Math.round((count / top) * 1000) / 10,
      dropoffFromPrev: Math.round(dropoff * 10) / 10,
      lostRevenueAtStage: Math.round(lostHere * 100) / 100,
    };
  });
}
