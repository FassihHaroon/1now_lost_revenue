'use client';

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Map, TrendingUp, Package } from 'lucide-react';
import { api, useApi } from '@/lib/api/client';
import { currency, compactCurrency } from '@/lib/format';
import { Card, PageHeader, Loading, ErrorState, StatCard, Badge } from '@/components/ui';

export default function DemandGapsPage() {
  const { data, loading, error, refetch } = useApi(() => api.demandGaps());

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'no data'} onRetry={refetch} />;

  const chartData = data.gaps.slice(0, 8).map((g) => ({
    name: `${g.locationCode} · ${g.vehicleClass.replace(/\s*\(.*\)/, '')}`,
    value: g.projectedMonthlyRevenue,
  }));
  const totalUnits = data.gaps.reduce((s, g) => s + g.recommendedUnits, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Demand Gap Analytics"
        subtitle="Unmet demand by location and vehicle class, with auditable fleet-acquisition sizing."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard label="Demand Gaps Found" value={`${data.gaps.length}`} hint="Location × class combinations" icon={<Map className="h-5 w-5" />} accent="indigo" />
        <StatCard label="Recommended Units" value={`${totalUnits}`} hint="Total vehicles to acquire" icon={<Package className="h-5 w-5" />} accent="amber" />
        <StatCard label="Projected Monthly Upside" value={currency(data.totalProjectedMonthlyRevenue)} hint="If gaps are filled" icon={<TrendingUp className="h-5 w-5" />} accent="emerald" />
      </div>

      <Card className="p-6">
        <h3 className="text-base font-bold text-white mb-6">Projected Monthly Revenue by Gap</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ left: 0, right: 10, top: 5 }}>
              <XAxis dataKey="name" stroke="#475569" fontSize={10} tickLine={false} interval={0} angle={-15} textAnchor="end" height={50} />
              <YAxis stroke="#475569" fontSize={10} tickLine={false} tickFormatter={(v) => compactCurrency(Number(v))} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8 }} formatter={(v) => currency(Number(v))} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={i === 0 ? '#10b981' : '#334155'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {data.gaps.map((g) => (
          <Card key={`${g.locationCode}-${g.vehicleClass}`} className="p-6">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h4 className="text-base font-bold text-white">{g.vehicleClass}</h4>
                <p className="text-xs text-slate-400">{g.locationName}</p>
              </div>
              <Badge tone={g.demandScore > 70 ? 'rose' : g.demandScore > 40 ? 'amber' : 'slate'}>Demand {g.demandScore}/100</Badge>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-slate-950/50 rounded-lg p-3">
                <p className="text-[10px] text-slate-500">Failed searches</p>
                <p className="text-lg font-bold text-white">{g.totalSearches}</p>
              </div>
              <div className="bg-slate-950/50 rounded-lg p-3">
                <p className="text-[10px] text-slate-500">Add units</p>
                <p className="text-lg font-bold text-emerald-400">{g.recommendedUnits}</p>
              </div>
              <div className="bg-slate-950/50 rounded-lg p-3">
                <p className="text-[10px] text-slate-500">Monthly upside</p>
                <p className="text-lg font-bold text-white">{compactCurrency(g.projectedMonthlyRevenue)}</p>
              </div>
            </div>
            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-900">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">Sizing calculation</p>
              <div className="space-y-1">
                {g.calculation.map((c, i) => (
                  <div key={i} className="flex justify-between text-[11px]">
                    <span className="text-slate-400">{c.label}</span>
                    <span className="font-mono text-slate-200">{c.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
