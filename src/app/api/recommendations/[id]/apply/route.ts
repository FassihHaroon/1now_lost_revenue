/** POST /api/recommendations/:id/apply — mark a recommendation as applied. */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const repo = getRepository();
  const rec = repo.applyRecommendation(id);
  if (!rec) return NextResponse.json({ error: 'Recommendation not found' }, { status: 404 });
  return NextResponse.json({ ok: true, recommendation: rec });
}
