/**
 * Lost Revenue Dashboard — Domain Types
 * -------------------------------------
 * The canonical TypeScript contract shared by the API, the calculation
 * engines, the persistence layer and the UI. These map 1:1 to the
 * production PostgreSQL schema documented in /docs/DATABASE_DESIGN.md.
 */

/** Ordered stages of the 1Now booking funnel. Index = depth in the funnel. */
export const FUNNEL_STAGES = [
  'VEHICLE_PAGE_VIEWED',
  'AVAILABILITY_SEARCH',
  'VEHICLE_SELECTED',
  'DATES_SELECTED',
  'DRIVER_INFO_STARTED',
  'DRIVER_INFO_COMPLETED',
  'PAYMENT_INITIATED',
  'PAYMENT_COMPLETED',
  'BOOKING_CONFIRMED',
] as const;

export type FunnelStage = (typeof FUNNEL_STAGES)[number];

/** Human-readable labels for funnel stages (UI display). */
export const STAGE_LABELS: Record<FunnelStage, string> = {
  VEHICLE_PAGE_VIEWED: 'Vehicle Page Viewed',
  AVAILABILITY_SEARCH: 'Availability Search',
  VEHICLE_SELECTED: 'Vehicle Selected',
  DATES_SELECTED: 'Dates Selected',
  DRIVER_INFO_STARTED: 'Driver Info Started',
  DRIVER_INFO_COMPLETED: 'Driver Info Completed',
  PAYMENT_INITIATED: 'Payment Initiated',
  PAYMENT_COMPLETED: 'Payment Completed',
  BOOKING_CONFIRMED: 'Booking Confirmed',
};

/** Event types accepted by the ingestion endpoint. */
export type EventType = FunnelStage | 'SEARCH_FAILED' | 'PAYMENT_FAILED' | 'SESSION_TIMEOUT';

/** Inferred reason a session was abandoned. */
export type AbandonmentReason =
  | 'PRICE_SHOCK'
  | 'DEPOSIT_TOO_HIGH'
  | 'PAYMENT_FAILURE'
  | 'INSURANCE_TOO_HIGH'
  | 'DRIVER_VERIFICATION_FAILURE'
  | 'VEHICLE_UNAVAILABLE'
  | 'NO_INVENTORY'
  | 'SESSION_TIMEOUT'
  | 'WEBSITE_EXIT'
  | 'TECHNICAL_ERROR';

export const REASON_LABELS: Record<AbandonmentReason, string> = {
  PRICE_SHOCK: 'Price Shock',
  DEPOSIT_TOO_HIGH: 'Deposit Too High',
  PAYMENT_FAILURE: 'Payment Failure',
  INSURANCE_TOO_HIGH: 'Insurance Cost Too High',
  DRIVER_VERIFICATION_FAILURE: 'Driver Verification Failure',
  VEHICLE_UNAVAILABLE: 'Vehicle Unavailable',
  NO_INVENTORY: 'No Inventory Available',
  SESSION_TIMEOUT: 'Session Timeout',
  WEBSITE_EXIT: 'Website Exit',
  TECHNICAL_ERROR: 'Technical Error',
};

export type SessionStatus = 'ACTIVE' | 'ABANDONED' | 'CONVERTED';
export type RecoveryStatus = 'PENDING' | 'CONTACTED' | 'RECOVERED' | 'EXPIRED';
export type RecommendationType =
  | 'FLEET_ACQUISITION'
  | 'SECURITY_DEPOSIT_ADJUSTMENT'
  | 'PROMOTION_CAMPAIGN'
  | 'PRICING_ADJUSTMENT'
  | 'INSURANCE_BUNDLING';
export type RecommendationStatus = 'OPEN' | 'APPLIED' | 'DISMISSED';
export type DeviceType = 'desktop' | 'mobile' | 'tablet';
export type Channel = 'direct_website' | 'turo' | 'marketplace' | 'referral';

/* ----------------------------- Reference data ---------------------------- */

