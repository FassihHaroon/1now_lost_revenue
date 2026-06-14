'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Play, ArrowRight, Clock, Database, Terminal } from 'lucide-react';
import { api } from '@/lib/api/client';
import { STAGE_LABELS } from '@/lib/domain/types';
import type { FunnelStage } from '@/lib/domain/types';
import { Card, PageHeader } from '@/components/ui';

interface LogEntry {
  timestamp: string;
  message: string;
  type: string;
}

// Steps the simulator can fire (Payment Completed is implied by Booking Confirmed).
const STEPS: FunnelStage[] = [
  'VEHICLE_PAGE_VIEWED',
  'AVAILABILITY_SEARCH',
  'VEHICLE_SELECTED',
  'DATES_SELECTED',
  'DRIVER_INFO_STARTED',
  'DRIVER_INFO_COMPLETED',
  'PAYMENT_INITIATED',
  'BOOKING_CONFIRMED',
];

export default function SimulatorPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [stageIdx, setStageIdx] = useState(-1);
  const [done, setDone] = useState(false);
  const [log, setLog] = useState<LogEntry[]>([]);

  const [location, setLocation] = useState('MIA');
  const [vehicleClass, setVehicleClass] = useState('SUV (Midsize)');

  // Friction modifiers.
  const [zeroInventory, setZeroInventory] = useState(false);
  const [cardDecline, setCardDecline] = useState(false);
  const [highDeposit, setHighDeposit] = useState(false);
  const [highInsurance, setHighInsurance] = useState(false);
  const [verifyFail, setVerifyFail] = useState(false);

  const refreshLog = useCallback(async () => {
    try {
      const res = await api.eventLog();
      setLog(res.log);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    // Intentional fetch-on-mount of the server log.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshLog();
  }, [refreshLog]);

  const post = async (type: string, properties: Record<string, unknown>) => {
    if (!sessionId) return;
    await api.ingest({ sessionId, type, properties });
    await refreshLog();
  };

  const start = () => {
    const id = `sim_${Math.random().toString(36).slice(2, 9)}`;
    setSessionId(id);
    setStageIdx(0);
    setDone(false);
    api
      .ingest({
        sessionId: id,
        type: 'VEHICLE_PAGE_VIEWED',
        properties: { location, vehicleClass, channel: 'direct_website' },
      })
      .then(refreshLog);
  };

  const executeStep = async (idx: number) => {
    const stage = STEPS[idx];
    const base: Record<string, unknown> = { location, vehicleClass };

    if (stage === 'AVAILABILITY_SEARCH') {
      await post('AVAILABILITY_SEARCH', { ...base, zeroResults: zeroInventory, totalPrice: 450 });
    } else if (stage === 'VEHICLE_SELECTED') {
      await post('VEHICLE_SELECTED', { ...base, totalPrice: 480 });
    } else if (stage === 'DATES_SELECTED') {
      await post('DATES_SELECTED', base);
    } else if (stage === 'DRIVER_INFO_STARTED') {
      await post('DRIVER_INFO_STARTED', { verificationFailed: verifyFail });
    } else if (stage === 'DRIVER_INFO_COMPLETED') {
      await post('DRIVER_INFO_COMPLETED', { insuranceSelected: highInsurance, insuranceCost: highInsurance ? 90 : 25 });
    } else if (stage === 'PAYMENT_INITIATED') {
      await post('PAYMENT_INITIATED', { depositRequired: highDeposit ? 1000 : 300, paymentDeclined: cardDecline });
    } else if (stage === 'BOOKING_CONFIRMED') {
      await post('BOOKING_CONFIRMED', { totalPrice: 480 });
      setDone(true);
    } else {
      await post(stage, base);
    }
    setStageIdx(idx + 1);
  };

  const abandon = async () => {
    await post('SESSION_TIMEOUT', {
      depositRequired: highDeposit ? 1000 : 300,
      insuranceSelected: highInsurance,
      insuranceCost: highInsurance ? 90 : 25,
      verificationFailed: verifyFail,
      paymentDeclined: cardDecline,
      zeroResults: zeroInventory,
    });
    setSessionId(null);
    setStageIdx(-1);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Telemetry Event Simulator"
        subtitle="Fire real events into the /api/events ingestion endpoint and watch the dashboard update live."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 space-y-6">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Database className="h-5 w-5 text-emerald-400" /> Checkout Simulation Flow
            </h3>

            {!sessionId ? (
              <div className="p-8 text-center bg-slate-950/60 rounded-xl border border-dashed border-slate-800 space-y-4">
                <p className="text-sm text-slate-400">No active session. Start one to walk the booking funnel and emit telemetry.</p>
                <button
                  onClick={start}
                  className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-lg shadow-lg shadow-emerald-500/15 cursor-pointer flex items-center gap-2 mx-auto transition-all"
                >
                  <Play className="h-4 w-4 fill-slate-950" /> Start New Session
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-slate-950/60 p-4 rounded-lg border border-slate-900 space-y-4">
                  <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider block">1. Session parameters</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block text-slate-500 mb-1">Pick-up location</label>
                      <select value={location} onChange={(e) => setLocation(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-white focus:outline-none">
                        <option value="MIA">Miami Int&apos;l (MIA)</option>
                        <option value="FLL">Fort Lauderdale (FLL)</option>
                        <option value="MCO">Orlando (MCO)</option>
                        <option value="TPA">Tampa (TPA)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-1">Vehicle class</label>
                      <select value={vehicleClass} onChange={(e) => setVehicleClass(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-white focus:outline-none">
                        <option>SUV (Midsize)</option>
                        <option>Convertible</option>
                        <option>Minivan</option>
                        <option>Luxury SUV</option>
                        <option>Luxury Sedan</option>
                        <option>Economy</option>
                      </select>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-900 space-y-2.5">
                    <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider block">2. Friction modifiers</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {[
                        ['Zero inventory (failed search)', zeroInventory, setZeroInventory],
                        ['Credit card decline', cardDecline, setCardDecline],
                        ['High deposit ($1,000)', highDeposit, setHighDeposit],
                        ['High insurance ($90)', highInsurance, setHighInsurance],
                        ['Reject driver verification', verifyFail, setVerifyFail],
                      ].map(([label, val, setter]) => (
                        <label key={label as string} className="flex items-center gap-2 text-slate-400 cursor-pointer hover:text-slate-200">
                          <input type="checkbox" checked={val as boolean} onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)} className="rounded accent-emerald-500" />
                          {label as string}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider block">3. Step through checkout</span>
                  <div className="space-y-2">
                    {STEPS.map((stage, idx) => {
                      const completed = idx < stageIdx;
                      const current = idx === stageIdx && !done;
                      return (
                        <div
                          key={stage}
                          className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                            completed ? 'bg-slate-900/40 border-slate-800/80 text-slate-400' : current ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-400 font-semibold' : 'bg-slate-950/20 border-slate-900/40 text-slate-600'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 text-xs">
                            <span className={`h-5 w-5 rounded-full flex items-center justify-center font-mono text-[10px] font-bold ${completed ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : current ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-700 border border-slate-900'}`}>
                              {idx + 1}
                            </span>
                            {STAGE_LABELS[stage]}
                          </div>
                          {current && (
                            <button onClick={() => executeStep(idx)} className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-[10px] font-bold rounded cursor-pointer transition-all flex items-center gap-1">
                              Execute <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {!done && (
                  <div className="pt-4 border-t border-slate-800 flex justify-between gap-4 items-center">
                    <button onClick={abandon} className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1.5 shadow-md shadow-rose-950/20">
                      <Clock className="h-4 w-4" /> Simulate Timeout (Abandon)
                    </button>
                    <p className="text-[11px] text-slate-500 max-w-[340px] text-right">
                      Abandoning runs the inference engine and pushes a lead into the recovery queue.
                    </p>
                  </div>
                )}
                {done && (
                  <div className="pt-4 border-t border-slate-800 text-center text-sm text-emerald-400 font-semibold">
                    ✓ Booking confirmed — session converted. <button onClick={() => setSessionId(null)} className="underline ml-1">Start another</button>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        <Card className="p-6 flex flex-col h-[560px]">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Terminal className="h-5 w-5 text-emerald-400" /> Server Event Log
            </h3>
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div className="flex-1 bg-slate-950 p-4 rounded-lg font-mono text-[10px] overflow-y-auto space-y-2 border border-slate-900">
            {log.map((l, idx) => {
              const color = l.type === 'success' ? 'text-emerald-400' : l.type === 'warn' ? 'text-amber-400' : l.type === 'error' ? 'text-rose-400' : 'text-slate-400';
              return (
                <div key={idx} className="flex gap-2 leading-relaxed border-b border-slate-900/50 pb-1.5">
                  <span className="text-slate-600 shrink-0">[{l.timestamp}]</span>
                  <span className={color}>{l.message}</span>
                </div>
              );
            })}
            {log.length === 0 && <span className="text-slate-600">Waiting for events…</span>}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800 flex justify-between gap-4">
            <span className="text-[10px] text-slate-500 font-semibold self-center">POST /api/events</span>
            <Link href="/dashboard" className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5">
              View Dashboard <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
