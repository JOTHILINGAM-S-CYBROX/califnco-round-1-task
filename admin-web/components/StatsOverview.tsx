'use client';

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ShoppingBag, IndianRupee, Users, Wrench, ArrowUpRight, AlertCircle } from 'lucide-react';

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
    const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
      setTotalOrders(snapshot.size);
      let rev = 0;
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.totalAmount && data.status !== 'Cancelled') {
          rev += Number(data.totalAmount);
        }
      });
      setTotalRevenue(rev);
    }, (err) => console.warn('Stats orders notice:', err.message));

    // 2. Listen to Unapproved Dealers
    const qDealers = query(collection(db, 'users'), where('role', '==', 'dealer'), where('isApproved', '==', false));
    const unsubDealers = onSnapshot(qDealers, (snapshot) => {
      setPendingDealers(snapshot.size);
    }, (err) => console.warn('Stats dealers notice:', err.message));

    // 3. Listen to Active Service Tickets
    const unsubTickets = onSnapshot(collection(db, 'serviceRequests'), (snapshot) => {
      let openCount = 0;
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.status !== 'Completed' && data.status !== 'Cancelled') {
          openCount++;
        }
      });
      setActiveTickets(openCount);
    }, (err) => console.warn('Stats tickets notice:', err.message));

    return () => {
      unsubOrders();
      unsubDealers();
      unsubTickets();
    };
  }, []);

  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {/* 1. Total Orders Card */}
      <div 
        onClick={() => onSelectTab && onSelectTab('orders')}
        className="bg-white rounded-2xl p-5 border border-slate-200 shadow-card hover:shadow-card-hover transition-all cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Total Orders
          </span>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center group-hover:bg-sky-600 group-hover:text-white transition-colors">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">{totalOrders}</span>
          <span className="text-xs font-semibold text-emerald-600 flex items-center">
            Live sync <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-400">Domestic & Commercial units</p>
      </div>

      {/* 2. Gross Revenue Card */}
      <div 
        onClick={() => onSelectTab && onSelectTab('orders')}
        className="bg-white rounded-2xl p-5 border border-slate-200 shadow-card hover:shadow-card-hover transition-all cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Gross Revenue
          </span>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">{formatINR(totalRevenue)}</span>
        </div>
        <p className="mt-1 text-xs text-slate-400">Retail sales + Wholesale bulk</p>
      </div>

      {/* 3. Pending Dealer Approvals Card */}
      <div 
        onClick={() => onSelectTab && onSelectTab('dealers')}
        className={`bg-white rounded-2xl p-5 border shadow-card hover:shadow-card-hover transition-all cursor-pointer group ${
          pendingDealers > 0 ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Pending Dealers
          </span>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors ${
            pendingDealers > 0 
              ? 'bg-amber-100 text-amber-700 border-amber-300' 
              : 'bg-slate-100 text-slate-600 border-slate-200 group-hover:bg-slate-900 group-hover:text-white'
          }`}>
            <Users className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">{pendingDealers}</span>
          {pendingDealers > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              <AlertCircle className="w-3 h-3" /> Requires Action
            </span>
          ) : (
            <span className="text-xs font-semibold text-emerald-600">All Verified</span>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-400">Awaiting wholesale margin unlock</p>
      </div>

      {/* 4. Active Service Tickets Card */}
      <div 
        onClick={() => onSelectTab && onSelectTab('service')}
        className="bg-white rounded-2xl p-5 border border-slate-200 shadow-card hover:shadow-card-hover transition-all cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Open Service Tickets
          </span>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center group-hover:bg-sky-600 group-hover:text-white transition-colors">
            <Wrench className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">{activeTickets}</span>
          <span className="text-xs font-medium text-slate-500">tickets in queue</span>
        </div>
        <p className="mt-1 text-xs text-slate-400">Filter change & repair visits</p>
      </div>
    </div>
  );
}
