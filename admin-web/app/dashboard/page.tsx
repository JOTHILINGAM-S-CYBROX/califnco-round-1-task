'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { Order, Product, ServiceRequest, User } from '@/lib/types';
import fallbackProducts from '../../../seed-script/data/products.json';
import Sidebar, { NavTab } from '@/components/Sidebar';
import Header, { GlobalSearchResult } from '@/components/Header';
import StatsOverview from '@/components/StatsOverview';
import OrdersTable from '@/components/OrdersTable';
import DealerApprovalDesk from '@/components/DealerApprovalDesk';
import ServiceDeskManager from '@/components/ServiceDeskManager';
import CatalogOverview from '@/components/CatalogOverview';
import WarehouseSpares from '@/components/WarehouseSpares';
import { Loader2 } from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('orders');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Real-time operations state
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [dealers, setDealers] = useState<User[]>([]);
  const [dealersLoading, setDealersLoading] = useState(true);
  const [tickets, setTickets] = useState<ServiceRequest[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>(fallbackProducts as unknown as Product[]);

  // Focused item navigation state from Global Search
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [focusedProductId, setFocusedProductId] = useState<string | null>(null);
  const [focusedDealerId, setFocusedDealerId] = useState<string | null>(null);
  const [focusedTicketId, setFocusedTicketId] = useState<string | null>(null);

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

  // Real-time Firestore listeners once authenticated
  useEffect(() => {
    if (!authorized) return;

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snapshot) => {
        const list: Order[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as Order);
        });
        list.sort((a, b) => {
          const timeA = a.createdAt?.seconds || new Date(a.createdAt || 0).getTime();
          const timeB = b.createdAt?.seconds || new Date(b.createdAt || 0).getTime();
          return timeB - timeA;
        });
        setOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        console.warn('Dashboard orders notice:', err.message);
        setOrdersLoading(false);
      }
    );

    const qDealers = query(collection(db, 'users'), where('role', '==', 'dealer'));
    const unsubDealers = onSnapshot(
      qDealers,
      (snapshot) => {
        const list: User[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ uid: docSnap.id, ...docSnap.data() } as User);
        });
        setDealers(list);
        setDealersLoading(false);
      },
      (err) => {
        console.warn('Dashboard dealers notice:', err.message);
        setDealersLoading(false);
      }
    );

    const unsubTickets = onSnapshot(
      collection(db, 'serviceRequests'),
      (snapshot) => {
        const list: ServiceRequest[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as ServiceRequest);
        });
        list.sort((a, b) => {
          const timeA =
            a.createdAt?.seconds ||
            (typeof a.createdAt === 'string' ? new Date(a.createdAt).getTime() : 0);
          const timeB =
            b.createdAt?.seconds ||
            (typeof b.createdAt === 'string' ? new Date(b.createdAt).getTime() : 0);
          return timeB - timeA;
        });
        setTickets(list);
        setTicketsLoading(false);
      },
      (err) => {
        console.warn('Dashboard service notice:', err.message);
        setTicketsLoading(false);
      }
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products')),
      (snapshot) => {
        const list: Product[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as Product);
        });
        if (list.length > 0) {
          list.sort((a, b) => a.id.localeCompare(b.id));
          setProducts(list);
        }
      },
      (err) => {
        console.warn('Dashboard products notice:', err.message);
      }
    );

    return () => {
      unsubOrders();
      unsubDealers();
      unsubTickets();
      unsubProducts();
    };
  }, [authorized]);

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let pendingOrdersCount = 0;
    for (const o of orders) {
      if (o.totalAmount && o.status !== 'Cancelled') {
        totalRevenue += Number(o.totalAmount);
      }
      if (o.status === 'Pending') {
        pendingOrdersCount++;
      }
    }

    const pendingDealersCount = dealers.filter((d) => !d.isApproved).length;
    const openServiceTicketsCount = tickets.filter(
      (t) => t.status !== 'Completed' && t.status !== 'Cancelled'
    ).length;
    const lowStockSparesCount = products.filter(
      (p) =>
        (p.category === 'Spares' || p.category === 'Filters' || p.category === 'Pumps') &&
        p.stock <= 10
    ).length;

    return {
      totalOrders: orders.length,
      totalRevenue,
      pendingOrdersCount,
      pendingDealersCount,
      openServiceTicketsCount,
      lowStockSparesCount,
    };
  }, [orders, dealers, tickets, products]);

  const handleSavedProduct = useCallback((saved: Product) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });
  }, []);

  const handleDeletedProduct = useCallback((deletedId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== deletedId));
  }, []);

  const handleSelectSearchResult = useCallback((result: GlobalSearchResult) => {
    setGlobalSearch('');
    setFocusedOrderId(null);
    setFocusedProductId(null);
    setFocusedDealerId(null);
    setFocusedTicketId(null);
    setActiveTab(result.tab);

    if (result.type === 'order') {
      setFocusedOrderId(result.id);
    } else if (result.type === 'product') {
      setFocusedProductId(result.id);
    } else if (result.type === 'dealer') {
      setFocusedDealerId(result.id);
    } else if (result.type === 'ticket') {
      setFocusedTicketId(result.id);
    }
  }, []);

  const handleClearFocusedOrder = useCallback(() => setFocusedOrderId(null), []);
  const handleClearFocusedProduct = useCallback(() => setFocusedProductId(null), []);

  if (checkingAuth || !authorized) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl px-6 py-5 shadow-card flex items-center gap-3 text-sm font-medium text-slate-700">
          <Loader2 className="w-4 h-4 text-[#0284C7] animate-spin" />
          <span>Verifying administrator session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden flex bg-[#F8FAFC] font-sans text-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
      {/* 1. Fixed Responsive Enterprise Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        pendingOrdersCount={metrics.pendingOrdersCount}
        pendingDealersCount={metrics.pendingDealersCount}
        openServiceTicketsCount={metrics.openServiceTicketsCount}
        catalogCount={products.length}
        lowStockSparesCount={metrics.lowStockSparesCount}
      />

      {/* 2. Fixed Top Navbar + Single Scrollable Workspace */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header
          activeTab={activeTab}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onSelectTab={(tab) => setActiveTab(tab)}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          orders={orders}
          dealers={dealers}
          tickets={tickets}
          products={products}
          onSelectSearchResult={handleSelectSearchResult}
        />

        {/* Single Scrollable Workspace Area Below Top Navbar */}
        <main className="flex-1 overflow-y-auto overflow-x-clip">
          <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
            {/* Executive KPI Metrics (scrolls naturally with workspace) */}
            <section>
              <StatsOverview
                totalOrders={metrics.totalOrders}
                totalRevenue={metrics.totalRevenue}
                pendingDealers={metrics.pendingDealersCount}
                activeTickets={metrics.openServiceTicketsCount}
                onSelectTab={(tab) => setActiveTab(tab)}
              />
            </section>

            {/* Active Workspace Table Card (natural height, no overflow-hidden clipping) */}
            <section>
              {activeTab === 'orders' && (
                <OrdersTable
                  orders={orders}
                  loading={ordersLoading}
                  externalSearchQuery={globalSearch}
                  focusedOrderId={focusedOrderId}
                  onClearFocusedOrder={handleClearFocusedOrder}
                />
              )}
              {activeTab === 'dealers' && (
                <DealerApprovalDesk
                  dealers={dealers}
                  loading={dealersLoading}
                  externalSearchQuery={globalSearch}
                  focusedDealerId={focusedDealerId}
                />
              )}
              {activeTab === 'service' && (
                <ServiceDeskManager
                  tickets={tickets}
                  loading={ticketsLoading}
                  externalSearchQuery={globalSearch}
                  focusedTicketId={focusedTicketId}
                />
              )}
              {activeTab === 'catalog' && (
                <CatalogOverview
                  products={products}
                  onSavedProduct={handleSavedProduct}
                  onDeletedProduct={handleDeletedProduct}
                  externalSearchQuery={globalSearch}
                  focusedProductId={focusedProductId}
                  onClearFocusedProduct={handleClearFocusedProduct}
                />
              )}
              {activeTab === 'spares' && (
                <WarehouseSpares
                  products={products}
                  externalSearchQuery={globalSearch}
                  onProductUpdated={handleSavedProduct}
                />
              )}
            </section>
          </div>

          {/* Enterprise Footer */}
          <footer className="bg-white border-t border-[#E2E8F0] py-3.5 px-6 mt-4">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 font-medium">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Califnco Water Systems Command Desk &copy; {new Date().getFullYear()}</span>
              </div>
              <div className="hidden sm:flex items-center gap-3 text-[11px]">
                <span>Order Fulfillment</span>
                <span>•</span>
                <span>Wholesale Partner Network</span>
                <span>•</span>
                <span className="text-[#0284C7] font-semibold">Service Desk</span>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
