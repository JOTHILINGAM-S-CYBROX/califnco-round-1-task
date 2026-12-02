'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Users,
  Wrench,
  Star,
  Workflow,
  Settings,
  LogOut,
  X,
} from 'lucide-react';

export type NavTab =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'customers'
  | 'service'
  | 'reviews'
  | 'automations'
  | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  pendingOrdersCount?: number;
  pendingDealersCount?: number;
  openServiceTicketsCount?: number;
  catalogCount?: number;
  reviewsCount?: number;
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  pendingOrdersCount = 0,
  pendingDealersCount = 0,
  openServiceTicketsCount = 0,
  catalogCount = 0,
  reviewsCount = 0,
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

  const primaryItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeAccent?: 'gold' | 'neutral';
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'orders',
      label: 'Orders',
      icon: ShoppingBag,
      badge: pendingOrdersCount,
      badgeAccent: 'gold',
    },
    {
      id: 'products',
      label: 'Products',
      icon: Package,
      badge: catalogCount,
      badgeAccent: 'neutral',
    },
    {
      id: 'customers',
      label: 'Customers',
      icon: Users,
      badge: pendingDealersCount,
      badgeAccent: 'gold',
    },
    {
      id: 'service',
      label: 'Service Requests',
      icon: Wrench,
      badge: openServiceTicketsCount,
      badgeAccent: 'gold',
    },
    {
      id: 'reviews',
      label: 'Reviews',
      icon: Star,
      badge: reviewsCount,
      badgeAccent: 'neutral',
    },
  ];

  const utilityItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'automations', label: 'Automations', icon: Workflow },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderNavButton = (
    item: {
      id: NavTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      badgeAccent?: 'gold' | 'neutral';
    }
  ) => {
    const isActive = activeTab === item.id;
    const Icon = item.icon;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectTab(item.id);
          onCloseMobile();
        }}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
          isActive
            ? 'bg-[#668B83] text-white font-semibold shadow-card'
            : 'text-[#55625D] font-medium hover:bg-[#DFE4DA] hover:text-[#1F2724]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-white' : 'text-[#6A7771]'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </div>

        {typeof item.badge === 'number' && item.badge > 0 && (
          <span
            className={`px-2 py-0.5 text-[11px] font-semibold rounded-full tabular-nums shrink-0 ${
              isActive
                ? 'bg-white/20 text-white'
                : item.badgeAccent === 'gold'
                  ? 'bg-[#F5EFE0] text-[#8C7440] border border-[#E4D6B6]'
                  : 'bg-[#DFE4DA] text-[#4C5954]'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[240px] bg-[#EAEDE6] border-r border-[#DCDFD6] select-none overflow-hidden">
      {/* Califnco Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#DCDFD6] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white border border-[#DCDFD6] flex items-center justify-center shadow-card shrink-0 overflow-hidden p-0.5">
            <img
              src="/logo.png"
              alt="Califnco logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-extrabold tracking-tight text-[#1F2724] leading-none">
              Califnco
            </span>
            <span className="block text-[11px] font-medium text-[#5E6B65] truncate mt-1">
              Water Systems Admin
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="md:hidden p-1.5 text-[#5E6B65] hover:text-[#1F2724] rounded-lg hover:bg-[#DFE4DA] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Fixed Non-Scrolling Navigation Shell */}
      <div className="flex-1 flex flex-col justify-between px-3 py-4 overflow-hidden">
        {/* Upper Primary Operational Links */}
        <div>
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-[#7C8882]">
            Operations
          </p>
          <nav className="space-y-1">{primaryItems.map(renderNavButton)}</nav>
        </div>

        {/* Lower Secondary Utility Links + Admin Footer */}
        <div className="pt-3 border-t border-[#D7DBD1] space-y-3">
          <div>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-[#7C8882]">
              System
            </p>
            <nav className="space-y-1">{utilityItems.map(renderNavButton)}</nav>
          </div>

          <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#F4F5F0] border border-[#DCDFD6]">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1F2724] truncate leading-none">
                Ops Admin
              </p>
              <p className="text-[11px] font-medium text-[#5E6B65] truncate mt-1">
                admin@califnco.com
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign out of Admin Portal"
              className="p-1.5 text-[#5E6B65] hover:text-[#9B4242] hover:bg-[#F7E8E8] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Fixed 240px Non-Scrolling Desktop Sidebar */}
      <div className="hidden md:block shrink-0 h-screen overflow-hidden">
        {sidebarContent}
      </div>

      {/* Responsive Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#1F2724]/35 backdrop-blur-[2px] transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
