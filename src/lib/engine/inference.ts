/**
 * Abandonment Reason Inference Engine
 * -----------------------------------
 * Given the deepest funnel stage a session reached plus the property bag
 * captured along the way, infer the single most-likely reason the customer
 * abandoned, with a confidence score (0-100).
 *
 * The rules are ordered from highest-signal (deterministic failures) to
 * lowest-signal (heuristic drop-offs). This is intentionally explainable —
 * every production recommendation must be traceable to a rule.
 */
import type { AbandonmentReason, FunnelStage } from '../domain/types';

export interface InferenceInput {
  lastStage: FunnelStage;
  properties: {
    paymentDeclined?: boolean;
    depositRequired?: number;
    insuranceCost?: number;
    insuranceSelected?: boolean;
    verificationFailed?: boolean;
    zeroResults?: boolean;
    technicalError?: boolean;
    totalPrice?: number;
  };
}

export interface InferenceResult {
  reason: AbandonmentReason;
  confidence: number;
}

const DEPOSIT_THRESHOLD = 500; // USD — above this is a documented friction point
const INSURANCE_THRESHOLD = 40; // USD/day

export function inferAbandonmentReason({ lastStage, properties: p }: InferenceInput): InferenceResult {
  // --- Deterministic failures (hard signals) ---
  if (p.technicalError) return { reason: 'TECHNICAL_ERROR', confidence: 98 };
  if (p.zeroResults) return { reason: 'NO_INVENTORY', confidence: 100 };
  if (p.verificationFailed) return { reason: 'DRIVER_VERIFICATION_FAILURE', confidence: 96 };
  if (p.paymentDeclined) return { reason: 'PAYMENT_FAILURE', confidence: 100 };

  // --- Stage-conditioned heuristics ---
  switch (lastStage) {
    case 'PAYMENT_INITIATED':
      if (p.depositRequired && p.depositRequired >= DEPOSIT_THRESHOLD) {
        // Higher deposit => higher confidence it was the blocker.
        const conf = Math.min(90, 60 + Math.round((p.depositRequired - DEPOSIT_THRESHOLD) / 50));
        return { reason: 'DEPOSIT_TOO_HIGH', confidence: conf };
      }
      return { reason: 'PRICE_SHOCK', confidence: 82 };

    case 'DRIVER_INFO_COMPLETED':
      if (p.insuranceSelected && p.insuranceCost && p.insuranceCost > INSURANCE_THRESHOLD) {
        return { reason: 'INSURANCE_TOO_HIGH', confidence: 85 };
      }
      return { reason: 'PRICE_SHOCK', confidence: 68 };

    case 'DRIVER_INFO_STARTED':
      return { reason: 'DRIVER_VERIFICATION_FAILURE', confidence: 62 };

    case 'DATES_SELECTED':
    case 'VEHICLE_SELECTED':
      return { reason: 'PRICE_SHOCK', confidence: 74 };

    case 'AVAILABILITY_SEARCH':
      return { reason: 'VEHICLE_UNAVAILABLE', confidence: 70 };

    case 'VEHICLE_PAGE_VIEWED':
      return { reason: 'WEBSITE_EXIT', confidence: 55 };

    default:
      return { reason: 'SESSION_TIMEOUT', confidence: 50 };
  }
}

/** Whether a session that reached this stage qualifies as a recoverable lead. */
export function isRecoverableStage(lastStage: FunnelStage): boolean {
  const recoverable: FunnelStage[] = [
    'DATES_SELECTED',
    'DRIVER_INFO_STARTED',
    'DRIVER_INFO_COMPLETED',
    'PAYMENT_INITIATED',
  ];
  return recoverable.includes(lastStage);
}
