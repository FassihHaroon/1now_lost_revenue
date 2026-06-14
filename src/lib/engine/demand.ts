/**
 * Demand Gap Analytics Engine
 * ---------------------------
 * Groups failed searches by (location, vehicle class) to surface unmet demand,
 * then sizes a fleet-acquisition recommendation with a transparent calculation
 * the operator can audit before spending capital.
 */
import type { DemandGap, FailedSearch } from '../domain/types';
import { ASSUMPTIONS, vehicleClassByName } from '../domain/constants';

export function computeDemandGaps(searches: FailedSearch[]): DemandGap[] {
  const groups = new Map<string, FailedSearch[]>();
  for (const s of searches) {
    const key = `${s.locationCode}__${s.vehicleClass}`;
    const arr = groups.get(key) ?? [];
    arr.push(s);
    groups.set(key, arr);
  }

  const gaps: DemandGap[] = [];
  for (const [key, group] of groups) {
    const [locationCode] = key.split('__');
    const vehicleClass = group[0].vehicleClass;
    const locationName = group[0].locationName;
    const totalSearches = group.reduce((sum, g) => sum + g.searchCount, 0);
    const demandScore = Math.round(
      group.reduce((sum, g) => sum + g.demandScore * g.searchCount, 0) / Math.max(1, totalSearches),
    );

    const vc = vehicleClassByName(vehicleClass);
    const dailyRate = vc?.avgDailyRate ?? 90;

    // Recommended units = ceil(totalSearches / searchesPerRecommendedUnit).
    const recommendedUnits = Math.max(
      1,
      Math.ceil(totalSearches / ASSUMPTIONS.searchesPerRecommendedUnit),
    );

    // Projected monthly revenue = units × dailyRate × monthlyUtilizationDays.
    const projectedMonthlyRevenue = Math.round(
      recommendedUnits * dailyRate * ASSUMPTIONS.monthlyUtilizationDays,
    );

    gaps.push({
      locationCode,
      locationName,
      vehicleClass,
      totalSearches,
      demandScore,
      recommendedUnits,
      projectedMonthlyRevenue,
      calculation: [
        { label: 'Failed searches (period)', value: `${totalSearches}` },
        {
          label: 'Searches per unit (assumption)',
          value: `${ASSUMPTIONS.searchesPerRecommendedUnit}`,
        },
        {
          label: 'Recommended units',
          value: `ceil(${totalSearches} / ${ASSUMPTIONS.searchesPerRecommendedUnit}) = ${recommendedUnits}`,
        },
        { label: 'Avg daily rate', value: `$${dailyRate}` },
        { label: 'Monthly utilization', value: `${ASSUMPTIONS.monthlyUtilizationDays} days` },
        {
          label: 'Projected monthly revenue',
          value: `${recommendedUnits} × $${dailyRate} × ${ASSUMPTIONS.monthlyUtilizationDays} = $${projectedMonthlyRevenue.toLocaleString()}`,
        },
      ],
    });
  }

  return gaps.sort((a, b) => b.projectedMonthlyRevenue - a.projectedMonthlyRevenue);
}
