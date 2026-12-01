'use client';

import React from 'react';
import {
  ShoppingBag,
  IndianRupee,
  Users,
  Wrench,
  ArrowUpRight,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface StatsOverviewProps {
  totalOrders: number;
  totalRevenue: number;
  pendingDealers: number;
  activeTickets: number;
  onSelectTab?: (tab: 'orders' | 'dealers' | 'service') => void;
}

export default function StatsOverview({
  totalOrders,
  totalRevenue,
  pendingDealers,
  activeTickets,
  onSelectTab,
}: StatsOverviewProps) {
  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* 1. Total Orders Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('orders')}
        className="group relative bg-white rounded-2xl p-4 border border-[#E2E8F0] shadow-card hover:border-sky-300 hover:shadow-card-hover transition-all cursor-pointer overflow-hidden"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Dispatched Orders
            </span>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {totalOrders}
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0284C7] border border-sky-100 flex items-center justify-center group-hover:bg-sky-100/70 transition-colors shrink-0">
            <ShoppingBag className="w-4 h-4" />
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span className="truncate">Domestic &amp; Commercial</span>
          <span className="font-semibold text-[#0284C7] group-hover:underline flex items-center gap-0.5 shrink-0">
            View orders <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* 2. Gross Revenue Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('orders')}
        className="group relative bg-white rounded-2xl p-4 border border-[#E2E8F0] shadow-card hover:border-emerald-300 hover:shadow-card-hover transition-all cursor-pointer overflow-hidden"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Gross System Revenue
            </span>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {formatINR(totalRevenue)}
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center group-hover:bg-emerald-100/70 transition-colors shrink-0">
            <IndianRupee className="w-4 h-4" />
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span className="truncate">Retail &amp; Wholesale Sales</span>
          <span className="font-semibold text-emerald-600 group-hover:underline flex items-center gap-0.5 shrink-0">
            Breakdown <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* 3. Pending Wholesale Dealers Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('dealers')}
        className={`group relative bg-white rounded-2xl p-4 border shadow-card hover:shadow-card-hover transition-all cursor-pointer overflow-hidden ${
          pendingDealers > 0
            ? 'border-amber-200 hover:border-amber-300'
            : 'border-[#E2E8F0] hover:border-sky-300'
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Wholesale Verifications
            </span>
            <div className="flex flex-wrap items-baseline gap-2 mt-1.5">
              <span className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {pendingDealers}
              </span>
              {pendingDealers > 0 ? (
                <span className="inline-flex items-center text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  <Clock className="w-2.5 h-2.5 mr-1" /> Action needed
                </span>
              ) : (
                <span className="inline-flex items-center text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-2.5 h-2.5 mr-1" /> Up to date
                </span>
              )}
            </div>
          </div>
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
              pendingDealers > 0
                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                : 'bg-slate-50 text-slate-600 border border-[#E2E8F0]'
            }`}
          >
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span className="truncate">{pendingDealers > 0 ? 'Review dealer applications' : 'Wholesale partners verified'}</span>
          <span className="font-semibold text-amber-700 group-hover:underline flex items-center gap-0.5 shrink-0">
            Review <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* 4. Active Service Requests Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('service')}
        className="group relative bg-white rounded-2xl p-4 border border-[#E2E8F0] shadow-card hover:border-sky-300 hover:shadow-card-hover transition-all cursor-pointer overflow-hidden"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Open Maintenance Tickets
            </span>
            <div className="flex flex-wrap items-baseline gap-2 mt-1.5">
              <span className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {activeTickets}
              </span>
              <span className="inline-flex items-center text-[10px] font-semibold text-[#0284C7] bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                In Queue
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0284C7] border border-sky-100 flex items-center justify-center group-hover:bg-sky-100/70 transition-colors shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span className="truncate">Filter replacements &amp; repairs</span>
          <span className="font-semibold text-[#0284C7] group-hover:underline flex items-center gap-0.5 shrink-0">
            Dispatch <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </div>
  );
}
