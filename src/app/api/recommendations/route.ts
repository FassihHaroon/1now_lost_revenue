/** GET /api/recommendations — AI insights (rule-grounded recommendations). */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const repo = getRepository();
  const recommendations = repo.getRecommendations();
  const totalProjected = recommendations
    .filter((r) => r.status !== 'DISMISSED')
    .reduce((s, r) => s + r.impactEstimate, 0);
  return NextResponse.json({ recommendations, totalProjectedMonthly: totalProjected });
}
