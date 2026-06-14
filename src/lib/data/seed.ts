/**
 * Deterministic Seed Generator
 * ----------------------------
 * Produces a realistic, internally-consistent dataset (sessions, abandoned
 * bookings, failed searches) using a seeded PRNG so every restart / deploy
 * renders the same numbers. This stands in for real 1Now telemetry; in
 * production these records arrive via the /api/events ingestion endpoint and
 * the nightly abandonment sweep. See /docs/INTEGRATION_GUIDE.md.
 */
import type {
  AbandonedBooking,
  BookingSession,
  FailedSearch,
  FunnelStage,
  Channel,
  DeviceType,
} from '../domain/types';
import { FUNNEL_STAGES } from '../domain/types';
import {
  DEMO_TENANT_ID,
  LOCATIONS,
  VEHICLE_CLASSES,
  VEHICLES,
  vehicleClassByName,
} from '../domain/constants';
import { inferAbandonmentReason, isRecoverableStage } from '../engine/inference';

export interface SeedData {
  sessions: BookingSession[];
  abandonedBookings: AbandonedBooking[];
  failedSearches: FailedSearch[];
}

/** mulberry32 — small, fast, seedable PRNG. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Alice', 'Marcus', 'Carlos', 'Sarah', 'David', 'Priya', 'James', 'Maria', 'Liam', 'Noah', 'Emma', 'Olivia', 'Sophia', 'Ethan', 'Ava', 'Daniel', 'Grace', 'Lucas', 'Mia', 'Ben'];
const LAST = ['Smith', 'Vance', 'Santana', 'Jenkins', 'Kim', 'Patel', 'Brooks', 'Garcia', 'Nguyen', 'Reed', 'Khan', 'Lopez', 'Turner', 'Foster', 'Bennett', 'Cruz', 'Ward', 'Diaz', 'Hughes', 'Murphy'];
const EMAIL_DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com'];
const CHANNELS: Channel[] = ['direct_website', 'turo', 'marketplace', 'referral'];
const DEVICES: DeviceType[] = ['desktop', 'mobile', 'tablet'];

/**
 * Stage-to-stage retention probabilities. A session that reaches stage i
 * advances to stage i+1 with probability RETENTION[i]. Tuned so the funnel
 * mirrors a real rental checkout (big drop at price/payment).
 */
const RETENTION = [0.85, 0.73, 0.87, 0.78, 0.83, 0.66, 0.78, 0.92];

