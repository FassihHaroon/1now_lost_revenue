/** POST /api/abandoned-bookings/:id/recover — mark a lead as recovered. */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const repo = getRepository();
  const booking = repo.recoverBooking(id);
  if (!booking) return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  return NextResponse.json({ ok: true, booking });
}
