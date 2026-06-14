/**
 * Repository (data access layer)
 * ------------------------------
 * A single in-memory store seeded deterministically at first access. Every API
 * route goes through this interface — so swapping it for a Prisma/PostgreSQL
 * implementation in production is a single-file change (see
 * /docs/INTEGRATION_GUIDE.md). The interface is the production contract.
 */
import type {
  AbandonedBooking,
  BookingSession,
  CampaignStep,
  FailedSearch,
  FunnelStage,
  Recommendation,
  TelemetryEvent,
  EventType,
} from '../domain/types';
import { FUNNEL_STAGES } from '../domain/types';
import { DEMO_TENANT_ID, LOCATIONS, VEHICLES } from '../domain/constants';
import { inferAbandonmentReason, isRecoverableStage } from '../engine/inference';
import { generateRecommendations } from '../engine/recommendations';
import { generateSeed } from './seed';

interface StoreState {
  events: TelemetryEvent[];
  sessions: BookingSession[];
  abandonedBookings: AbandonedBooking[];
  failedSearches: FailedSearch[];
  recommendations: Recommendation[];
  log: { timestamp: string; message: string; type: 'info' | 'success' | 'warn' | 'error' }[];
}

function buildInitialState(): StoreState {
  const seed = generateSeed();
  const now = new Date().toISOString();
  const recommendations = generateRecommendations(
    seed.abandonedBookings,
    seed.failedSearches,
    now,
  );
  return {
    events: [],
    sessions: seed.sessions,
    abandonedBookings: seed.abandonedBookings,
    failedSearches: seed.failedSearches,
    recommendations,
    log: [{ timestamp: new Date().toLocaleTimeString(), message: 'Store initialized from seed dataset.', type: 'info' }],
  };
}

class Repository {
  private state: StoreState;
  constructor() {
    this.state = buildInitialState();
  }

  /* --------------------------------- reads -------------------------------- */
  getSessions(): BookingSession[] {
    return this.state.sessions;
  }
  getAbandonedBookings(): AbandonedBooking[] {
    return this.state.abandonedBookings;
  }
  getFailedSearches(): FailedSearch[] {
    return this.state.failedSearches;
  }
  getRecommendations(): Recommendation[] {
    return this.state.recommendations;
  }
  getLog() {
    return this.state.log;
  }

  /* -------------------------------- writes -------------------------------- */

