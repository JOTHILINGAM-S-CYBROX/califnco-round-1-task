'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { NavTab } from './Sidebar';
import { Order, Product, ServiceRequest, User } from '@/lib/types';
import { ProductThumb } from './ProductModals';
import {
  Menu,
  Search,
  Bell,
  Command,
  ChevronRight,
  ShieldCheck,
  X,
  ShoppingBag,
  Package,
  Users,
  Wrench,
  ArrowUpRight,
} from 'lucide-react';

export interface GlobalSearchResult {
  type: 'order' | 'product' | 'dealer' | 'ticket';
  id: string;
  tab: NavTab;
  title: string;
  subtitle: string;
  meta?: string;
  badge?: string;
  badgeTone?: 'sky' | 'emerald' | 'amber' | 'slate' | 'red';
  imageUrl?: string;
}

interface HeaderProps {
  activeTab: NavTab;
  onOpenMobileSidebar: () => void;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  orders: Order[];
  dealers: User[];
  tickets: ServiceRequest[];
  products: Product[];
  onSelectSearchResult: (result: GlobalSearchResult) => void;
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
    title: 'Purifiers & Parts Catalog',
    subtitle: 'Domestic RO, Commercial Dispensers, Pumps, and OEM Filters',
  },
  spares: {
    title: 'Warehouse Spares & Inventory',
    subtitle: 'Stock replenishment for spares, filter cartridges, and pumps',
  },
};

const BADGE_CLASSES: Record<NonNullable<GlobalSearchResult['badgeTone']>, string> = {
  sky: 'bg-sky-50 text-[#0284C7] border-sky-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
  red: 'bg-red-50 text-red-700 border-red-200',
};

