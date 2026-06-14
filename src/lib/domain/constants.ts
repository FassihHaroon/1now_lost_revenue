/**
 * Reference data + tunable business assumptions for the Lost Revenue engine.
 * In production these move to per-tenant configuration tables; here they are
 * the documented defaults used by the calculation engines.
 */
import type { Location, VehicleClass, Vehicle } from './types';

export const DEMO_TENANT_ID = 'tnt_1now_demo_01';
export const DEMO_TENANT_NAME = 'Sunshine Fleet Rentals';

/** Business assumptions — see /docs/ANALYTICS_FRAMEWORK.md for derivation. */
export const ASSUMPTIONS = {
  /** Probability an unmet (failed) search would have converted if inventory existed. */
  failedSearchConversionRate: 0.18,
  /** Minutes of inactivity before a session is marked abandoned. */
  abandonmentTimeoutMinutes: 30,
  /** Monthly billable days per vehicle used in fleet-acquisition ROI. */
  monthlyUtilizationDays: 20,
  /** Failed searches per recommended additional unit (demand-to-supply ratio). */
  searchesPerRecommendedUnit: 25,
  /** Industry benchmark recovery rate for abandoned-cart campaigns. */
  industryRecoveryRate: 8.5,
  /** Minimum qualified stage for a session to become a recoverable lead. */
  recoverableFromStage: 'DATES_SELECTED' as const,
} as const;

export const LOCATIONS: Location[] = [
  { id: 'loc_mia', code: 'MIA', name: "Miami Int'l Airport", city: 'Miami', state: 'FL' },
  { id: 'loc_fll', code: 'FLL', name: 'Fort Lauderdale Airport', city: 'Fort Lauderdale', state: 'FL' },
  { id: 'loc_mco', code: 'MCO', name: 'Orlando Int\'l Airport', city: 'Orlando', state: 'FL' },
  { id: 'loc_tpa', code: 'TPA', name: 'Tampa Int\'l Airport', city: 'Tampa', state: 'FL' },
];

export const VEHICLE_CLASSES: VehicleClass[] = [
  { id: 'vc_eco', name: 'Economy', avgDailyRate: 48, avgRentalDays: 3 },
  { id: 'vc_midsuv', name: 'SUV (Midsize)', avgDailyRate: 89, avgRentalDays: 5 },
  { id: 'vc_luxsuv', name: 'Luxury SUV', avgDailyRate: 185, avgRentalDays: 4 },
  { id: 'vc_conv', name: 'Convertible', avgDailyRate: 139, avgRentalDays: 4 },
  { id: 'vc_van', name: 'Minivan', avgDailyRate: 99, avgRentalDays: 6 },
  { id: 'vc_luxsedan', name: 'Luxury Sedan', avgDailyRate: 210, avgRentalDays: 4 },
  { id: 'vc_pickup', name: 'Pickup Truck', avgDailyRate: 95, avgRentalDays: 4 },
];

/** A representative fleet. Note: MIA is deliberately thin on SUVs to drive the
 *  "unmet demand" story the dashboard surfaces. */
export const VEHICLES: Vehicle[] = [
  { id: 'veh_01', name: 'Tesla Model Y Long Range', vehicleClass: 'SUV (Midsize)', locationCode: 'FLL' },
  { id: 'veh_02', name: 'Jeep Grand Cherokee', vehicleClass: 'SUV (Midsize)', locationCode: 'MCO' },
  { id: 'veh_03', name: 'Toyota RAV4', vehicleClass: 'SUV (Midsize)', locationCode: 'TPA' },
  { id: 'veh_04', name: 'Ford Mustang GT Convertible', vehicleClass: 'Convertible', locationCode: 'MIA' },
  { id: 'veh_05', name: 'Chevrolet Camaro Convertible', vehicleClass: 'Convertible', locationCode: 'FLL' },
  { id: 'veh_06', name: 'Toyota Sienna', vehicleClass: 'Minivan', locationCode: 'MCO' },
  { id: 'veh_07', name: 'Honda Odyssey', vehicleClass: 'Minivan', locationCode: 'TPA' },
  { id: 'veh_08', name: 'Tesla Model S Plaid', vehicleClass: 'Luxury Sedan', locationCode: 'MIA' },
  { id: 'veh_09', name: 'BMW 5 Series', vehicleClass: 'Luxury Sedan', locationCode: 'FLL' },
  { id: 'veh_10', name: 'Range Rover Sport', vehicleClass: 'Luxury SUV', locationCode: 'MIA' },
  { id: 'veh_11', name: 'Cadillac Escalade', vehicleClass: 'Luxury SUV', locationCode: 'MCO' },
  { id: 'veh_12', name: 'Toyota Corolla', vehicleClass: 'Economy', locationCode: 'MIA' },
  { id: 'veh_13', name: 'Hyundai Elantra', vehicleClass: 'Economy', locationCode: 'FLL' },
  { id: 'veh_14', name: 'Nissan Versa', vehicleClass: 'Economy', locationCode: 'MCO' },
  { id: 'veh_15', name: 'Ford F-150', vehicleClass: 'Pickup Truck', locationCode: 'TPA' },
];

export function locationByCode(code: string): Location | undefined {
  return LOCATIONS.find((l) => l.code === code);
}

export function vehicleClassByName(name: string): VehicleClass | undefined {
  return VEHICLE_CLASSES.find((v) => v.name === name);
}

export const REASON_COLORS: Record<string, string> = {
  PRICE_SHOCK: '#f43f5e',
  DEPOSIT_TOO_HIGH: '#f59e0b',
  PAYMENT_FAILURE: '#ef4444',
  INSURANCE_TOO_HIGH: '#a855f7',
  DRIVER_VERIFICATION_FAILURE: '#3b82f6',
  VEHICLE_UNAVAILABLE: '#64748b',
  NO_INVENTORY: '#0ea5e9',
  SESSION_TIMEOUT: '#d97706',
  WEBSITE_EXIT: '#ec4899',
  TECHNICAL_ERROR: '#14b8a6',
};
