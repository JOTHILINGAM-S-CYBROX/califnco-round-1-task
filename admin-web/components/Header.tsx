'use client';

import React from 'react';
import { NavTab } from './Sidebar';
import {
  Menu,
  Search,
  Radio,
  Bell,
  Command,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

interface HeaderProps {
  activeTab: NavTab;
  onOpenMobileSidebar: () => void;
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
}

const TAB_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  orders: {
    title: 'Live Incoming Orders Desk',
    subtitle: 'Real-time fulfillment stream and automated dispatch',
  },
  dealers: {
    title: 'Wholesale Dealer Network',
    subtitle: 'B2B partner verification and wholesale pricing unlock',
  },
  service: {
    title: 'Service & Maintenance Desk',
    subtitle: 'Field technician routing and customer maintenance queue',
  },
  catalog: {
    title: '55-Item Water Purifier Catalog',
    subtitle: 'Domestic RO, Commercial Dispensers, Pumps, and OEM Filters',
  },
};

export default function Header({
  activeTab,
  onOpenMobileSidebar,
  searchQuery = '',
  onSearchChange,
}: HeaderProps) {
  const current = TAB_TITLES[activeTab] || TAB_TITLES.orders;

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 select-none">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileSidebar}
          className="md:hidden p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <nav className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <span>Califnco Ops</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <span className="font-bold text-slate-800 truncate">
              {current.title}
            </span>
          </nav>
          <p className="hidden sm:block text-[11px] text-slate-400 font-normal truncate">
            {current.subtitle}
          </p>
        </div>
      </div>

      {/* Right: Quick Search, Live Sync Pill & System Controls */}
      <div className="flex items-center gap-3">
        {/* Search input with shortcut hint */}
        {onSearchChange && (
          <div className="relative hidden lg:block w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search orders, dealers, models..."
              className="w-full pl-8 pr-12 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 transition-all"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono text-slate-400 bg-white border border-slate-200 shadow-2xs">
              <Command className="w-2.5 h-2.5" />
              <span>K</span>
            </div>
          </div>
        )}

        {/* Live Firestore Sync Heartbeat */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold shadow-2xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="hidden sm:inline font-bold text-[11px]">
            Live Firestore Sync
          </span>
          <span className="sm:hidden text-[10px] font-bold">Live</span>
        </div>

        {/* Notification Bell */}
        <button
          title="System Notifications"
          className="relative p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-sky-500 ring-2 ring-white"></span>
        </button>

        {/* Admin Badge */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
          <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
          <span>Ops Admin</span>
        </div>
      </div>
    </header>
  );
}
