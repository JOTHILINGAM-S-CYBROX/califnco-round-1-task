'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { db, auth } from '@/lib/firebase';
import {
  Droplets,
  ShoppingBag,
  Users,
  Wrench,
  PackageSearch,
  Layers,
  BellRing,
  Radio,
  LogOut,
  ChevronDown,
  Sparkles,
  X,
  ShieldCheck,
} from 'lucide-react';

export type NavTab = 'orders' | 'dealers' | 'service' | 'catalog';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  const router = useRouter();
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [pendingDealersCount, setPendingDealersCount] = useState(0);
  const [openServiceTicketsCount, setOpenServiceTicketsCount] = useState(0);

  useEffect(() => {
    // 1. Pending Orders Counter
    const qOrders = query(collection(db, 'orders'), where('status', '==', 'Pending'));
    const unsubOrders = onSnapshot(
      qOrders,
      (snap) => setPendingOrdersCount(snap.size),
      (err) => console.warn('Sidebar orders notice:', err.message)
    );

    // 2. Pending Dealers Counter
    const qDealers = query(
      collection(db, 'users'),
      where('role', '==', 'dealer'),
      where('isApproved', '==', false)
    );
    const unsubDealers = onSnapshot(
      qDealers,
      (snap) => setPendingDealersCount(snap.size),
      (err) => console.warn('Sidebar dealers notice:', err.message)
    );

    // 3. Active Service Requests
    const unsubService = onSnapshot(
      collection(db, 'serviceRequests'),
      (snap) => {
        let count = 0;
        snap.forEach((d) => {
          const s = d.data().status;
          if (s !== 'Completed' && s !== 'Cancelled') count++;
        });
        setOpenServiceTicketsCount(count);
      },
      (err) => console.warn('Sidebar service notice:', err.message)
    );

    return () => {
      unsubOrders();
      unsubDealers();
      unsubService();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      // ignore
    }
    router.push('/');
  };

  const navItemClass = (tab: NavTab) => {
    const isActive = activeTab === tab;
    return `w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
      isActive
        ? 'bg-sky-50 text-sky-700 font-bold border border-sky-200/80 shadow-xs'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
    }`;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 select-none">
      {/* Brand & Workspace Hub */}
      <div className="p-4 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-sky-600 text-white flex items-center justify-center shadow-sm">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black tracking-wider text-slate-900">
                  CALIFNCO
                </span>
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-sky-100 text-sky-700">
                  Ops
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Water Purifier Systems
              </p>
            </div>
          </div>

          {/* Mobile close button */}
          <button
            onClick={onCloseMobile}
            className="md:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace pill */}
        <div className="mt-3.5 px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200"></span>
            <span className="text-xs font-semibold text-slate-700 truncate max-w-[130px]">
              Production Ops
            </span>
          </div>
          <span className="text-[10px] font-bold text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
            v1.0
          </span>
        </div>
      </div>

      {/* Nav Menu */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Core Operations */}
        <div>
          <span className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
            Operations Console
          </span>
          <nav className="mt-2 space-y-1">
            <button
              onClick={() => {
                onSelectTab('orders');
                onCloseMobile();
              }}
              className={navItemClass('orders')}
            >
              <div className="flex items-center gap-2.5">
                <ShoppingBag
                  className={`w-4 h-4 ${
                    activeTab === 'orders' ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span>Live Orders</span>
              </div>
              {pendingOrdersCount > 0 ? (
                <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                  {pendingOrdersCount} new
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-slate-400 font-mono">
                  Live
                </span>
              )}
            </button>

            <button
              onClick={() => {
                onSelectTab('dealers');
                onCloseMobile();
              }}
              className={navItemClass('dealers')}
            >
              <div className="flex items-center gap-2.5">
                <Users
                  className={`w-4 h-4 ${
                    activeTab === 'dealers' ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span>Wholesale Dealers</span>
              </div>
              {pendingDealersCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-amber-500 text-white animate-pulse">
                  {pendingDealersCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                onSelectTab('service');
                onCloseMobile();
              }}
              className={navItemClass('service')}
            >
              <div className="flex items-center gap-2.5">
                <Wrench
                  className={`w-4 h-4 ${
                    activeTab === 'service' ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span>Service Desk</span>
              </div>
              {openServiceTicketsCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-sky-100 text-sky-800 border border-sky-200">
                  {openServiceTicketsCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Catalog & Inventory */}
        <div>
          <span className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
            Catalog & Inventory
          </span>
          <nav className="mt-2 space-y-1">
            <button
              onClick={() => {
                onSelectTab('catalog');
                onCloseMobile();
              }}
              className={navItemClass('catalog')}
            >
              <div className="flex items-center gap-2.5">
                <PackageSearch
                  className={`w-4 h-4 ${
                    activeTab === 'catalog' ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span>Purifiers & Parts</span>
              </div>
              <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                55 items
              </span>
            </button>

            <div className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-400 cursor-not-allowed">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-slate-300" />
                <span>Warehouse Spares</span>
              </div>
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-300">
                Synced
              </span>
            </div>
          </nav>
        </div>

        {/* System & Automated Alerts */}
        <div>
          <span className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
            Automations & System
          </span>
          <div className="mt-2 space-y-1.5 text-xs px-3">
            <div className="flex items-center justify-between py-1.5 text-slate-600">
              <div className="flex items-center gap-2">
                <BellRing className="w-3.5 h-3.5 text-sky-600" />
                <span>EmailJS + SMS</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                ACTIVE
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 text-slate-600">
              <div className="flex items-center gap-2">
                <Radio className="w-3.5 h-3.5 text-emerald-600" />
                <span>Firestore Stream</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                LIVE
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Admin User Footer Card */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-xs">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-sky-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0 shadow-xs">
              AD
            </div>
            <div className="truncate">
              <p className="text-xs font-bold text-slate-900 leading-none truncate">
                Admin Console
              </p>
              <p className="text-[10px] font-medium text-slate-400 truncate mt-1">
                admin@califnco.com
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="Sign Out"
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
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:block shrink-0 sticky top-0 h-screen z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
