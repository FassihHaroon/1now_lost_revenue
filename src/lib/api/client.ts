/**
 * Browser API client + a tiny fetching hook.
 * All dashboard screens read through these — the UI never touches the store
 * directly, so pointing at a real backend means changing only the base URL.
 */
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AbandonedBooking,
  DemandGap,
  FailedSearch,
  FunnelStageStat,
  OverviewMetrics,
  Recommendation,
} from '@/lib/domain/types';
import type { Heatmap } from '@/lib/engine/heatmap';

const BASE = '/api';

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

async function postJSON<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

/* ------------------------------- endpoints ------------------------------- */

export const api = {
  overview: () => getJSON<OverviewMetrics>('/metrics/overview'),
  funnel: () =>
    getJSON<{ stages: FunnelStageStat[]; totalLeads: number; reasonCounts: Record<string, number> }>(
      '/funnel',
    ),
  failedSearches: () =>
    getJSON<{
      searches: FailedSearch[];
      summary: {
        totalSearchCount: number;
        totalPotentialRevenue: number;
        topLocation: { name: string; share: number };
      };
      heatmap: Heatmap;
    }>('/failed-searches'),
  demandGaps: () =>
    getJSON<{ gaps: DemandGap[]; totalProjectedMonthlyRevenue: number }>('/demand-gaps'),
  abandonedBookings: (status = 'ALL', q = '') =>
    getJSON<{ bookings: AbandonedBooking[]; total: number }>(
      `/abandoned-bookings?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`,
    ),
  recommendations: () =>
    getJSON<{ recommendations: Recommendation[]; totalProjectedMonthly: number }>(
      '/recommendations',
    ),
  eventLog: () =>
    getJSON<{ log: { timestamp: string; message: string; type: string }[] }>('/events'),

  ingest: (payload: Record<string, unknown>) => postJSON('/events', payload),
  outreach: (id: string, channel: string) =>
    postJSON(`/abandoned-bookings/${id}/outreach`, { channel }),
  recover: (id: string) => postJSON(`/abandoned-bookings/${id}/recover`),
  applyRecommendation: (id: string) => postJSON(`/recommendations/${id}/apply`),
  reset: () => postJSON('/admin/reset'),
};

/* --------------------------------- hook ---------------------------------- */

export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Keep the latest fetcher in a ref (updated in an effect, never during
  // render) so `run` stays stable while always calling the current closure.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetcherRef.current());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  }, []);

  // Re-fetch on mount and whenever the caller's deps change. `run` is stable;
  // depsKey is the change trigger (hence the exhaustive-deps exception).
  const depsKey = JSON.stringify(deps);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void run();
  }, [depsKey, run]);

  return { data, loading, error, refetch: run };
}
