'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import Sidebar, { NavTab } from '@/components/Sidebar';
import Header from '@/components/Header';
import StatsOverview from '@/components/StatsOverview';
import OrdersTable from '@/components/OrdersTable';
import DealerApprovalDesk from '@/components/DealerApprovalDesk';
import ServiceDeskManager from '@/components/ServiceDeskManager';
import CatalogOverview from '@/components/CatalogOverview';
import { Loader2 } from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('orders');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setAuthorized(false);
        setCheckingAuth(false);
        router.replace('/');
        return;
      }

      try {
        const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
        const userData = userSnap.exists() ? userSnap.data() : null;
        if (userData && userData.role === 'admin') {
          setAuthorized(true);
        } else {
          await signOut(auth);
          setAuthorized(false);
          router.replace('/');
        }
      } catch {
        setAuthorized(false);
        router.replace('/');
      } finally {
        setCheckingAuth(false);
      }
    });

    return () => unsub();
  }, [router]);

  if (checkingAuth || !authorized) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-5 shadow-card flex items-center gap-3 text-sm font-medium text-slate-700">
          <Loader2 className="w-4 h-4 text-sky-600 animate-spin" />
          <span>Verifying administrator session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
      {/* 1. Persistent Responsive Enterprise Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* 2. Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Top Header with Breadcrumbs & Sync Status */}
        <Header
          activeTab={activeTab}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
        />

        {/* Scrollable Main Operations Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* Executive KPI Metrics */}
          <section>
            <StatsOverview onSelectTab={(tab) => setActiveTab(tab)} />
          </section>

          {/* Active Workspace Console */}
          <section className="transition-all duration-150">
            {activeTab === 'orders' && <OrdersTable />}
            {activeTab === 'dealers' && <DealerApprovalDesk />}
            {activeTab === 'service' && <ServiceDeskManager />}
            {activeTab === 'catalog' && <CatalogOverview />}
          </section>
        </main>

        {/* Polished Enterprise Footer */}
        <footer className="bg-white border-t border-slate-200 py-3.5 px-6 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 font-medium">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Califnco Water Systems Command Desk &copy; {new Date().getFullYear()}</span>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span>Order Fulfillment</span>
              <span>•</span>
              <span>Wholesale Partner Network</span>
              <span>•</span>
              <span className="text-sky-600 font-bold">Service Desk</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
