'use client';

import React from 'react';
import Link from 'next/link';
import {
  TrendingDown,
  TrendingUp,
  Zap,
  Users,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { api, useApi } from '@/lib/api/client';
import { REASON_COLORS } from '@/lib/domain/constants';
import { currency, compactCurrency, percent } from '@/lib/format';
import { Card, PageHeader, Loading, ErrorState, StatCard, Badge } from '@/components/ui';

export default function OverviewPage() {
  const { data: metrics, loading, error, refetch } = useApi(() => api.overview());
  const { data: recs } = useApi(() => api.recommendations());
  const { data: queue } = useApi(() => api.abandonedBookings('ALL', ''));

  if (loading) return <Loading />;
  if (error || !metrics) return <ErrorState message={error ?? 'no data'} onRetry={refetch} />;

  const topRec = recs?.recommendations.find((r) => r.status !== 'APPLIED') ?? recs?.recommendations[0];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Lost Revenue Dashboard"
        subtitle="Revenue leakage, automated recovery and fleet demand-gap analytics — computed live from booking telemetry."
        actions={
          <Link
            href="/dashboard/simulator"
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-sm font-semibold rounded-lg shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2"
          >
            <Zap className="h-4 w-4 fill-slate-950" />
            Launch Live Simulator
          </Link>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard
          label="Estimated Lost Revenue"
          value={currency(metrics.totalLostRevenue)}
          hint={`${percent(metrics.abandonmentRate)} abandonment rate`}
          icon={<TrendingDown className="h-5 w-5" />}
          accent="rose"
        />
        <StatCard
          label="Recovered Revenue"
          value={currency(metrics.recoveredRevenue)}
          hint={`${percent(metrics.recoveryRate)} recovery rate`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Recovery Rate"
          value={percent(metrics.recoveryRate)}
          hint="Industry average: 8.5%"
          icon={<Zap className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Pending Leads"
          value={`${metrics.pendingLeads}`}
          hint="Awaiting recovery outreach"
          icon={<Users className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      {/* Loss breakdown strip */}
      <Card className="p-6">
        <h3 className="text-sm font-bold text-white mb-4">Where the money leaks</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Abandoned bookings', value: metrics.breakdown.abandonedBookingRevenue },
            { label: 'Failed searches (expected)', value: metrics.breakdown.failedSearchRevenue },
            { label: 'Payment failures', value: metrics.breakdown.paymentFailureRevenue },
            { label: 'Pricing abandonment', value: metrics.breakdown.pricingAbandonmentRevenue },
          ].map((b) => (
            <div key={b.label} className="bg-slate-950/50 border border-slate-800/80 rounded-lg p-4">
              <p className="text-[11px] text-slate-400">{b.label}</p>
              <p className="text-xl font-bold text-white mt-1">{currency(b.value)}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-white">Revenue Leakage vs. Recoveries</h3>
              <p className="text-xs text-slate-400 mt-1">
                Daily lost revenue compared to automated recovery conversions (last 7 days).
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Lost
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Recovered
              </span>
            </div>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.dailyTrend}>
                <defs>
                  <linearGradient id="cLost" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="cRec" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} tickLine={false} tickFormatter={(v) => compactCurrency(Number(v))} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8 }}
                  labelStyle={{ color: '#fff', fontWeight: 'bold' }}
                  formatter={(v) => currency(Number(v))}
                />
                <Area type="monotone" dataKey="lost" name="Lost" stroke="#f43f5e" strokeWidth={2} fill="url(#cLost)" />
                <Area type="monotone" dataKey="recovered" name="Recovered" stroke="#10b981" strokeWidth={2} fill="url(#cRec)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 flex flex-col">
          <div className="mb-6">
            <h3 className="text-base font-bold text-white">Loss Driver Analysis</h3>
            <p className="text-xs text-slate-400 mt-1">Lost revenue grouped by inferred reason.</p>
          </div>
          <div className="h-64 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.reasonBreakdown} layout="vertical" margin={{ left: 10, right: 10 }}>
                <XAxis type="number" stroke="#475569" fontSize={10} tickLine={false} tickFormatter={(v) => compactCurrency(Number(v))} />
                <YAxis dataKey="label" type="category" stroke="#475569" fontSize={9} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8 }}
                  formatter={(v) => currency(Number(v))}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {metrics.reasonBreakdown.map((entry) => (
                    <Cell key={entry.reason} fill={REASON_COLORS[entry.reason] ?? '#64748b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Leads + AI insight */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">High-Value Recoverable Leads</h3>
              <p className="text-xs text-slate-400 mt-1">Top opportunities by estimated value.</p>
            </div>
            <Link href="/dashboard/recovery" className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
              Full Queue <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 font-semibold">Customer</th>
                  <th className="pb-3 font-semibold">Vehicle Class</th>
                  <th className="pb-3 font-semibold">Value</th>
                  <th className="pb-3 font-semibold">Reason</th>
                  <th className="pb-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {(queue?.bookings ?? []).slice(0, 5).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/10">
                    <td className="py-4">
                      <span className="font-semibold text-white block">{b.customerName}</span>
                      <span className="text-[10px] text-slate-500 font-mono">{b.phone}</span>
                    </td>
                    <td className="py-4 text-slate-300">{b.vehicleClass}</td>
                    <td className="py-4 font-mono text-emerald-400">{currency(b.estimatedRevenue, 2)}</td>
                    <td className="py-4"><Badge tone="rose">{b.inferredReason.replace(/_/g, ' ')}</Badge></td>
                    <td className="py-4">
                      <Badge tone={b.recoveryStatus === 'RECOVERED' ? 'emerald' : b.recoveryStatus === 'CONTACTED' ? 'indigo' : b.recoveryStatus === 'EXPIRED' ? 'slate' : 'amber'}>
                        {b.recoveryStatus}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4 text-emerald-400">
              <Sparkles className="h-5 w-5" />
              <h3 className="text-base font-bold text-white">AI Revenue Insight</h3>
            </div>
            {topRec ? (
              <div className="bg-slate-950/60 p-4 rounded-lg border border-slate-800/80">
                <Badge tone="emerald">Recommended action</Badge>
                <h4 className="font-semibold text-sm text-white mt-2">{topRec.title}</h4>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{topRec.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs pt-3 border-t border-slate-900">
                  <span className="text-slate-400">Projected impact</span>
                  <span className="font-mono font-bold text-emerald-400">+{currency(topRec.impactEstimate)}/mo</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No open recommendations — fleet operating at peak efficiency.</p>
            )}
          </div>
          <Link
            href="/dashboard/ai-actions"
            className="w-full mt-4 flex items-center justify-center gap-1 py-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 hover:border-emerald-500/50 rounded-lg hover:bg-emerald-500/5 transition-all"
          >
            Go to Action Center <ChevronRight className="h-4 w-4" />
          </Link>
        </Card>
      </div>
    </div>
  );
}
