/** GET /api/metrics/overview — Executive KPIs, breakdown, trend, reason mix. */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';
import { computeOverview } from '@/lib/engine/revenue';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const repo = getRepository();
  const metrics = computeOverview(
    repo.getAbandonedBookings(),
    repo.getFailedSearches(),
    repo.getSessions(),
    new Date().toISOString(),
  );
  return NextResponse.json(metrics);
}