  /**
   * Ingest a single telemetry event. This is the heart of the integration:
   * 1Now's booking website POSTs here at every funnel step.
   */
  ingestEvent(input: {
    sessionId: string;
    anonymousId?: string;
    userId?: string;
    type: EventType;
    properties?: Record<string, unknown>;
    timestamp?: string;
  }): { session: BookingSession | null; created: boolean } {
    const ts = input.timestamp ?? new Date().toISOString();
    const props = input.properties ?? {};

    const event: TelemetryEvent = {
      id: `evt_${this.state.events.length + 1}_${Date.now().toString(36)}`,
      tenantId: DEMO_TENANT_ID,
      sessionId: input.sessionId,
      anonymousId: input.anonymousId ?? `anon_${input.sessionId}`,
      userId: input.userId,
      type: input.type,
      timestamp: ts,
      properties: props,
    };
    this.state.events.unshift(event);

    let session = this.state.sessions.find((s) => s.id === input.sessionId);
    let created = false;
    if (!session) {
      session = {
        id: input.sessionId,
        tenantId: DEMO_TENANT_ID,
        anonymousId: event.anonymousId,
        userId: input.userId,
        createdAt: ts,
        updatedAt: ts,
        status: 'ACTIVE',
        lastStage: 'VEHICLE_PAGE_VIEWED',
        history: ['VEHICLE_PAGE_VIEWED'],
        estimatedRevenue: 0,
        deviceType: (props.deviceType as BookingSession['deviceType']) ?? 'desktop',
        channel: (props.channel as BookingSession['channel']) ?? 'direct_website',
      };
      this.state.sessions.unshift(session);
      created = true;
    }

    session.updatedAt = ts;
    if (props.location) session.locationCode = String(props.location);
    if (props.vehicleClass) session.vehicleClass = String(props.vehicleClass);
    if (props.startDate) session.startDate = String(props.startDate);
    if (props.endDate) session.endDate = String(props.endDate);
    if (typeof props.totalPrice === 'number') session.estimatedRevenue = props.totalPrice;

    // Advance the funnel if this event is a known stage and is deeper.
    if ((FUNNEL_STAGES as readonly string[]).includes(input.type)) {
      const stage = input.type as FunnelStage;
      const newIdx = FUNNEL_STAGES.indexOf(stage);
      const curIdx = FUNNEL_STAGES.indexOf(session.lastStage);
      if (newIdx > curIdx) {
        session.lastStage = stage;
        for (let i = curIdx + 1; i <= newIdx; i++) session.history.push(FUNNEL_STAGES[i]);
      }
    }

    this.log(`Session ${session.id} → ${input.type}`, 'info');

    // Failed search detection.
    if (input.type === 'SEARCH_FAILED' || props.zeroResults === true) {
      this.recordFailedSearch(session, ts);
    }

    // Conversion.
    if (input.type === 'BOOKING_CONFIRMED') {
      session.status = 'CONVERTED';
      const lead = this.state.abandonedBookings.find((b) => b.sessionId === session!.id);
      if (lead && lead.recoveryStatus !== 'RECOVERED') {
        lead.recoveryStatus = 'RECOVERED';
        this.log(`Lead recovered: ${lead.customerName} ($${lead.estimatedRevenue})`, 'success');
      }
      this.log(`Booking confirmed — session ${session.id} converted.`, 'success');
    }

    // Explicit abandonment signals.
    if (input.type === 'SESSION_TIMEOUT' || input.type === 'PAYMENT_FAILED') {
      this.markAbandoned(session, {
        paymentDeclined: input.type === 'PAYMENT_FAILED' || props.paymentDeclined === true,
        depositRequired: typeof props.depositRequired === 'number' ? props.depositRequired : undefined,
        insuranceSelected: props.insuranceSelected === true,
        insuranceCost: typeof props.insuranceCost === 'number' ? props.insuranceCost : undefined,
        verificationFailed: props.verificationFailed === true,
        zeroResults: props.zeroResults === true,
      });
    }

    this.refreshRecommendations();
    return { session, created };
  }

  private markAbandoned(
    session: BookingSession,
    properties: Parameters<typeof inferAbandonmentReason>[0]['properties'],
  ) {
    if (session.status === 'CONVERTED') return;
    session.status = 'ABANDONED';

    if (!isRecoverableStage(session.lastStage)) {
      this.log(`Session ${session.id} abandoned (pre-qualification, no lead).`, 'warn');
      return;
    }
    if (this.state.abandonedBookings.some((b) => b.sessionId === session.id)) return;

    const { reason, confidence } = inferAbandonmentReason({
      lastStage: session.lastStage,
      properties,
    });
    const loc = LOCATIONS.find((l) => l.code === session.locationCode) ?? LOCATIONS[0];
    const vehicle =
      VEHICLES.find((v) => v.vehicleClass === session.vehicleClass) ?? VEHICLES[0];

    this.state.abandonedBookings.unshift({
      id: `ab_live_${this.state.abandonedBookings.length + 1}`,
      tenantId: DEMO_TENANT_ID,
      sessionId: session.id,
      customerName: session.userId ? `Customer ${session.userId}` : 'Guest Customer',
      email: session.userId ? `${session.userId}@customer.1now.ai` : 'guest@unknown.com',
      phone: '+1 (305) 555-0100',
      vehicleName: vehicle.name,
      vehicleClass: session.vehicleClass ?? vehicle.vehicleClass,
      locationName: loc.name,
      startDate: session.startDate ?? '',
      endDate: session.endDate ?? '',
      estimatedRevenue: session.estimatedRevenue,
      lastStageReached: session.lastStage,
      inferredReason: reason,
      confidenceScore: confidence,
      recoveryStatus: 'PENDING',
      createdAt: new Date().toISOString(),
      campaignStepsSent: [],
    });
    this.log(
      `Session ${session.id} ABANDONED — reason: ${reason} (${confidence}% confidence).`,
      'error',
    );
  }

