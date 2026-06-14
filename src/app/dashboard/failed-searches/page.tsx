'use client';

import React from 'react';
import { Search, MapPin, TrendingDown, Calendar, Info } from 'lucide-react';
import { api, useApi } from '@/lib/api/client';
import { currency } from '@/lib/format';
import { Card, PageHeader, Loading, ErrorState, StatCard } from '@/components/ui';

function heatColor(v: number): string {
  if (v > 80) return 'bg-rose-500 text-rose-950 font-bold';
  if (v > 60) return 'bg-orange-500/80 text-orange-950 font-semibold';
  if (v > 40) return 'bg-amber-500/60 text-amber-950';
  if (v > 20) return 'bg-emerald-500/30 text-emerald-300';
  return 'bg-slate-900 border border-slate-800/40 text-slate-500';
}

export default function FailedSearchesPage() {
  const { data, loading, error, refetch } = useApi(() => api.failedSearches());

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'no data'} onRetry={refetch} />;

  const { searches, summary, heatmap } = data;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Failed Searches & Demand Gaps"
        subtitle="Vehicle queries that returned zero availability — unfulfilled demand you can capture with inventory."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          label="Failed Queries (period)"
          value={summary.totalSearchCount.toLocaleString()}
          hint="No inventory matched the requested dates"
          icon={<Search className="h-5 w-5" />}
          accent="rose"
        />
        <StatCard
          label="Latent Potential Value"
          value={currency(summary.totalPotentialRevenue)}
          hint="Gross value of missed bookings"
          icon={<TrendingDown className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          label="Top Shortage Location"
          value={summary.topLocation.name.split(' ')[0]}
          hint={`${summary.topLocation.share}% of all search failures`}
          icon={<MapPin className="h-5 w-5" />}
          accent="emerald"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 p-6">
          <h3 className="text-base font-bold text-white mb-6">Failed Search Log</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 font-semibold">Location</th>
                  <th className="pb-3 font-semibold">Vehicle Class</th>
                  <th className="pb-3 font-semibold">Dates Requested</th>
                  <th className="pb-3 font-semibold text-center">Fails</th>
                  <th className="pb-3 font-semibold text-right">Potential Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {searches.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-800/10">
                    <td className="py-4 font-semibold text-white">
                      <span className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-slate-500" />
                        {f.locationName}
                      </span>
                    </td>
                    <td className="py-4 text-slate-300">{f.vehicleClass}</td>
                    <td className="py-4 text-slate-400">
                      <span className="flex items-center gap-1 font-mono text-[11px]">
                        <Calendar className="h-3.5 w-3.5 text-slate-600" />
                        {f.startDate} → {f.endDate}
                      </span>
                    </td>
                    <td className="py-4 text-center font-bold text-rose-400">{f.searchCount}</td>
                    <td className="py-4 text-right font-mono font-bold text-emerald-400">{currency(f.potentialRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-white">Temporal Demand Heatmap</h3>
              <p className="text-xs text-slate-400 mt-1">Search intensity by day and hour (from session telemetry).</p>
            </div>
            <div className="overflow-x-auto pt-2">
              <div className="min-w-[280px]">
                <div className="grid grid-cols-8 gap-1 text-[10px] text-center text-slate-400 font-semibold mb-1">
                  <div />
                  {heatmap.days.map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                {heatmap.hours.map((h, rIdx) => (
                  <div key={h} className="grid grid-cols-8 gap-1 items-center mb-1">
                    <div className="text-[9px] text-slate-500 text-right pr-1 font-mono">{h}</div>
                    {heatmap.grid[rIdx].map((val, cIdx) => (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        className={`h-7 rounded flex items-center justify-center text-[9px] cursor-help transition-all hover:scale-105 ${heatColor(val)}`}
                        title={`Intensity: ${val}`}
                      >
                        {val}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-between items-center text-[9px] text-slate-400 pt-3 border-t border-slate-800/80">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-slate-900 border border-slate-800" /> Low</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-emerald-500/30" /> Mod</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-amber-500/60" /> High</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-rose-500" /> Critical</span>
            </div>
          </div>
          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/60 text-[11px] text-slate-400 flex items-start gap-2 mt-4">
            <Info className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <p>Midday on weekdays shows the densest demand — fly-in business rentals that go unserved when inventory is exhausted.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
