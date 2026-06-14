/** GET /api/failed-searches — Failed search log, summary stats and heatmap. */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';
import { computeHeatmap } from '@/lib/engine/heatmap';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const repo = getRepository();
  const searches = [...repo.getFailedSearches()].sort(
    (a, b) => b.potentialRevenue - a.potentialRevenue,
  );

  const totalSearchCount = searches.reduce((s, f) => s + f.searchCount, 0);
  const totalPotentialRevenue = searches.reduce((s, f) => s + f.potentialRevenue, 0);

  // Top shortage location by share of failed searches.
  const byLocation = new Map<string, number>();
  for (const f of searches) byLocation.set(f.locationName, (byLocation.get(f.locationName) ?? 0) + f.searchCount);
  let topLocation = { name: '—', share: 0 };
  for (const [name, count] of byLocation) {
    const share = totalSearchCount > 0 ? Math.round((count / totalSearchCount) * 100) : 0;
    if (share > topLocation.share) topLocation = { name, share };
  }

  return NextResponse.json({
    searches,
    summary: { totalSearchCount, totalPotentialRevenue, topLocation },
    heatmap: computeHeatmap(repo.getSessions()),
  });
}