export interface Location {
  id: string;
  code: string; // e.g. "MIA"
  name: string; // e.g. "Miami Int'l Airport"
  city: string;
  state: string;
}

export interface VehicleClass {
  id: string;
  name: string; // e.g. "SUV (Midsize)"
  avgDailyRate: number; // USD/day baseline
  avgRentalDays: number; // typical rental length for this class
}

export interface Vehicle {
  id: string;
  name: string; // e.g. "Tesla Model Y Long Range"
  vehicleClass: string; // VehicleClass.name
  locationCode: string;
}

/* ------------------------------- Telemetry ------------------------------- */

export interface TelemetryEvent {
  id: string;
  tenantId: string;
  sessionId: string;
  anonymousId: string;
  userId?: string;
  type: EventType;
  timestamp: string; // ISO-8601
  properties: Record<string, unknown>;
}

export interface BookingSession {
  id: string;
  tenantId: string;
  anonymousId: string;
  userId?: string;
  createdAt: string;
  updatedAt: string;
  status: SessionStatus;
  /** Deepest funnel stage reached. */
  lastStage: FunnelStage;
  /** All stages reached, in order. */
  history: FunnelStage[];
  locationCode?: string;
  vehicleClass?: string;
  startDate?: string;
  endDate?: string;
  estimatedRevenue: number;
  deviceType: DeviceType;
  channel: Channel;
}

/* --------------------------- Derived analytics --------------------------- */

export interface AbandonedBooking {
  id: string;
  tenantId: string;
  sessionId: string;
  customerName: string;
  email: string;
  phone: string;
  vehicleName: string;
  vehicleClass: string;
  locationName: string;
  startDate: string;
  endDate: string;
  estimatedRevenue: number;
  lastStageReached: FunnelStage;
  inferredReason: AbandonmentReason;
  confidenceScore: number; // 0-100
  recoveryStatus: RecoveryStatus;
  createdAt: string;
  campaignStepsSent: CampaignStep[];
}

export interface CampaignStep {
  channel: 'SMS' | 'EMAIL' | 'MANUAL' | 'DISCOUNT';
  label: string;
  sentAt: string;
}

export interface FailedSearch {
  id: string;
  tenantId: string;
  locationName: string;
  locationCode: string;
  vehicleClass: string;
  startDate: string;
  endDate: string;
  searchCount: number;
  /** Composite 0-100 score weighting volume, recency and rate value. */
  demandScore: number;
  potentialRevenue: number;
  timestamp: string;
}

export interface Recommendation {
  id: string;
  tenantId: string;
  type: RecommendationType;
  title: string;
  description: string;
  metricAffected: string;
  /** Estimated incremental monthly revenue in USD. */
  impactEstimate: number;
  /** Transparent calculation breakdown shown in the UI. */
  calculation: CalculationStep[];
  parameters: Record<string, unknown>;
  status: RecommendationStatus;
  createdAt: string;
}

export interface CalculationStep {
  label: string;
  value: string;
}

/* ------------------------------ API payloads ----------------------------- */

export interface OverviewMetrics {
  totalLostRevenue: number;
  recoveredRevenue: number;
  recoveryRate: number;
  pendingLeads: number;
  abandonmentRate: number;
  searchFailureRate: number;
  breakdown: {
    abandonedBookingRevenue: number;
    failedSearchRevenue: number;
    paymentFailureRevenue: number;
    pricingAbandonmentRevenue: number;
  };
  reasonBreakdown: { reason: AbandonmentReason; label: string; value: number; count: number }[];
  dailyTrend: { date: string; lost: number; recovered: number }[];
  generatedAt: string;
}

export interface FunnelStageStat {
  stage: FunnelStage;
  label: string;
  count: number;
  conversionFromTop: number; // % of stage 1
  dropoffFromPrev: number; // % lost vs previous stage
  lostRevenueAtStage: number;
}

export interface DemandGap {
  locationCode: string;
  locationName: string;
  vehicleClass: string;
  totalSearches: number;
  demandScore: number;
  recommendedUnits: number;
  projectedMonthlyRevenue: number;
  calculation: CalculationStep[];
}
