'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, query } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import {
  OperationalSettings,
  Order,
  OrderStatus,
  Product,
  ProductReview,
  ServiceRequest,
  User,
} from '@/lib/types';
import Sidebar, { NavTab } from '@/components/Sidebar';
import Header, { GlobalSearchResult } from '@/components/Header';
import DashboardOverview from '@/components/DashboardOverview';
import OrdersTable from '@/components/OrdersTable';
import CatalogOverview from '@/components/CatalogOverview';
import CustomersManager from '@/components/CustomersManager';
import ServiceDeskManager from '@/components/ServiceDeskManager';
import ReviewsManager from '@/components/ReviewsManager';
import AutomationsSettingsView from '@/components/AutomationsSettingsView';
import ToastStack, { AdminToastItem, AdminToastType } from '@/components/Toast';
import { Loader2 } from 'lucide-react';

const DEFAULT_SETTINGS: OperationalSettings = {
  monthlyRevenueTarget: 500000,
  lowStockThreshold: 10,
  autoOrderEmailReceipts: true,
  autoOrderSmsUpdates: true,
  autoServiceSmsAlerts: true,
  supportPhone: '1800-425-92837',
  supportEmail: 'care@califnco.com',
};

function getTimeMs(createdAt: any): number {
  if (!createdAt) return 0;
  if (typeof createdAt?.seconds === 'number') return createdAt.seconds * 1000;
  if (typeof createdAt?.toDate === 'function') return createdAt.toDate().getTime();
  const parsed = new Date(createdAt).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export default function DashboardPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Live operational state from Firestore
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<'All' | OrderStatus | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);

  const [primaryTickets, setPrimaryTickets] = useState<ServiceRequest[]>([]);
  const [secondaryTickets, setSecondaryTickets] = useState<ServiceRequest[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [settings, setSettings] = useState<OperationalSettings>(DEFAULT_SETTINGS);

  // Focused entity navigation from Global Search
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [focusedProductId, setFocusedProductId] = useState<string | null>(null);
  const [focusedUserId, setFocusedUserId] = useState<string | null>(null);
  const [focusedTicketId, setFocusedTicketId] = useState<string | null>(null);

  // Non-intrusive Toast Stack
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: AdminToastType, title: string, message?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Verify admin session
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
          setAdminEmail(firebaseUser.email || userData.email || '');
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

  // Live Firestore Listeners (`onSnapshot`)
  useEffect(() => {
    if (!authorized) return;

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snapshot) => {
        const list: Order[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as Order);
        });
        list.sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setOrders(list);
        setOrdersLoading(false);
      },
      () => {
        setOrdersLoading(false);
      }
    );

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list: User[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ uid: docSnap.id, ...docSnap.data() } as User);
        });
        list.sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setUsers(list);
        setUsersLoading(false);
      },
      () => {
        setUsersLoading(false);
      }
    );

    const unsubTicketsPrimary = onSnapshot(
      collection(db, 'serviceRequests'),
      (snapshot) => {
        const list: ServiceRequest[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...docSnap.data(),
            _collection: 'serviceRequests',
          } as ServiceRequest);
        });
        setPrimaryTickets(list);
        setTicketsLoading(false);
      },
      () => {
        setTicketsLoading(false);
      }
    );

    const unsubTicketsSecondary = onSnapshot(
      collection(db, 'service_requests'),
      (snapshot) => {
        const list: ServiceRequest[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...docSnap.data(),
            _collection: 'service_requests',
          } as ServiceRequest);
        });
        setSecondaryTickets(list);
        setTicketsLoading(false);
      },
      () => {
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
        list.sort((a, b) => a.id.localeCompare(b.id));
        setProducts(list);
      },
      () => {}
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snapshot) => {
        const list: ProductReview[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as ProductReview);
        });
        list.sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setReviews(list);
        setReviewsLoading(false);
      },
      () => {
        setReviewsLoading(false);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'operations'),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data() as Partial<OperationalSettings>;
          setSettings({
            ...DEFAULT_SETTINGS,
            ...data,
          });
        }
      },
      () => {}
    );

    return () => {
      unsubOrders();
      unsubUsers();
      unsubTicketsPrimary();
      unsubTicketsSecondary();
      unsubProducts();
      unsubReviews();
      unsubSettings();
    };
  }, [authorized]);

  const mergedTickets = useMemo(() => {
    const byId = new Map<string, ServiceRequest>();
    [...primaryTickets, ...secondaryTickets].forEach((t) => {
      if (!byId.has(t.id)) {
        byId.set(t.id, t);
      }
    });
    return Array.from(byId.values()).sort(
      (a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt)
    );
  }, [primaryTickets, secondaryTickets]);

  const badgeCounts = useMemo(() => {
    const pendingOrdersCount = orders.filter((o) => o.status === 'Pending').length;
    const pendingDealersCount = users.filter(
      (u) => u.role === 'dealer' && !u.isApproved
    ).length;
    const openServiceTicketsCount = mergedTickets.filter(
      (t) =>
        t.status !== 'Completed' && t.status !== 'Resolved' && t.status !== 'Cancelled'
    ).length;

    return {
      pendingOrdersCount,
      pendingDealersCount,
      openServiceTicketsCount,
    };
  }, [orders, users, mergedTickets]);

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

  const handleSelectOrdersWithStatus = useCallback((status: 'All' | OrderStatus) => {
    setOrdersStatusFilter(status);
    setActiveTab('orders');
  }, []);

  const handleSelectSearchResult = useCallback((result: GlobalSearchResult) => {
    setGlobalSearch('');
    setFocusedOrderId(null);
    setFocusedProductId(null);
    setFocusedUserId(null);
    setFocusedTicketId(null);
    setActiveTab(result.tab);

    if (result.type === 'order') {
      setOrdersStatusFilter('All');
      setFocusedOrderId(result.id);
    } else if (result.type === 'product') {
      setFocusedProductId(result.id);
    } else if (result.type === 'customer') {
      setFocusedUserId(result.id);
    } else if (result.type === 'ticket') {
      setFocusedTicketId(result.id);
    }
  }, []);

  const handleClearFocusedOrder = useCallback(() => setFocusedOrderId(null), []);
  const handleClearFocusedProduct = useCallback(() => setFocusedProductId(null), []);
  const handleClearFocusedUser = useCallback(() => setFocusedUserId(null), []);
  const handleClearFocusedTicket = useCallback(() => setFocusedTicketId(null), []);

  if (checkingAuth || !authorized) {
    return (
      <div className="h-screen overflow-hidden flex bg-[#F4F5F0] font-sans text-[#1F2724]">
        <div className="hidden md:flex flex-col w-[240px] shrink-0 bg-[#EAEDE6] border-r border-[#DCDFD6] p-4 gap-4">
          <div className="h-10 rounded-xl bg-[#DCE0D6] animate-pulse" />
          <div className="space-y-2 mt-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-9 rounded-xl bg-[#E1E5DC] animate-pulse" />
            ))}
          </div>
        </div>
        <div className="flex-1 flex flex-col min-w-0">
          <div className="h-16 bg-[#EAEDE6] border-b border-[#DCDFD6] px-6 flex items-center justify-between">
            <div className="h-5 w-36 rounded-lg bg-[#DCE0D6] animate-pulse" />
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5E6B65]">
              <Loader2 className="w-3.5 h-3.5 text-[#668B83] animate-spin" />
              <span>Verifying administrator session...</span>
            </div>
          </div>
          <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-2xl bg-[#EAEDE6] border border-[#DCDFD6] p-5 space-y-3"
                >
                  <div className="h-3 w-24 rounded bg-[#DCE0D6] animate-pulse" />
                  <div className="h-7 w-32 rounded bg-[#DCE0D6] animate-pulse" />
                  <div className="h-3 w-40 rounded bg-[#E1E5DC] animate-pulse" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 h-72 rounded-2xl bg-[#EAEDE6] border border-[#DCDFD6] animate-pulse" />
              <div className="h-72 rounded-2xl bg-[#EAEDE6] border border-[#DCDFD6] animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden flex bg-[#F4F5F0] font-sans text-[#1F2724] antialiased selection:bg-[#668B83]/20 selection:text-[#1F2724]">
      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* Left Fixed 240px Non-Scrolling Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'orders') setOrdersStatusFilter(null);
          setActiveTab(tab);
        }}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        pendingOrdersCount={badgeCounts.pendingOrdersCount}
        pendingDealersCount={badgeCounts.pendingDealersCount}
        openServiceTicketsCount={badgeCounts.openServiceTicketsCount}
        catalogCount={products.length}
        reviewsCount={reviews.length}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header
          activeTab={activeTab}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onSelectTab={(tab) => setActiveTab(tab)}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          orders={orders}
          users={users}
          tickets={mergedTickets}
          products={products}
          reviews={reviews}
          adminEmail={adminEmail}
          onSelectSearchResult={handleSelectSearchResult}
        />

        {/* Scrollable Content Canvas */}
        <main className="flex-1 overflow-y-auto overflow-x-clip bg-[#F4F5F0]">
          <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
            {activeTab === 'dashboard' && (
              <DashboardOverview
                orders={orders}
                products={products}
                users={users}
                reviews={reviews}
                monthlyRevenueTarget={settings.monthlyRevenueTarget}
                onSelectTab={(tab) => setActiveTab(tab)}
                onSelectOrdersWithStatus={handleSelectOrdersWithStatus}
              />
            )}

            {activeTab === 'orders' && (
              <OrdersTable
                orders={orders}
                loading={ordersLoading}
                externalSearchQuery={globalSearch}
                focusedOrderId={focusedOrderId}
                initialStatusFilter={ordersStatusFilter}
                onClearFocusedOrder={handleClearFocusedOrder}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'products' && (
              <CatalogOverview
                products={products}
                onSavedProduct={handleSavedProduct}
                onDeletedProduct={handleDeletedProduct}
                externalSearchQuery={globalSearch}
                focusedProductId={focusedProductId}
                onClearFocusedProduct={handleClearFocusedProduct}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'customers' && (
              <CustomersManager
                users={users}
                orders={orders}
                loading={usersLoading}
                externalSearchQuery={globalSearch}
                focusedUserId={focusedUserId}
                onClearFocusedUser={handleClearFocusedUser}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'service' && (
              <ServiceDeskManager
                tickets={mergedTickets}
                loading={ticketsLoading}
                externalSearchQuery={globalSearch}
                focusedTicketId={focusedTicketId}
                onClearFocusedTicket={handleClearFocusedTicket}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'reviews' && (
              <ReviewsManager
                reviews={reviews}
                products={products}
                loading={reviewsLoading}
                externalSearchQuery={globalSearch}
                onNotify={pushToast}
              />
            )}

            {(activeTab === 'automations' || activeTab === 'settings') && (
              <AutomationsSettingsView
                mode={activeTab}
                settings={settings}
                adminEmail={adminEmail}
                onNotify={pushToast}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
