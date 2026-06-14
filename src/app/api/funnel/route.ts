/** GET /api/funnel — Stage-by-stage conversion, drop-off and lost revenue. */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';
import { computeFunnel } from '@/lib/engine/funnel';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const repo = getRepository();
  const stages = computeFunnel(repo.getSessions());

  // Reason mix among recoverable abandoned leads (drives the diagnostics panel).
  const bookings = repo.getAbandonedBookings().filter((b) => b.recoveryStatus !== 'RECOVERED');
  const reasonCounts = new Map<string, number>();
  for (const b of bookings) reasonCounts.set(b.inferredReason, (reasonCounts.get(b.inferredReason) ?? 0) + 1);
  const totalLeads = bookings.length;

  return NextResponse.json({
    stages,
    totalLeads,
    reasonCounts: Object.fromEntries(reasonCounts),
  });
}
