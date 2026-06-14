/** POST /api/admin/reset — re-seed the store back to the baseline dataset. */
import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST() {
  getRepository().reset();
  return NextResponse.json({ ok: true, message: 'Store reset to baseline seed.' });
}
