/**
 * Temporal demand heatmap: a day-of-week × hour grid of search intensity,
 * derived from real session timestamps. Used by the Failed Searches screen.
 */
import type { BookingSession } from '../domain/types';

export const HEATMAP_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const HEATMAP_HOURS = [8, 10, 12, 14, 16, 18, 20];

export interface Heatmap {
  days: string[];
  hours: string[];
  /** grid[hourIndex][dayIndex] = intensity 0-100 */
  grid: number[][];
}

export function computeHeatmap(sessions: BookingSession[]): Heatmap {
  const counts = HEATMAP_HOURS.map(() => HEATMAP_DAYS.map(() => 0));

  for (const s of sessions) {
    if (!s.history.includes('AVAILABILITY_SEARCH')) continue;
    const d = new Date(s.createdAt);
    const dayIdx = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
    const hour = d.getHours();
    // Snap to nearest 2-hour bucket within range.
    let hourIdx = HEATMAP_HOURS.findIndex((h) => hour <= h + 1);
    if (hourIdx === -1) hourIdx = HEATMAP_HOURS.length - 1;
    counts[hourIdx][dayIdx] += 1;
  }

  const max = Math.max(1, ...counts.flat());
  const grid = counts.map((row) => row.map((c) => Math.round((c / max) * 100)));

  return {
    days: HEATMAP_DAYS,
    hours: HEATMAP_HOURS.map((h) => `${String(h).padStart(2, '0')}:00`),
    grid,
  };
}
