'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { NavTab } from './Sidebar';
import { Order, Product, ProductReview, ServiceRequest, User } from '@/lib/types';
import { ProductThumb } from './ProductModals';
import {
  Menu,
  Search,
  Bell,
  Command,
  ShieldCheck,
  X,
  ShoppingBag,
  Package,
  Users,
  Wrench,
  Star,
  ArrowUpRight,
} from 'lucide-react';

export interface GlobalSearchResult {
  type: 'order' | 'product' | 'customer' | 'ticket';
  id: string;
  tab: NavTab;
  title: string;
  subtitle: string;
  meta?: string;
  badge?: string;
  badgeTone?: 'sage' | 'gold' | 'neutral' | 'rose';
  imageUrl?: string;
}

interface HeaderProps {
  activeTab: NavTab;
  onOpenMobileSidebar: () => void;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  orders: Order[];
  users: User[];
  tickets: ServiceRequest[];
  products: Product[];
  reviews: ProductReview[];
  adminEmail?: string;
  onSelectSearchResult: (result: GlobalSearchResult) => void;
}

const TAB_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Real-time revenue, fulfillment funnel & catalog performance',
  },
  orders: {
    title: 'Orders',
    subtitle: 'Incoming order fulfillment stream & delivery coordinates',
  },
  products: {
    title: 'Products',
    subtitle: 'Master catalog across purifiers, dispensers, pumps & spares',
  },
  customers: {
    title: 'Customers',
    subtitle: 'Retail shoppers & wholesale B2B partner verification',
  },
  service: {
    title: 'Service Requests',
    subtitle: 'Technician dispatch & doorstep maintenance queue',
  },
  reviews: {
    title: 'Reviews',
    subtitle: 'Verified buyer product ratings & feedback moderation',
  },
  automations: {
    title: 'Automations',
    subtitle: 'Operational alert triggers & inventory threshold rules',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Monthly revenue targets, support channels & workspace preferences',
  },
};

const BADGE_CLASSES: Record<NonNullable<GlobalSearchResult['badgeTone']>, string> = {
  sage: 'bg-[#E3ECE9] text-[#3F635B] border-[#C5D8D2]',
  gold: 'bg-[#F5EFE0] text-[#8C7440] border-[#E4D6B6]',
  neutral: 'bg-[#E9ECE6] text-[#55625D] border-[#D7DBD1]',
  rose: 'bg-[#F7E8E8] text-[#9B4242] border-[#E8C8C8]',
};

