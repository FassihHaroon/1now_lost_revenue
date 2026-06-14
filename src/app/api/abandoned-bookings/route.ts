/** GET /api/abandoned-bookings — Recovery queue (filterable by status/search). */
import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const repo = getRepository();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const q = (searchParams.get('q') ?? '').toLowerCase();

  let bookings = [...repo.getAbandonedBookings()];
  if (status && status !== 'ALL') bookings = bookings.filter((b) => b.recoveryStatus === status);
  if (q) {
    bookings = bookings.filter(
      (b) =>
        b.customerName.toLowerCase().includes(q) ||
        b.vehicleName.toLowerCase().includes(q) ||
        b.locationName.toLowerCase().includes(q),
    );
  }
  bookings.sort((a, b) => b.estimatedRevenue - a.estimatedRevenue);

  return NextResponse.json({ bookings, total: bookings.length });
}
