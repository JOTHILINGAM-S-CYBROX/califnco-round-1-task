'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import {
  Droplets,
  ShoppingBag,
  Users,
  Wrench,
  PackageSearch,
  Layers,
  LogOut,
  X,
} from 'lucide-react';

export type NavTab = 'orders' | 'dealers' | 'service' | 'catalog' | 'spares';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  pendingOrdersCount?: number;
  pendingDealersCount?: number;
  openServiceTicketsCount?: number;
  catalogCount?: number;
  lowStockSparesCount?: number;
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  pendingOrdersCount = 0,
  pendingDealersCount = 0,
  openServiceTicketsCount = 0,
  catalogCount = 55,
  lowStockSparesCount = 0,
}: SidebarProps) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore sign-out errors on redirect
    }
    router.push('/');
  };

  const navItemClass = (tab: NavTab) => {
    const isActive = activeTab === tab;
    return `w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
      isActive
        ? 'bg-sky-50 text-[#0284C7] font-semibold border border-sky-200/80 shadow-card'
        : 'text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-50 border border-transparent'
    }`;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0] w-64 select-none">
      {/* Brand Header */}
      <div className="px-4 py-4 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0284C7] text-white flex items-center justify-center shadow-card shrink-0">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-slate-900">
                  Califnco
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-sky-50 text-[#0284C7] border border-sky-200/80">
                  Ops
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Water Purifier Systems
              </p>
            </div>
          </div>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="md:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Navigation Menu */}
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {/* Core Operations */}
        <div>
          <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Operations Console
          </span>
          <nav className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => {
                onSelectTab('orders');
                onCloseMobile();
              }}
              className={navItemClass('orders')}
            >
              <div className="flex items-center gap-2.5">
                <ShoppingBag
                  className={`w-4 h-4 ${
                    activeTab === 'orders' ? 'text-[#0284C7]' : 'text-slate-400'
                  }`}
                />
                <span>Live Orders</span>
              </div>
              {pendingOrdersCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
                  {pendingOrdersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectTab('dealers');
                onCloseMobile();
              }}
              className={navItemClass('dealers')}
            >
              <div className="flex items-center gap-2.5">
                <Users
                  className={`w-4 h-4 ${
                    activeTab === 'dealers' ? 'text-[#0284C7]' : 'text-slate-400'
                  }`}
                />
                <span>Wholesale Dealers</span>
              </div>
              {pendingDealersCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-500 text-white tabular-nums">
                  {pendingDealersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectTab('service');
                onCloseMobile();
              }}
              className={navItemClass('service')}
            >
              <div className="flex items-center gap-2.5">
                <Wrench
                  className={`w-4 h-4 ${
                    activeTab === 'service' ? 'text-[#0284C7]' : 'text-slate-400'
                  }`}
                />
                <span>Service Desk</span>
              </div>
              {openServiceTicketsCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-sky-50 text-[#0284C7] border border-sky-200 tabular-nums">
                  {openServiceTicketsCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Catalog & Inventory */}
        <div>
          <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Catalog &amp; Inventory
          </span>
          <nav className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => {
                onSelectTab('catalog');
                onCloseMobile();
              }}
              className={navItemClass('catalog')}
            >
              <div className="flex items-center gap-2.5">
                <PackageSearch
                  className={`w-4 h-4 ${
                    activeTab === 'catalog' ? 'text-[#0284C7]' : 'text-slate-400'
                  }`}
                />
                <span>Purifiers &amp; Parts</span>
              </div>
              <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full tabular-nums">
                {catalogCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectTab('spares');
                onCloseMobile();
              }}
              className={navItemClass('spares')}
            >
              <div className="flex items-center gap-2.5">
                <Layers
                  className={`w-4 h-4 ${
                    activeTab === 'spares' ? 'text-[#0284C7]' : 'text-slate-400'
                  }`}
                />
                <span>Warehouse Spares</span>
              </div>
              {lowStockSparesCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
                  {lowStockSparesCount} low
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>

      {/* Admin User Footer Card */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/70">
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-card">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-[#0284C7] text-white font-bold flex items-center justify-center text-xs shrink-0">
              AD
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-slate-900 leading-none truncate">
                Ops Admin
              </p>
              <p className="text-[11px] font-medium text-slate-500 truncate mt-1">
                admin@califnco.com
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:block shrink-0 h-screen z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
