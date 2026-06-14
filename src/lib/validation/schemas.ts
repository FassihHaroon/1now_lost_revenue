/**
 * Request validation schemas (zod).
 * The ingestion schema is the public contract 1Now's booking site must honour.
 */
import { z } from 'zod';
import { FUNNEL_STAGES } from '../domain/types';

const EVENT_TYPES = [...FUNNEL_STAGES, 'SEARCH_FAILED', 'PAYMENT_FAILED', 'SESSION_TIMEOUT'] as const;

export const ingestEventSchema = z.object({
  sessionId: z.string().min(1, 'sessionId is required'),
  anonymousId: z.string().optional(),
  userId: z.string().optional(),
  type: z.enum(EVENT_TYPES),
  timestamp: z.string().datetime().optional(),
  properties: z
    .object({
      location: z.string().optional(),
      vehicleClass: z.string().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      totalPrice: z.number().optional(),
      depositRequired: z.number().optional(),
      insuranceCost: z.number().optional(),
      insuranceSelected: z.boolean().optional(),
      paymentDeclined: z.boolean().optional(),
      verificationFailed: z.boolean().optional(),
      zeroResults: z.boolean().optional(),
      technicalError: z.boolean().optional(),
      deviceType: z.enum(['desktop', 'mobile', 'tablet']).optional(),
      channel: z.enum(['direct_website', 'turo', 'marketplace', 'referral']).optional(),
    })
    .passthrough()
    .optional(),
});

export type IngestEventInput = z.infer<typeof ingestEventSchema>;

export const outreachSchema = z.object({
  channel: z.enum(['SMS', 'EMAIL', 'MANUAL', 'DISCOUNT']),
  label: z.string().optional(),
});
