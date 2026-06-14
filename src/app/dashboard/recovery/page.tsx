'use client';

import React, { useState } from 'react';
import { Mail, Phone, CheckCircle, TrendingUp, AlertCircle, Search } from 'lucide-react';
import { api, useApi } from '@/lib/api/client';
import { currency } from '@/lib/format';
import { Card, PageHeader, Loading, ErrorState, Badge } from '@/components/ui';
import type { RecoveryStatus } from '@/lib/domain/types';

const STATUSES: (RecoveryStatus | 'ALL')[] = ['ALL', 'PENDING', 'CONTACTED', 'RECOVERED', 'EXPIRED'];

export default function RecoveryQueuePage() {
  const [status, setStatus] = useState<string>('ALL');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi(() => api.abandonedBookings(status, q), [status, q]);

  const act = async (fn: () => Promise<unknown>, id: string) => {
    setBusy(id);
    try {
      await fn();
      await refetch();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Customer Recovery Queue"
        subtitle="Review abandoned bookings, log outreach, and convert recoverable revenue."
      />

      <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                status === s ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search by customer, car, or location…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/60 transition-all"
          />
        </div>
      </Card>

      {loading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? 'no data'} onRetry={refetch} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/20 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="p-4 font-semibold">Customer</th>
                  <th className="p-4 font-semibold">Abandonment</th>
                  <th className="p-4 font-semibold">Reason & Confidence</th>
                  <th className="p-4 font-semibold">Campaign</th>
                  <th className="p-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {data.bookings.length > 0 ? (
                  data.bookings.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-800/10 transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-white text-sm">{lead.customerName}</div>
                        <div className="flex flex-col gap-0.5 text-[10px] text-slate-500 mt-1 font-mono">
                          <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {lead.email}</span>
                          <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {lead.phone}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-medium text-slate-200">{lead.vehicleName}</div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          {lead.locationName} • <span className="font-mono text-emerald-400 font-bold">{currency(lead.estimatedRevenue, 2)}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">{lead.startDate} → {lead.endDate}</div>
                      </td>
                      <td className="p-4">
                        <Badge tone="rose">{lead.inferredReason.replace(/_/g, ' ')}</Badge>
                        <span className="block text-[10px] text-slate-500 mt-1">Confidence: <strong className="text-slate-300">{lead.confidenceScore}%</strong></span>
                      </td>
                      <td className="p-4">
                        <Badge tone={lead.recoveryStatus === 'RECOVERED' ? 'emerald' : lead.recoveryStatus === 'CONTACTED' ? 'indigo' : lead.recoveryStatus === 'EXPIRED' ? 'slate' : 'amber'}>
                          {lead.recoveryStatus}
                        </Badge>
                        <div className="text-[10px] text-slate-500 mt-1.5 space-y-0.5">
                          {lead.campaignStepsSent.length > 0 ? (
                            lead.campaignStepsSent.map((step, idx) => (
                              <div key={idx} className="flex items-center gap-1 text-emerald-400/80">
                                <CheckCircle className="h-3 w-3 text-emerald-500" />
                                {step.label}
                              </div>
                            ))
                          ) : (
                            <span className="text-slate-600 italic">No outreach yet</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          {lead.recoveryStatus !== 'RECOVERED' && lead.recoveryStatus !== 'EXPIRED' ? (
                            <>
                              <button
                                disabled={busy === lead.id}
                                onClick={() => act(() => api.outreach(lead.id, 'EMAIL'), lead.id)}
                                className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                              >
                                <Mail className="h-3.5 w-3.5" /> Email
                              </button>
                              <button
                                disabled={busy === lead.id}
                                onClick={() => act(() => api.recover(lead.id), lead.id)}
                                className="px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all shadow-md shadow-emerald-500/10 disabled:opacity-50"
                              >
                                <TrendingUp className="h-3.5 w-3.5" /> Mark Recovered
                              </button>
                            </>
                          ) : lead.recoveryStatus === 'RECOVERED' ? (
                            <span className="flex items-center gap-1 text-emerald-400 text-xs font-semibold">
                              <CheckCircle className="h-4 w-4" /> Revenue Secured
                            </span>
                          ) : (
                            <span className="text-slate-600 text-xs italic">Lead Expired</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500">
                      <AlertCircle className="h-8 w-8 mx-auto mb-2 text-slate-600" />
                      No recovery opportunities match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