  private recordFailedSearch(session: BookingSession, ts: string) {
    const loc = LOCATIONS.find((l) => l.code === session.locationCode) ?? LOCATIONS[0];
    const vehicleClass = session.vehicleClass ?? 'SUV (Midsize)';
    const existing = this.state.failedSearches.find(
      (f) => f.locationCode === loc.code && f.vehicleClass === vehicleClass,
    );
    if (existing) {
      existing.searchCount += 1;
      existing.potentialRevenue += Math.round(session.estimatedRevenue || 400);
      existing.timestamp = ts;
    } else {
      this.state.failedSearches.unshift({
        id: `fs_live_${this.state.failedSearches.length + 1}`,
        tenantId: DEMO_TENANT_ID,
        locationName: loc.name,
        locationCode: loc.code,
        vehicleClass,
        startDate: session.startDate ?? ts.slice(0, 10),
        endDate: session.endDate ?? ts.slice(0, 10),
        searchCount: 1,
        demandScore: 50,
        potentialRevenue: Math.round(session.estimatedRevenue || 400),
        timestamp: ts,
      });
    }
    this.log(`Failed search recorded at ${loc.code} for ${vehicleClass}.`, 'warn');
  }

  logOutreach(bookingId: string, step: CampaignStep): AbandonedBooking | null {
    const b = this.state.abandonedBookings.find((x) => x.id === bookingId);
    if (!b) return null;
    b.campaignStepsSent.push(step);
    if (b.recoveryStatus === 'PENDING') b.recoveryStatus = 'CONTACTED';
    this.log(`Outreach (${step.channel}) sent to ${b.customerName}.`, 'success');
    return b;
  }

  recoverBooking(bookingId: string): AbandonedBooking | null {
    const b = this.state.abandonedBookings.find((x) => x.id === bookingId);
    if (!b) return null;
    b.recoveryStatus = 'RECOVERED';
    const s = this.state.sessions.find((x) => x.id === b.sessionId);
    if (s) s.status = 'CONVERTED';
    this.refreshRecommendations();
    this.log(`Booking manually recovered: ${b.customerName} ($${b.estimatedRevenue}).`, 'success');
    return b;
  }

  applyRecommendation(recId: string): Recommendation | null {
    const r = this.state.recommendations.find((x) => x.id === recId);
    if (!r) return null;
    r.status = 'APPLIED';
    this.log(`Recommendation applied: ${r.title}.`, 'success');
    return r;
  }

  reset() {
    this.state = buildInitialState();
  }

  private refreshRecommendations() {
    // Preserve applied/dismissed status across regeneration.
    const statusById = new Map(this.state.recommendations.map((r) => [r.id, r.status]));
    const fresh = generateRecommendations(
      this.state.abandonedBookings,
      this.state.failedSearches,
      new Date().toISOString(),
    );
    for (const r of fresh) {
      const prev = statusById.get(r.id);
      if (prev) r.status = prev;
    }
    this.state.recommendations = fresh;
  }

  private log(message: string, type: 'info' | 'success' | 'warn' | 'error') {
    this.state.log.unshift({ timestamp: new Date().toLocaleTimeString(), message, type });
    if (this.state.log.length > 100) this.state.log.pop();
  }
}

/* ----------------------- singleton (survives HMR) ----------------------- */
const globalForRepo = globalThis as unknown as { __lostRevenueRepo?: Repository };

export function getRepository(): Repository {
  if (!globalForRepo.__lostRevenueRepo) {
    globalForRepo.__lostRevenueRepo = new Repository();
  }
  return globalForRepo.__lostRevenueRepo;
}

export type { Repository };
