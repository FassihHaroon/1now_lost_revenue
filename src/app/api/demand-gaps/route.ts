/** GET /api/demand-gaps — Unmet-demand analysis with transparent sizing math. */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';
import { computeDemandGaps } from '@/lib/engine/demand';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const repo = getRepository();
  const gaps = computeDemandGaps(repo.getFailedSearches());
  const totalProjected = gaps.reduce((s, g) => s + g.projectedMonthlyRevenue, 0);
  return NextResponse.json({ gaps, totalProjectedMonthlyRevenue: totalProjected });
}