export default function Header({
  activeTab,
  onOpenMobileSidebar,
  onSelectTab,
  searchQuery,
  onSearchChange,
  orders,
  dealers,
  tickets,
  products,
  onSelectSearchResult,
}: HeaderProps) {
  const current = TAB_TITLES[activeTab] || TAB_TITLES.orders;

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

  // Global Cmd+K / Ctrl+K & Esc keyboard shortcuts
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
        if (isDropdownOpen || searchQuery.trim().length > 0 || document.activeElement === inputRef.current) {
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

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
        setHighlightedIndex(-1);
      }
      if (
        bellContainerRef.current &&
        !bellContainerRef.current.contains(e.target as Node)
      ) {
        setIsBellOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

  // Compute live cross-entity search matches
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
          (i) =>
            i.name?.toLowerCase().includes(q) ||
            i.productId?.toLowerCase().includes(q)
        );
        return Boolean(idMatch || nameMatch || addrMatch || itemMatch);
      })
      .map((ord) => {
        const firstItem = ord.items?.[0]?.name || 'Water Purifier Order';
        const tone: GlobalSearchResult['badgeTone'] =
          ord.status === 'Delivered'
            ? 'emerald'
            : ord.status === 'Cancelled'
              ? 'red'
              : ord.status === 'Pending'
                ? 'amber'
                : 'sky';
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
        tab: 'catalog',
        title: prod.name,
        subtitle: `SKU: ${prod.id} · ${prod.category}`,
        meta: formatINR(prod.retailPrice),
        badge: `${prod.stock} in stock`,
        badgeTone: prod.stock <= 10 ? 'amber' : 'emerald',
        imageUrl: prod.images?.[0] || prod.imageUrl,
      }));

    const dealerMatches: GlobalSearchResult[] = dealers
      .filter(
        (d) =>
          d.name?.toLowerCase().includes(q) ||
          d.email?.toLowerCase().includes(q) ||
          d.phone?.toLowerCase().includes(q) ||
          d.uid?.toLowerCase().includes(q)
      )
      .map((d) => ({
        type: 'dealer',
        id: d.uid,
        tab: 'dealers',
        title: d.name || 'Wholesale Partner',
        subtitle: `${d.email || ''}${d.phone ? ` · ${d.phone}` : ''}`,
        badge: d.isApproved ? 'Verified' : 'Pending Review',
        badgeTone: d.isApproved ? 'emerald' : 'amber',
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
          t.status === 'Completed'
            ? 'emerald'
            : t.status === 'Submitted'
              ? 'amber'
              : t.status === 'Cancelled'
                ? 'slate'
                : 'sky',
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
        tab: 'catalog' as NavTab,
        total: productMatches.length,
        items: productMatches.slice(0, 4),
      },
      {
        key: 'dealers' as const,
        label: 'Wholesale Dealers',
        tab: 'dealers' as NavTab,
        total: dealerMatches.length,
        items: dealerMatches.slice(0, 4),
      },
      {
        key: 'tickets' as const,
        label: 'Service Tickets',
        tab: 'service' as NavTab,
        total: ticketMatches.length,
        items: ticketMatches.slice(0, 4),
      },
    ].filter((s) => s.items.length > 0);

    const flattened = builtSections.flatMap((s) => s.items);
    const total =
      orderMatches.length +
      productMatches.length +
      dealerMatches.length +
      ticketMatches.length;

    return { sections: builtSections, flatResults: flattened, totalMatches: total };
  }, [searchQuery, orders, products, dealers, tickets]);

  // Reset highlighted index when search query changes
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
    () => dealers.filter((d) => !d.isApproved).length,
    [dealers]
  );
  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled').length,
    [tickets]
  );
  const totalAlerts = pendingOrdersCount + pendingDealersCount + openTicketsCount;

  const getSectionIcon = (key: 'orders' | 'products' | 'dealers' | 'ticket' | 'tickets') => {
    switch (key) {
      case 'orders':
        return <ShoppingBag className="w-3.5 h-3.5 text-[#0284C7]" />;
      case 'products':
        return <Package className="w-3.5 h-3.5 text-emerald-600" />;
      case 'dealers':
        return <Users className="w-3.5 h-3.5 text-amber-600" />;
      default:
        return <Wrench className="w-3.5 h-3.5 text-indigo-600" />;
    }
  };

  return (
    <header className="shrink-0 bg-white border-b border-slate-200 z-30 px-4 sm:px-6 lg:px-8 select-none">
      <div className="h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile Toggle & Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="md:hidden p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <nav className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
              <span className="shrink-0">Califnco Ops</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span className="font-semibold text-slate-900 truncate">
                {current.title}
              </span>
            </nav>
            <p className="hidden sm:block text-[11px] text-slate-500 font-normal truncate mt-0.5">
              {current.subtitle}
            </p>
          </div>
        </div>

        {/* Right: Global Search, Notification Bell & Admin Badge */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Mobile Search Trigger */}
          <button
            type="button"
            onClick={() => {
              setIsMobileSearchOpen((prev) => !prev);
              setIsDropdownOpen(true);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
            aria-label="Toggle global search"
            className="md:hidden p-2 text-slate-500 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Desktop & Expandable Global Search Container */}
          <div
            ref={searchContainerRef}
            className={`${
              isMobileSearchOpen
                ? 'fixed inset-x-4 top-3 z-50 block md:static md:inset-auto'
                : 'relative hidden md:block'
            } md:w-72 lg:w-80`}
          >
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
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
                placeholder="Search orders, dealers, models..."
                aria-label="Global search across orders, dealers, products, and service tickets"
                className="w-full h-9 pl-8 pr-16 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-[#0284C7] transition-all"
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
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold text-slate-400 bg-white border border-[#E2E8F0] pointer-events-none">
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

            {/* Instant Floating Dropdown */}
            {isDropdownOpen && (
              <div className="absolute left-0 right-0 md:left-auto md:right-0 mt-2 w-full md:w-[440px] bg-white rounded-xl border border-[#E2E8F0] shadow-dropdown overflow-hidden z-50">
                {!searchQuery.trim() ? (
                  <div className="p-4 text-xs text-slate-500 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800">
                        Quick Search Across Operations
                      </span>
                      <span className="text-[11px] text-slate-400">Esc to close</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Type an Order ID, customer name, delivery address, product SKU, wholesale dealer, or service ticket.
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('orders');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F8FAFC] hover:bg-sky-50 border border-[#E2E8F0] hover:border-sky-200 text-left text-[11px] font-medium text-slate-700 cursor-pointer transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#0284C7]" />
                        <span>Orders ({orders.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('catalog');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F8FAFC] hover:bg-sky-50 border border-[#E2E8F0] hover:border-sky-200 text-left text-[11px] font-medium text-slate-700 cursor-pointer transition-colors"
                      >
                        <Package className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Products ({products.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('dealers');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F8FAFC] hover:bg-sky-50 border border-[#E2E8F0] hover:border-sky-200 text-left text-[11px] font-medium text-slate-700 cursor-pointer transition-colors"
                      >
                        <Users className="w-3.5 h-3.5 text-amber-600" />
                        <span>Dealers ({dealers.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('service');
                          setIsDropdownOpen(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F8FAFC] hover:bg-sky-50 border border-[#E2E8F0] hover:border-sky-200 text-left text-[11px] font-medium text-slate-700 cursor-pointer transition-colors"
                      >
                        <Wrench className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Tickets ({tickets.length})</span>
                      </button>
                    </div>
                  </div>
                ) : totalMatches === 0 ? (
                  <div className="p-6 text-center">
                    <p className="text-xs font-semibold text-slate-800">
                      No matching results for &ldquo;{searchQuery.trim()}&rdquo;
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Try another Order ID, customer, product model, SKU, dealer, or phone number.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
                    {/* Summary Bar */}
                    <div className="px-3.5 py-2 bg-[#F8FAFC] flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 tabular-nums">
                        {totalMatches} {totalMatches === 1 ? 'match' : 'matches'} across workspace
                      </span>
                      <span className="text-slate-400">
                        ↑↓ navigate · ↵ open · Esc clear
                      </span>
                    </div>

                    {sections.map((section) => (
                      <div key={section.key} className="py-1.5">
                        <div className="px-3.5 py-1.5 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            {getSectionIcon(section.key)}
                            <span>{section.label}</span>
                            <span className="text-slate-400 tabular-nums">
                              ({section.total})
                            </span>
                          </div>
                          {section.total > section.items.length && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectTab(section.tab);
                                setIsDropdownOpen(false);
                              }}
                              className="text-[11px] font-semibold text-[#0284C7] hover:underline flex items-center gap-0.5 cursor-pointer"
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
                                    ? 'bg-sky-50/90 text-slate-900'
                                    : 'hover:bg-slate-50 text-slate-700'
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
                                    <div className="w-8 h-8 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                                      {getSectionIcon(section.key)}
                                    </div>
                                  )}

                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-900 truncate">
                                      {item.title}
                                    </p>
                                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                      {item.subtitle}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {item.meta && (
                                    <span className="text-[11px] font-semibold text-slate-800 tabular-nums">
                                      {item.meta}
                                    </span>
                                  )}
                                  {item.badge && (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border tabular-nums ${
                                        BADGE_CLASSES[item.badgeTone || 'slate']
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

          {/* Notification Bell with Real-Time Operations Queue Popover */}
          <div ref={bellContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setIsBellOpen((prev) => !prev)}
              title="Operations Queue Alerts"
              aria-label="Operations Queue Alerts"
              className="relative p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 border border-transparent hover:border-[#E2E8F0] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {totalAlerts > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#0284C7] ring-2 ring-white" />
              )}
            </button>

            {isBellOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border border-[#E2E8F0] shadow-dropdown overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Operations Queue
                  </span>
                  <span className="text-[11px] font-semibold text-[#0284C7] bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200 tabular-nums">
                    {totalAlerts} active
                  </span>
                </div>
                <div className="p-2 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('orders');
                      setIsBellOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <ShoppingBag className="w-3.5 h-3.5 text-[#0284C7]" />
                      Pending Orders
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {pendingOrdersCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('dealers');
                      setIsBellOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <Users className="w-3.5 h-3.5 text-amber-600" />
                      Dealer Approvals
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {pendingDealersCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('service');
                      setIsBellOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <Wrench className="w-3.5 h-3.5 text-indigo-600" />
                      Open Service Tickets
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {openTicketsCount}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Admin Badge */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] text-slate-700 text-xs font-semibold border border-[#E2E8F0]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>Ops Admin</span>
          </div>
        </div>
      </div>
    </header>
  );
}
