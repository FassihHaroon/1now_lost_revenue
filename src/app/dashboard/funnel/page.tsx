'use client';

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { AlertTriangle } from 'lucide-react';
import { api, useApi } from '@/lib/api/client';
import { REASON_COLORS } from '@/lib/domain/constants';
import { REASON_LABELS } from '@/lib/domain/types';
import { currency, percent, compactCurrency } from '@/lib/format';
import { Card, PageHeader, Loading, ErrorState } from '@/components/ui';

const STAGE_COLORS = ['#10b981', '#059669', '#047857', '#065f46', '#f59e0b', '#d97706', '#f43f5e', '#e11d48', '#9f1239'];

export default function FunnelPage() {
  const { data, loading, error, refetch } = useApi(() => api.funnel());

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'no data'} onRetry={refetch} />;

  const chartData = data.stages.map((s, i) => ({
    name: s.label,
    value: s.conversionFromTop,
    count: s.count,
    color: STAGE_COLORS[i] ?? '#64748b',
  }));

  // Biggest drop-off transition (ignoring the first stage).
  const biggest = data.stages.slice(1).reduce((m, s) => (s.dropoffFromPrev > m.dropoffFromPrev ? s : m), data.stages[1]);

  const reasonRows = Object.entries(data.reasonCounts)
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Abandonment Funnel"
        subtitle="Isolate conversion blockages and see exactly where — and why — customers exit checkout."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 p-6">
          <h3 className="text-base font-bold text-white mb-6">Booking Flow Conversion Pipeline</h3>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} stroke="#475569" fontSize={11} tickFormatter={(v) => `${v}%`} />
                <YAxis dataKey="name" type="category" stroke="#475569" fontSize={10} width={140} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8 }}
                  formatter={(value, _n, item) => {
                    const count = (item?.payload as { count?: number })?.count ?? 0;
                    return [`${value}% (${count} sessions)`, 'Conversion'];
                  }}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={24}>
                  {chartData.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 space-y-6">
          <div>
            <h3 className="text-base font-bold text-white">Leakage Diagnostics</h3>
            <p className="text-xs text-slate-400 mt-1">Inferred reasons across {data.totalLeads} recoverable leads.</p>
          </div>
          <div className="space-y-4">
            {reasonRows.map((r) => {
              const pct = data.totalLeads > 0 ? Math.round((r.count / data.totalLeads) * 100) : 0;
              const label = REASON_LABELS[r.reason as keyof typeof REASON_LABELS] ?? r.reason;
              return (
                <div key={r.reason}>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded" style={{ backgroundColor: REASON_COLORS[r.reason] ?? '#64748b' }} />
                      {label}
                    </span>
                    <span>{r.count} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-950 h-2.5 rounded-full mt-2 overflow-hidden border border-slate-800">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: REASON_COLORS[r.reason] ?? '#64748b' }} />
                  </div>
                </div>
              );
            })}
          </div>

          {biggest && (
            <div className="bg-slate-950/60 p-4 rounded-lg border border-slate-800/80 text-xs space-y-2">
              <div className="flex items-center gap-2 text-rose-400 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                Highest Drop-off Zone
              </div>
              <p className="text-slate-400 leading-relaxed">
                The biggest single drop is entering <strong className="text-white">{biggest.label}</strong> — a{' '}
                <strong className="text-rose-400">{percent(biggest.dropoffFromPrev)}</strong> loss versus the previous step,
                worth <strong className="text-white">{currency(biggest.lostRevenueAtStage)}</strong> in abandoned intent.
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Stage table */}
      <Card className="p-6">
        <h3 className="text-base font-bold text-white mb-4">Stage-by-Stage Breakdown</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="pb-3 font-semibold">Stage</th>
                <th className="pb-3 font-semibold text-right">Sessions</th>
                <th className="pb-3 font-semibold text-right">Conversion from top</th>
                <th className="pb-3 font-semibold text-right">Drop-off vs prev</th>
                <th className="pb-3 font-semibold text-right">Lost revenue here</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {data.stages.map((s) => (
                <tr key={s.stage} className="hover:bg-slate-800/10">
                  <td className="py-3 font-medium text-white">{s.label}</td>
                  <td className="py-3 text-right font-mono text-slate-300">{s.count.toLocaleString()}</td>
                  <td className="py-3 text-right font-mono text-slate-300">{percent(s.conversionFromTop)}</td>
                  <td className={`py-3 text-right font-mono ${s.dropoffFromPrev > 20 ? 'text-rose-400' : 'text-amber-400'}`}>
                    {s.dropoffFromPrev > 0 ? `-${percent(s.dropoffFromPrev)}` : '—'}
                  </td>
                  <td className="py-3 text-right font-mono text-emerald-400">
                    {s.lostRevenueAtStage > 0 ? compactCurrency(s.lostRevenueAtStage) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
