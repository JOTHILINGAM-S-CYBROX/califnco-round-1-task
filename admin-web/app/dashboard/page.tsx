'use client';

import React, { useState } from 'react';
import Navbar from '@/components/Navbar';
import StatsOverview from '@/components/StatsOverview';
import OrdersTable from '@/components/OrdersTable';
import DealerApprovalDesk from '@/components/DealerApprovalDesk';
import ServiceDeskManager from '@/components/ServiceDeskManager';
import { ShoppingBag, Users, Wrench } from 'lucide-react';

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<'orders' | 'dealers' | 'service'>('orders');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Real-time High-level Stats Overview */}
        <section>
          <StatsOverview onSelectTab={(tab) => setActiveTab(tab)} />
        </section>

        {/* Tab Navigation Controls */}
        <section className="flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Live Orders Desk</span>
          </button>

          <button
            onClick={() => setActiveTab('dealers')}
            className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'dealers'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Dealer Verification Desk</span>
          </button>

          <button
            onClick={() => setActiveTab('service')}
            className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'service'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>Service Desk Operations</span>
          </button>
        </section>

        {/* Dynamic Workspace Container */}
        <section>
          {activeTab === 'orders' && <OrdersTable />}
          {activeTab === 'dealers' && <DealerApprovalDesk />}
          {activeTab === 'service' && <ServiceDeskManager />}
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500 font-medium">
          Califnco Water Purifier Admin Management System &copy; {new Date().getFullYear()}. Real-time Firestore Sync Active.
        </div>
      </footer>
    </div>
  );
}
