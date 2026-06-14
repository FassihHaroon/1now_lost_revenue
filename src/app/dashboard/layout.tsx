'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  TrendingDown,
  Search,
  UserCheck,
  Sparkles,
  Activity,
  Shield,
  RefreshCw,
  Map,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { DEMO_TENANT_ID, DEMO_TENANT_NAME } from '@/lib/domain/constants';

const NAV = [
  { name: 'Executive Overview', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Abandonment Funnel', href: '/dashboard/funnel', icon: TrendingDown },
  { name: 'Failed Searches', href: '/dashboard/failed-searches', icon: Search },
  { name: 'Demand Gaps', href: '/dashboard/demand-gaps', icon: Map },
  { name: 'Recovery Queue', href: '/dashboard/recovery', icon: UserCheck },
  { name: 'AI Action Center', href: '/dashboard/ai-actions', icon: Sparkles },
  { name: 'Telemetry Simulator', href: '/dashboard/simulator', icon: Activity },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [resetting, setResetting] = useState(false);

  const reset = async () => {
    setResetting(true);
    try {
      await api.reset();
      window.location.reload();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans">
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0">
        <div>
          <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-2">
            <div className="h-8 w-8 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-slate-950 text-lg">1N</div>
            <div>
              <span className="font-bold text-white text-base tracking-tight">1Now.ai</span>
              <span className="text-[10px] block text-emerald-400 font-mono tracking-widest uppercase -mt-1">OS for Fleet</span>
            </div>
          </div>
          <nav className="p-4 space-y-1">
            {NAV.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                    isActive ? 'bg-emerald-500/10 text-emerald-400 border-l-2 border-emerald-500' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Shield className="h-3.5 w-3.5" /> Tenant Isolated (RLS)
            </div>
            <div className="text-[10px] text-slate-500 mt-1">{DEMO_TENANT_NAME}</div>
            <div className="text-[10px] text-slate-600 font-mono">{DEMO_TENANT_ID}</div>
          </div>
          <button
            onClick={reset}
            disabled={resetting}
            className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-slate-400 hover:text-rose-400 py-2 border border-slate-800 hover:border-rose-950 rounded-lg hover:bg-rose-950/20 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${resetting ? 'animate-spin' : ''}`} /> Reset Demo Data
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <main className="p-8 flex-1">{children}</main>
      </div>
    </div>
  );
}
