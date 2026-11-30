'use client';

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  ShoppingBag,
  IndianRupee,
  Users,
  Wrench,
  ArrowUpRight,
  AlertCircle,
  TrendingUp,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface StatsOverviewProps {
  onSelectTab?: (tab: 'orders' | 'dealers' | 'service') => void;
}

export default function StatsOverview({ onSelectTab }: StatsOverviewProps) {
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [pendingDealers, setPendingDealers] = useState(0);
  const [activeTickets, setActiveTickets] = useState(0);

  useEffect(() => {
    // 1. Listen to Orders
    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snapshot) => {
        setTotalOrders(snapshot.size);
        let rev = 0;
        snapshot.forEach((doc) => {
          const data = doc.data();
          if (data.totalAmount && data.status !== 'Cancelled') {
            rev += Number(data.totalAmount);
          }
        });
        setTotalRevenue(rev);
      },
      (err) => console.warn('Stats orders notice:', err.message)
    );

    // 2. Listen to Unapproved Dealers
    const qDealers = query(
      collection(db, 'users'),
      where('role', '==', 'dealer'),
      where('isApproved', '==', false)
    );
    const unsubDealers = onSnapshot(
      qDealers,
      (snapshot) => {
        setPendingDealers(snapshot.size);
      },
      (err) => console.warn('Stats dealers notice:', err.message)
    );

    // 3. Listen to Active Service Tickets
    const unsubTickets = onSnapshot(
      collection(db, 'serviceRequests'),
      (snapshot) => {
        let openCount = 0;
        snapshot.forEach((doc) => {
          const data = doc.data();
          if (data.status !== 'Completed' && data.status !== 'Cancelled') {
            openCount++;
          }
        });
        setActiveTickets(openCount);
      },
      (err) => console.warn('Stats tickets notice:', err.message)
    );

    return () => {
      unsubOrders();
      unsubDealers();
      unsubTickets();
    };
  }, []);

  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Orders Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('orders')}
        className="group relative bg-white rounded-2xl p-5 border border-slate-200/90 shadow-card hover:border-sky-300 hover:shadow-card-hover transition-all cursor-pointer overflow-hidden"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Dispatched Orders
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                {totalOrders}
              </span>
              <span className="inline-flex items-center text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                <TrendingUp className="w-2.5 h-2.5 mr-0.5" /> +14.2%
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center group-hover:scale-105 transition-transform">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Domestic & Commercial</span>
          <span className="font-semibold text-sky-600 group-hover:underline flex items-center gap-0.5">
            View orders <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* 2. Gross Revenue Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('orders')}
        className="group relative bg-white rounded-2xl p-5 border border-slate-200/90 shadow-card hover:border-emerald-300 hover:shadow-card-hover transition-all cursor-pointer overflow-hidden"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Gross System Revenue
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                {formatINR(totalRevenue)}
              </span>
              <span className="inline-flex items-center text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                Live
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center group-hover:scale-105 transition-transform">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Retail & Wholesale Sales</span>
          <span className="font-semibold text-emerald-600 group-hover:underline flex items-center gap-0.5">
            Breakdown <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* 3. Pending Wholesale Dealers Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('dealers')}
        className={`group relative bg-white rounded-2xl p-5 border transition-all cursor-pointer overflow-hidden ${
          pendingDealers > 0
            ? 'border-amber-300 bg-gradient-to-b from-amber-50/20 to-white shadow-card hover:shadow-card-hover ring-1 ring-amber-200/60'
            : 'border-slate-200/90 shadow-card hover:border-sky-300 hover:shadow-card-hover'
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Wholesale Verifications
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                {pendingDealers}
              </span>
              {pendingDealers > 0 ? (
                <span className="inline-flex items-center text-[10px] font-extrabold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 animate-pulse">
                  <Clock className="w-2.5 h-2.5 mr-0.5" /> Action needed
                </span>
              ) : (
                <span className="inline-flex items-center text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                  <CheckCircle2 className="w-2.5 h-2.5 mr-0.5" /> Up to date
                </span>
              )}
            </div>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform ${
              pendingDealers > 0
                ? 'bg-amber-100 text-amber-700 border border-amber-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>{pendingDealers > 0 ? 'Review dealer KYC' : 'Wholesale partners verified'}</span>
          <span className="font-semibold text-amber-700 group-hover:underline flex items-center gap-0.5">
            Review <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* 4. Active Service Requests Card */}
      <div
        onClick={() => onSelectTab && onSelectTab('service')}
        className={`group relative bg-white rounded-2xl p-5 border transition-all cursor-pointer overflow-hidden ${
          activeTickets > 0
            ? 'border-sky-300 bg-gradient-to-b from-sky-50/20 to-white shadow-card hover:shadow-card-hover'
            : 'border-slate-200/90 shadow-card hover:border-sky-300 hover:shadow-card-hover'
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Open Maintenance Tickets
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                {activeTickets}
              </span>
              <span className="inline-flex items-center text-[10px] font-extrabold text-sky-800 bg-sky-100 px-1.5 py-0.5 rounded border border-sky-200">
                In Queue
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center group-hover:scale-105 transition-transform">
            <Wrench className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Filter replacements & repairs</span>
          <span className="font-semibold text-sky-600 group-hover:underline flex items-center gap-0.5">
            Dispatch <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </div>
  );
}
