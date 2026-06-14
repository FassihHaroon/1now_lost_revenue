/**
 * POST /api/events  — Telemetry ingestion endpoint (the integration surface).
 * GET  /api/events  — Recent event log (used by the simulator console).
 *
 * 1Now's booking website calls POST at every funnel step. CORS is open so the
 * browser SDK can post cross-origin; lock this to your domains in production.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/data/repository';
import { ingestEventSchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers: CORS });
  }

  const parsed = ingestEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 422, headers: CORS },
    );
  }

  const repo = getRepository();
  const { session, created } = repo.ingestEvent(parsed.data);

  return NextResponse.json(
    {
      ok: true,
      sessionCreated: created,
      session: session
        ? { id: session.id, status: session.status, lastStage: session.lastStage }
        : null,
    },
    { status: 202, headers: CORS },
  );
}

export async function GET() {
  const repo = getRepository();
  return NextResponse.json({ log: repo.getLog().slice(0, 50) }, { headers: CORS });
}