export function generateSeed(seed = 17): SeedData {
  const rand = mulberry32(seed);
  const now = new Date();
  const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

  const sessions: BookingSession[] = [];
  const abandonedBookings: AbandonedBooking[] = [];

  const N_SESSIONS = 1400;

  for (let i = 0; i < N_SESSIONS; i++) {
    // Timestamp spread across the last 14 days, weighted toward recent days.
    const daysAgo = Math.floor(rand() * rand() * 14);
    const created = new Date(now);
    created.setDate(now.getDate() - daysAgo);
    created.setHours(between(7, 21), between(0, 59), 0, 0);

    // MIA is over-demanded for SUVs (the core story).
    const location = rand() < 0.45 ? LOCATIONS[0] : pick(LOCATIONS);
    const vehicleClass =
      rand() < 0.4 ? VEHICLE_CLASSES[1] /* Midsize SUV */ : pick(VEHICLE_CLASSES);

    const rentalDays = Math.max(1, vehicleClass.avgRentalDays + between(-1, 2));
    const dailyRate = vehicleClass.avgDailyRate * (0.9 + rand() * 0.3);
    const estimatedRevenue = Math.round(dailyRate * rentalDays * 100) / 100;

    const start = new Date(created);
    start.setDate(start.getDate() + between(3, 30));
    const end = new Date(start);
    end.setDate(end.getDate() + rentalDays);

    // Walk the funnel using retention probabilities.
    let depth = 0;
    while (depth < FUNNEL_STAGES.length - 1 && rand() < RETENTION[depth]) depth++;
    const lastStage = FUNNEL_STAGES[depth];
    const history = FUNNEL_STAGES.slice(0, depth + 1) as FunnelStage[];

    const converted = lastStage === 'BOOKING_CONFIRMED';
    // A few of the most-recent sessions are still active.
    const stillActive = !converted && daysAgo === 0 && rand() < 0.25;
    const status = converted ? 'CONVERTED' : stillActive ? 'ACTIVE' : 'ABANDONED';

    const session: BookingSession = {
      id: `sess_${(seed * 100000 + i).toString(36)}`,
      tenantId: DEMO_TENANT_ID,
      anonymousId: `anon_${(seed * 200000 + i).toString(36)}`,
      userId: rand() < 0.35 ? `usr_${between(1000, 9999)}` : undefined,
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
      status,
      lastStage,
      history,
      locationCode: location.code,
      vehicleClass: vehicleClass.name,
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      estimatedRevenue,
      deviceType: pick(DEVICES),
      channel: pick(CHANNELS),
    };
    sessions.push(session);

    // Promote qualified abandoned sessions to recoverable leads.
    if (status === 'ABANDONED' && isRecoverableStage(lastStage)) {
      const fn = pick(FIRST);
      const ln = pick(LAST);

      // Synthesize the friction properties that drove the exit.
      const properties = {
        paymentDeclined: lastStage === 'PAYMENT_INITIATED' && rand() < 0.3,
        depositRequired: rand() < 0.4 ? 1000 : 300,
        insuranceSelected: lastStage === 'DRIVER_INFO_COMPLETED' && rand() < 0.5,
        insuranceCost: rand() < 0.5 ? 90 : 25,
        verificationFailed: lastStage === 'DRIVER_INFO_STARTED' && rand() < 0.35,
      };
      const { reason, confidence } = inferAbandonmentReason({ lastStage, properties });

      // Recovery status distribution.
      const r = rand();
      const recoveryStatus =
        r < 0.55 ? 'PENDING' : r < 0.75 ? 'CONTACTED' : r < 0.9 ? 'RECOVERED' : 'EXPIRED';

      const vehicle =
        VEHICLES.find((v) => v.vehicleClass === vehicleClass.name) ??
        VEHICLES[0];

      const campaignStepsSent =
        recoveryStatus === 'PENDING'
          ? []
          : recoveryStatus === 'CONTACTED'
            ? [{ channel: 'SMS' as const, label: 'SMS reminder (30 min)', sentAt: created.toISOString() }]
            : recoveryStatus === 'RECOVERED'
              ? [
                  { channel: 'SMS' as const, label: 'SMS reminder (30 min)', sentAt: created.toISOString() },
                  { channel: 'EMAIL' as const, label: 'Recovery email (2 hr)', sentAt: created.toISOString() },
                ]
              : [
                  { channel: 'EMAIL' as const, label: 'Recovery email (2 hr)', sentAt: created.toISOString() },
                  { channel: 'DISCOUNT' as const, label: '10% win-back offer (72 hr)', sentAt: created.toISOString() },
                ];

      abandonedBookings.push({
        id: `ab_${(seed * 300000 + i).toString(36)}`,
        tenantId: DEMO_TENANT_ID,
        sessionId: session.id,
        customerName: `${fn} ${ln}`,
        email: `${fn.toLowerCase()}.${ln.toLowerCase()}@${pick(EMAIL_DOMAINS)}`,
        phone: `+1 (${between(305, 786)}) 555-0${between(100, 199)}`,
        vehicleName: vehicle.name,
        vehicleClass: vehicleClass.name,
        locationName: location.name,
        startDate: session.startDate!,
        endDate: session.endDate!,
        estimatedRevenue,
        lastStageReached: lastStage,
        inferredReason: reason,
        confidenceScore: confidence,
        recoveryStatus,
        createdAt: created.toISOString(),
        campaignStepsSent,
      });
    }
  }

  const failedSearches = generateFailedSearches(rand, now, between);

  return { sessions, abandonedBookings, failedSearches };
}

/**
 * Failed searches are aggregated demand records (location × class × date band).
 * Weighted heavily toward MIA / Midsize-SUV to create a clear, actionable gap.
 */
function generateFailedSearches(
  rand: () => number,
  now: Date,
  between: (a: number, b: number) => number,
): FailedSearch[] {
  const out: FailedSearch[] = [];
  // (locationIndex, classIndex, weight) — weight ~ relative demand pressure.
  const profiles: [number, number, number][] = [
    [0, 1, 92], // MIA, Midsize SUV  <-- headline gap
    [0, 3, 41], // MIA, Convertible
    [0, 2, 27], // MIA, Luxury SUV
    [0, 5, 19], // MIA, Luxury Sedan
    [1, 4, 33], // FLL, Minivan
    [1, 1, 24], // FLL, Midsize SUV
    [2, 1, 48], // MCO, Midsize SUV
    [2, 4, 22], // MCO, Minivan
    [3, 1, 18], // TPA, Midsize SUV
  ];

  let idx = 0;
  for (const [li, ci, baseWeight] of profiles) {
    const loc = LOCATIONS[li];
    const vc = VEHICLE_CLASSES[ci];
    const searchCount = baseWeight + between(-6, 8);
    const ts = new Date(now);
    ts.setDate(now.getDate() - between(0, 6));
    ts.setHours(between(10, 18), 0, 0, 0);

    const start = new Date(now);
    start.setDate(now.getDate() + between(7, 40));
    const end = new Date(start);
    end.setDate(start.getDate() + vc.avgRentalDays);

    const potentialRevenue = Math.round(searchCount * vc.avgDailyRate * vc.avgRentalDays);
    // Demand score: normalized blend of volume and rate value.
    const demandScore = Math.min(
      100,
      Math.round((searchCount / 100) * 60 + (vc.avgDailyRate / 210) * 40),
    );

    out.push({
      id: `fs_${idx++}`,
      tenantId: DEMO_TENANT_ID,
      locationName: loc.name,
      locationCode: loc.code,
      vehicleClass: vc.name,
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      searchCount,
      demandScore,
      potentialRevenue,
      timestamp: ts.toISOString(),
    });
  }

  return out.sort((a, b) => b.potentialRevenue - a.potentialRevenue);
}

void vehicleClassByName; // referenced for parity with production config loader
