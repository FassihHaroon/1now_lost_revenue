'use client';

import React, { useState } from 'react';
import { Sparkles, Check, ArrowRight } from 'lucide-react';
import { api, useApi } from '@/lib/api/client';
import { currency } from '@/lib/format';
import { Card, PageHeader, Loading, ErrorState, Badge } from '@/components/ui';

export default function AiActionsPage() {
  const { data, loading, error, refetch } = useApi(() => api.recommendations());
  const [busy, setBusy] = useState<string | null>(null);

  const apply = async (id: string) => {
    setBusy(id);
    try {
      await api.applyRecommendation(id);
      await refetch();
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'no data'} onRetry={refetch} />;

  const tone = (t: string) =>
    t === 'FLEET_ACQUISITION' ? 'indigo' : t === 'SECURITY_DEPOSIT_ADJUSTMENT' ? 'amber' : 'emerald';

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI Action Center"
        subtitle="Rule-grounded recommendations generated from your live leakage data — each with auditable math."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <h3 className="text-base font-bold text-white">Recommendations</h3>
          <div className="space-y-4">
            {data.recommendations.length === 0 && (
              <Card className="p-6 text-sm text-slate-500">No recommendations right now — leakage is under control.</Card>
            )}
            {data.recommendations.map((rec) => (
              <Card key={rec.id} className={`p-6 ${rec.status === 'APPLIED' ? 'border-emerald-500/30' : ''}`}>
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <Badge tone={tone(rec.type)}>{rec.type.replace(/_/g, ' ')}</Badge>
                  <span className="text-xs text-slate-400">Target KPI: <strong className="text-white">{rec.metricAffected}</strong></span>
                </div>
                <h4 className="text-lg font-bold text-white">{rec.title}</h4>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">{rec.description}</p>

                <div className="bg-slate-950/60 p-4 rounded-lg border border-slate-900 mt-4">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">Calculation</p>
                  <div className="space-y-1.5">
                    {rec.calculation.map((c, i) => (
                      <div key={i} className="flex justify-between text-xs">
                        <span className="text-slate-400">{c.label}</span>
                        <span className="font-mono text-slate-200">{c.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-900 flex-wrap gap-4">
                  <span className="text-xs text-slate-400">
                    Projected impact: <strong className="text-emerald-400 font-mono">+{currency(rec.impactEstimate)}/mo</strong>
                  </span>
                  {rec.status === 'APPLIED' ? (
                    <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold">
                      <Check className="h-4 w-4" /> Applied
                    </span>
                  ) : (
                    <button
                      disabled={busy === rec.id}
                      onClick={() => apply(rec.id)}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-bold rounded-lg transition-all shadow-md shadow-emerald-500/15 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      Apply Optimization <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4 text-emerald-400">
              <Sparkles className="h-5 w-5" />
              <h3 className="text-base font-bold text-white">How insights are generated</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Recommendations are produced by the 1Now Revenue Engine from your live analytics:
            </p>
            <ul className="text-xs text-slate-300 mt-4 space-y-2 list-disc list-inside">
              <li>Failed-search demand by location & class</li>
              <li>Abandonment reason mix & confidence</li>
              <li>Fleet utilization assumptions</li>
              <li>Transparent ROI sizing (see each card)</li>
            </ul>
            <p className="mt-4 pt-4 border-t border-slate-800/80 text-[10px] text-slate-500">
              The production design swaps this deterministic engine for a Claude-backed generator with the same output contract — see AI_RECOMMENDATION_ENGINE.md.
            </p>
          </Card>

          <Card className="p-6 space-y-3">
            <h3 className="text-base font-bold text-white">Impact Summary</h3>
            <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
              <span className="text-slate-400">Open opportunities</span>
              <span className="font-semibold text-white">{data.recommendations.filter((r) => r.status !== 'APPLIED').length}</span>
            </div>
            <div className="flex items-center justify-between text-xs pb-2">
              <span className="text-slate-400">Total projected capture</span>
              <span className="font-semibold text-emerald-400 font-mono">+{currency(data.totalProjectedMonthly)}/mo</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
