/** POST /api/abandoned-bookings/:id/outreach — log a recovery touch. */
import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';
import { outreachSchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    /* empty body allowed */
  }
  const parsed = outreachSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 });
  }

  const repo = getRepository();
  const labels: Record<string, string> = {
    SMS: 'SMS reminder',
    EMAIL: 'Recovery email',
    MANUAL: 'Manual outreach logged',
    DISCOUNT: 'Win-back discount offered',
  };
  const booking = repo.logOutreach(id, {
    channel: parsed.data.channel,
    label: parsed.data.label ?? labels[parsed.data.channel],
    sentAt: new Date().toISOString(),
  });
  if (!booking) return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  return NextResponse.json({ ok: true, booking });
}
