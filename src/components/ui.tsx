/** Shared presentational primitives for the dashboard. */
'use client';

import React from 'react';
import { Loader2, AlertTriangle } from 'lucide-react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-slate-900/40 border border-slate-800 rounded-xl ${className}`}>{children}</div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">{title}</h1>
        {subtitle && <p className="text-slate-400 text-sm mt-1">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Loading({ label = 'Loading analytics…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
      <Loader2 className="h-7 w-7 animate-spin text-emerald-500" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-slate-400 gap-3">
      <AlertTriangle className="h-7 w-7 text-rose-500" />
      <span className="text-sm">Could not load data: {message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 text-xs font-semibold text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/10"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = 'emerald',
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  accent?: 'emerald' | 'rose' | 'amber' | 'indigo';
}) {
  const accents: Record<string, string> = {
    emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    rose: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
    amber: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
    indigo: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  };
  const hintColor: Record<string, string> = {
    emerald: 'text-emerald-400',
    rose: 'text-rose-400',
    amber: 'text-amber-400',
    indigo: 'text-indigo-400',
  };
  return (
    <div className="bg-slate-900/50 border border-slate-800 p-6 rounded-xl relative overflow-hidden">
      <div
        className={`absolute right-4 top-4 h-10 w-10 rounded-lg flex items-center justify-center border ${accents[accent]}`}
      >
        {icon}
      </div>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</p>
      <h3 className="text-3xl font-bold text-white mt-2">{value}</h3>
      {hint && <p className={`text-xs mt-2 font-medium ${hintColor[accent]}`}>{hint}</p>}
    </div>
  );
}

export function Badge({
  children,
  tone = 'slate',
}: {
  children: React.ReactNode;
  tone?: 'slate' | 'emerald' | 'rose' | 'amber' | 'indigo';
}) {
  const tones: Record<string, string> = {
    slate: 'bg-slate-800 text-slate-300',
    emerald: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
    rose: 'bg-rose-500/10 text-rose-400 border border-rose-500/10',
    amber: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
    indigo: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20',
  };
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${tones[tone]}`}>{children}</span>
  );
}