export default function Header({
  activeTab,
  onOpenMobileSidebar,
  onSelectTab,
  searchQuery,
  onSearchChange,
  orders,
  users,
  tickets,
  products,
  adminEmail,
  onSelectSearchResult,
}: HeaderProps) {
  const current = TAB_TITLES[activeTab] || TAB_TITLES.dashboard;

  const inputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const bellContainerRef = useRef<HTMLDivElement>(null);

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsMac(/Mac|iPod|iPhone|iPad/i.test(navigator.platform));
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsMobileSearchOpen(true);
        setIsBellOpen(false);
        setIsDropdownOpen(true);
        requestAnimationFrame(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        });
      } else if (e.key === 'Escape') {
        if (
          isDropdownOpen ||
          searchQuery.trim().length > 0 ||
          document.activeElement === inputRef.current
        ) {
          e.preventDefault();
          onSearchChange('');
          setIsDropdownOpen(false);
          setIsMobileSearchOpen(false);
          setHighlightedIndex(-1);
          inputRef.current?.blur();
        }
        if (isBellOpen) {
          setIsBellOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDropdownOpen, isBellOpen, searchQuery, onSearchChange]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
        setHighlightedIndex(-1);
      }
      if (bellContainerRef.current && !bellContainerRef.current.contains(e.target as Node)) {
        setIsBellOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

  const { sections, flatResults, totalMatches } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return { sections: [], flatResults: [] as GlobalSearchResult[], totalMatches: 0 };
    }

    const orderMatches: GlobalSearchResult[] = orders
      .filter((ord) => {
        const idMatch = ord.id?.toLowerCase().includes(q);
        const nameMatch = ord.userName?.toLowerCase().includes(q);
        const addrMatch = ord.deliveryAddress?.text?.toLowerCase().includes(q);
        const itemMatch = ord.items?.some(
          (i) => i.name?.toLowerCase().includes(q) || i.productId?.toLowerCase().includes(q)
        );
        return Boolean(idMatch || nameMatch || addrMatch || itemMatch);
      })
      .map((ord) => {
        const firstItem = ord.items?.[0]?.name || 'Water Purifier Order';
        const tone: GlobalSearchResult['badgeTone'] =
          ord.status === 'Delivered'
            ? 'sage'
            : ord.status === 'Cancelled'
              ? 'rose'
              : ord.status === 'Pending'
                ? 'gold'
                : 'neutral';
        return {
          type: 'order',
          id: ord.id,
          tab: 'orders',
          title: `#${ord.id.slice(-6).toUpperCase()} · ${ord.userName || 'Customer'}`,
          subtitle: `${firstItem}${ord.deliveryAddress?.text ? ` · ${ord.deliveryAddress.text}` : ''}`,
          meta: formatINR(ord.totalAmount),
          badge: ord.status,
          badgeTone: tone,
        };
      });

    const productMatches: GlobalSearchResult[] = products
      .filter(
        (prod) =>
          prod.name?.toLowerCase().includes(q) ||
          prod.id?.toLowerCase().includes(q) ||
          prod.category?.toLowerCase().includes(q)
      )
      .map((prod) => ({
        type: 'product',
        id: prod.id,
        tab: 'products',
        title: prod.name,
        subtitle: `SKU: ${prod.id} · ${prod.category}`,
        meta: formatINR(prod.retailPrice),
        badge: `${prod.stock} in stock`,
        badgeTone: prod.stock <= 10 ? 'gold' : 'sage',
        imageUrl: prod.images?.[0] || prod.imageUrl,
      }));

    const customerMatches: GlobalSearchResult[] = users
      .filter(
        (u) =>
          u.role !== 'admin' &&
          (u.name?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q) ||
            u.phone?.toLowerCase().includes(q) ||
            u.uid?.toLowerCase().includes(q))
      )
      .map((u) => ({
        type: 'customer',
        id: u.uid,
        tab: 'customers',
        title: u.name || (u.role === 'dealer' ? 'Wholesale Partner' : 'Customer'),
        subtitle: `${u.email || ''}${u.phone ? ` · ${u.phone}` : ''}`,
        badge:
          u.role === 'dealer'
            ? u.isApproved
              ? 'Wholesale Verified'
              : 'Pending B2B'
            : 'Customer',
        badgeTone:
          u.role === 'dealer' ? (u.isApproved ? 'sage' : 'gold') : 'neutral',
      }));

    const ticketMatches: GlobalSearchResult[] = tickets
      .filter(
        (t) =>
          t.id?.toLowerCase().includes(q) ||
          t.userName?.toLowerCase().includes(q) ||
          t.phone?.toLowerCase().includes(q) ||
          t.productName?.toLowerCase().includes(q) ||
          t.issueType?.toLowerCase().includes(q)
      )
      .map((t) => ({
        type: 'ticket',
        id: t.id,
        tab: 'service',
        title: `#${t.id.slice(-6).toUpperCase()} · ${t.productName || 'Service Request'}`,
        subtitle: `${t.userName || 'Customer'} · ${t.issueType || 'Maintenance'}`,
        badge: t.status,
        badgeTone:
          t.status === 'Completed' || t.status === 'Resolved'
            ? 'sage'
            : t.status === 'Submitted' || t.status === 'Open'
              ? 'gold'
              : t.status === 'Cancelled'
                ? 'rose'
                : 'neutral',
      }));

    const builtSections = [
      {
        key: 'orders' as const,
        label: 'Orders',
        tab: 'orders' as NavTab,
        total: orderMatches.length,
        items: orderMatches.slice(0, 4),
      },
      {
        key: 'products' as const,
        label: 'Products',
        tab: 'products' as NavTab,
        total: productMatches.length,
        items: productMatches.slice(0, 4),
      },
      {
        key: 'customers' as const,
        label: 'Customers & Dealers',
        tab: 'customers' as NavTab,
        total: customerMatches.length,
        items: customerMatches.slice(0, 4),
      },
      {
        key: 'tickets' as const,
        label: 'Service Requests',
        tab: 'service' as NavTab,
        total: ticketMatches.length,
        items: ticketMatches.slice(0, 4),
      },
    ].filter((s) => s.items.length > 0);

    const flattened = builtSections.flatMap((s) => s.items);
    const total =
      orderMatches.length +
      productMatches.length +
      customerMatches.length +
      ticketMatches.length;

    return { sections: builtSections, flatResults: flattened, totalMatches: total };
  }, [searchQuery, orders, products, users, tickets]);

  useEffect(() => {
    setHighlightedIndex(flatResults.length > 0 ? 0 : -1);
  }, [searchQuery, flatResults.length]);

  const handleSelectResult = (item: GlobalSearchResult) => {
    setIsDropdownOpen(false);
    setIsMobileSearchOpen(false);
    setHighlightedIndex(-1);
    onSelectSearchResult(item);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen && e.key !== 'Escape') {
      setIsDropdownOpen(true);
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % flatResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setHighlightedIndex((prev) => (prev <= 0 ? flatResults.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      if (highlightedIndex >= 0 && flatResults[highlightedIndex]) {
        e.preventDefault();
        handleSelectResult(flatResults[highlightedIndex]);
      } else {
        setIsDropdownOpen(false);
      }
    }
  };

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Pending').length,
    [orders]
  );
  const pendingDealersCount = useMemo(
    () => users.filter((u) => u.role === 'dealer' && !u.isApproved).length,
    [users]
  );
  const openTicketsCount = useMemo(
    () =>
      tickets.filter(
        (t) => t.status !== 'Completed' && t.status !== 'Resolved' && t.status !== 'Cancelled'
      ).length,
    [tickets]
  );
  const unreadAlerts = pendingOrdersCount + openTicketsCount + pendingDealersCount;

  const getSectionIcon = (key: string) => {
    switch (key) {
      case 'orders':
        return <ShoppingBag className="w-3.5 h-3.5 text-[#668B83]" />;
      case 'products':
        return <Package className="w-3.5 h-3.5 text-[#668B83]" />;
      case 'customers':
        return <Users className="w-3.5 h-3.5 text-[#C1A66B]" />;
      case 'reviews':
        return <Star className="w-3.5 h-3.5 text-[#C1A66B]" />;
      default:
        return <Wrench className="w-3.5 h-3.5 text-[#668B83]" />;
    }
  };

  return (
    <header className="sticky top-0 shrink-0 bg-[#F4F5F0]/95 backdrop-blur-sm border-b border-[#DCDFD6] z-30 px-4 sm:px-6 lg:px-8 select-none">
      <div className="h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile Drawer Trigger & Current Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="md:hidden p-2 text-[#55625D] hover:text-[#1F2724] rounded-lg hover:bg-[#EAEDE6] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-[#1F2724] tracking-tight truncate">
              {current.title}
            </h1>
            <p className="hidden sm:block text-[11px] font-medium text-[#5E6B65] truncate">
              {current.subtitle}
            </p>
          </div>
        </div>

        {/* Right: Global Search, Notification Bell & Admin Profile Badge */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setIsMobileSearchOpen((prev) => !prev);
              setIsDropdownOpen(true);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
            aria-label="Toggle search"
            className="md:hidden p-2 text-[#55625D] hover:text-[#1F2724] rounded-lg hover:bg-[#EAEDE6] transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <div
            ref={searchContainerRef}
            className={`${
              isMobileSearchOpen
                ? 'fixed inset-x-4 top-3 z-50 block md:static md:inset-auto'
                : 'relative hidden md:block'
            } md:w-72 lg:w-80`}
          >
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8882] pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setIsDropdownOpen(true);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search orders, products, customers..."
                aria-label="Search orders, products, customers"
                className="w-full h-9 pl-8 pr-16 text-xs font-medium bg-[#EAEDE6] border border-[#D4D9CE] rounded-xl text-[#1F2724] placeholder:text-[#7C8882] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] transition-all"
              />

              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setIsDropdownOpen(false);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[#7C8882] hover:text-[#1F2724] hover:bg-[#DFE4DA] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold text-[#7C8882] bg-[#F4F5F0] border border-[#D4D9CE] pointer-events-none">
                  {isMac ? (
                    <>
                      <Command className="w-2.5 h-2.5" />
                      <span>K</span>
                    </>
                  ) : (
                    <span>Ctrl K</span>
                  )}
                </kbd>
              )}
            </div>

            {isDropdownOpen && (
              <div className="absolute left-0 right-0 md:left-auto md:right-0 mt-2 w-full md:w-[440px] bg-white rounded-2xl border border-[#DCDFD6] shadow-dropdown overflow-hidden z-50">
                {!searchQuery.trim() ? (
                  <div className="p-4 text-xs text-[#5E6B65] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1F2724]">
                        Instant Operations Search
                      </span>
                      <span className="text-[11px] text-[#7C8882]">Esc to close</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Filter across live orders, products, customers, wholesale partners, and service tickets.
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('orders');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F4F5F0] hover:bg-[#EAEDE6] border border-[#DCDFD6] text-left text-[11px] font-semibold text-[#1F2724] cursor-pointer transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#668B83]" />
                        <span>Orders ({orders.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('products');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F4F5F0] hover:bg-[#EAEDE6] border border-[#DCDFD6] text-left text-[11px] font-semibold text-[#1F2724] cursor-pointer transition-colors"
                      >
                        <Package className="w-3.5 h-3.5 text-[#668B83]" />
                        <span>Products ({products.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('customers');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F4F5F0] hover:bg-[#EAEDE6] border border-[#DCDFD6] text-left text-[11px] font-semibold text-[#1F2724] cursor-pointer transition-colors"
                      >
                        <Users className="w-3.5 h-3.5 text-[#C1A66B]" />
                        <span>Customers ({users.filter((u) => u.role !== 'admin').length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('service');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F4F5F0] hover:bg-[#EAEDE6] border border-[#DCDFD6] text-left text-[11px] font-semibold text-[#1F2724] cursor-pointer transition-colors"
                      >
                        <Wrench className="w-3.5 h-3.5 text-[#668B83]" />
                        <span>Tickets ({tickets.length})</span>
                      </button>
                    </div>
                  </div>
                ) : totalMatches === 0 ? (
                  <div className="p-6 text-center">
                    <p className="text-xs font-bold text-[#1F2724]">
                      No matches for &ldquo;{searchQuery.trim()}&rdquo;
                    </p>
                    <p className="text-[11px] text-[#7C8882] mt-1">
                      Try another Order ID, customer name, product SKU, or phone number.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[420px] overflow-y-auto divide-y divide-[#ECEEE8]">
                    <div className="px-3.5 py-2 bg-[#F4F5F0] flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#55625D] tabular-nums">
                        {totalMatches} live {totalMatches === 1 ? 'match' : 'matches'}
                      </span>
                      <span className="text-[#7C8882]">↑↓ navigate · ↵ open · Esc clear</span>
                    </div>

                    {sections.map((section) => (
                      <div key={section.key} className="py-1.5">
                        <div className="px-3.5 py-1.5 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5E6B65]">
                            {getSectionIcon(section.key)}
                            <span>{section.label}</span>
                            <span className="text-[#7C8882] tabular-nums">({section.total})</span>
                          </div>
                          {section.total > section.items.length && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectTab(section.tab);
                                setIsDropdownOpen(false);
                              }}
                              className="text-[11px] font-semibold text-[#668B83] hover:underline flex items-center gap-0.5 cursor-pointer"
                            >
                              View all <ArrowUpRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        <div className="px-1.5 space-y-0.5">
                          {section.items.map((item) => {
                            const flatIdx = flatResults.findIndex(
                              (r) => r.type === item.type && r.id === item.id
                            );
                            const isHighlighted = flatIdx === highlightedIndex;

                            return (
                              <button
                                key={`${item.type}-${item.id}`}
                                type="button"
                                onMouseEnter={() => setHighlightedIndex(flatIdx)}
                                onClick={() => handleSelectResult(item)}
                                className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                                  isHighlighted
                                    ? 'bg-[#EAEDE6] text-[#1F2724]'
                                    : 'hover:bg-[#F4F5F0] text-[#55625D]'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {item.type === 'product' ? (
                                    <ProductThumb
                                      src={item.imageUrl}
                                      alt={item.title}
                                      className="w-8 h-8 rounded-md"
                                    />
                                  ) : (
                                    <div className="w-8 h-8 rounded-md bg-[#F4F5F0] border border-[#DCDFD6] flex items-center justify-center shrink-0">
                                      {getSectionIcon(section.key)}
                                    </div>
                                  )}

                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[#1F2724] truncate">
                                      {item.title}
                                    </p>
                                    <p className="text-[11px] text-[#5E6B65] truncate mt-0.5">
                                      {item.subtitle}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {item.meta && (
                                    <span className="text-[11px] font-bold text-[#1F2724] tabular-nums">
                                      {item.meta}
                                    </span>
                                  )}
                                  {item.badge && (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border tabular-nums ${
                                        BADGE_CLASSES[item.badgeTone || 'neutral']
                                      }`}
                                    >
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notification Bell with Unread Badge */}
          <div ref={bellContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setIsBellOpen((prev) => !prev)}
              title="Notifications"
              aria-label="Notifications"
              className="relative p-2 text-[#55625D] hover:text-[#1F2724] rounded-xl bg-[#EAEDE6] border border-[#D4D9CE] hover:border-[#668B83] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadAlerts > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#668B83] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#F4F5F0] tabular-nums">
                  {unreadAlerts > 99 ? '99+' : unreadAlerts}
                </span>
              )}
            </button>

            {isBellOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-[#DCDFD6] shadow-dropdown overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#ECEEE8] flex items-center justify-between bg-[#F4F5F0]">
                  <span className="text-xs font-bold text-[#1F2724]">Action Queue</span>
                  <span className="text-[11px] font-semibold text-[#53746D] bg-[#E3ECE9] px-2 py-0.5 rounded-full border border-[#C5D8D2] tabular-nums">
                    {unreadAlerts} unread
                  </span>
                </div>
                <div className="p-2 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('orders');
                      setIsBellOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#F4F5F0] flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 text-[#1F2724] font-medium">
                      <ShoppingBag className="w-3.5 h-3.5 text-[#668B83]" />
                      New Pending Orders
                    </span>
                    <span className="font-bold text-[#1F2724] tabular-nums">
                      {pendingOrdersCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('service');
                      setIsBellOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#F4F5F0] flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 text-[#1F2724] font-medium">
                      <Wrench className="w-3.5 h-3.5 text-[#668B83]" />
                      Open Service Tickets
                    </span>
                    <span className="font-bold text-[#1F2724] tabular-nums">
                      {openTicketsCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('customers');
                      setIsBellOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#F4F5F0] flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 text-[#1F2724] font-medium">
                      <Users className="w-3.5 h-3.5 text-[#C1A66B]" />
                      Dealer Approvals
                    </span>
                    <span className="font-bold text-[#1F2724] tabular-nums">
                      {pendingDealersCount}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Admin Profile Badge */}
          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EAEDE6] text-[#1F2724] text-xs font-semibold border border-[#D4D9CE] hover:border-[#668B83] transition-colors cursor-pointer"
          >
            <div className="w-6 h-6 rounded-lg bg-[#668B83] text-white flex items-center justify-center text-[10px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
            <span className="max-w-[110px] truncate">{adminEmail ? adminEmail.split('@')[0] : 'Admin'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
