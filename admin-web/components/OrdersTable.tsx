'use client';

import React, { useState, useEffect, useRef } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, OrderStatus } from '@/lib/types';
import { AdminToastType } from './Toast';
import TablePagination, { PageSizeOption } from './TablePagination';
import {
  Search,
  MapPin,
  Package,
  Eye,
  CheckCircle2,
  Clock,
  Truck,
  AlertTriangle,
  X,
  CreditCard,
  Filter,
} from 'lucide-react';

const STATUS_OPTIONS: OrderStatus[] = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

interface OrdersTableProps {
  orders: Order[];
  loading: boolean;
  externalSearchQuery?: string;
  focusedOrderId?: string | null;
  initialStatusFilter?: 'All' | OrderStatus | null;
  onClearFocusedOrder?: () => void;
  onNotify?: (type: AdminToastType, title: string, message?: string) => void;
}

export default function OrdersTable({
  orders,
  loading,
  externalSearchQuery = '',
  focusedOrderId = null,
  initialStatusFilter = null,
  onClearFocusedOrder,
  onNotify,
}: OrdersTableProps) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [optimisticStatuses, setOptimisticStatuses] = useState<Record<string, OrderStatus>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      setCurrentPage(1);
    }
  }, [initialStatusFilter]);

  useEffect(() => {
    if (!focusedOrderId) return;
    const match = orders.find((o) => o.id === focusedOrderId);
    if (match) {
      setStatusFilter('All');
      setCurrentPage(1);
      setSelectedOrder(match);
      onClearFocusedOrder?.();
    }
  }, [focusedOrderId, orders, onClearFocusedOrder]);

  const effectiveQuery = (searchQuery || externalSearchQuery).toLowerCase().trim();

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, effectiveQuery, pageSize]);

  const getOrderStatus = (ord: Order): OrderStatus =>
    optimisticStatuses[ord.id] ?? ord.status;

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    setUpdatingId(orderId);
    setOptimisticStatuses((prev) => ({ ...prev, [orderId]: newStatus }));
    if (selectedOrder && selectedOrder.id === orderId) {
      setSelectedOrder({ ...selectedOrder, status: newStatus });
    }

    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      onNotify?.(
        'success',
        'Order Status Updated',
        `Order #${orderId.slice(-6).toUpperCase()} moved to ${newStatus}.`
      );
    } catch (err: any) {
      setOptimisticStatuses((prev) => {
        const copy = { ...prev };
        delete copy[orderId];
        return copy;
      });
      onNotify?.('error', 'Update Failed', err?.message || 'Unable to update order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E3ECE9] text-[#3F635B] border border-[#C5D8D2]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#53746D]" /> Delivered
          </span>
        );
      case 'Shipped':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E5ECE9] text-[#4E7068] border border-[#C6D6D1]">
            <Truck className="w-3.5 h-3.5 text-[#668B83]" /> Shipped
          </span>
        );
      case 'Processing':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E6ECEE] text-[#44636C] border border-[#CBD8DC]">
            <span className="inline-flex rounded-full h-2 w-2 bg-[#668B83]" />
            Confirmed
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F7E8E8] text-[#9B4242] border border-[#E8C8C8]">
            <AlertTriangle className="w-3.5 h-3.5 text-[#9B4242]" /> Cancelled
          </span>
        );
      case 'Pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F5EFE0] text-[#8C7440] border border-[#E4D6B6]">
            <Clock className="w-3.5 h-3.5 text-[#C1A66B]" /> Pending Review
          </span>
        );
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'CU';
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const filteredOrders = orders.filter((ord) => {
    const activeStatus = getOrderStatus(ord);
    const matchesStatus = statusFilter === 'All' || activeStatus === statusFilter;
    const matchesSearch =
      !effectiveQuery ||
      ord.id?.toLowerCase().includes(effectiveQuery) ||
      ord.userName?.toLowerCase().includes(effectiveQuery) ||
      ord.deliveryAddress?.text?.toLowerCase().includes(effectiveQuery) ||
      ord.items?.some(
        (i) =>
          i.name?.toLowerCase().includes(effectiveQuery) ||
          i.productId?.toLowerCase().includes(effectiveQuery)
      );
    return matchesStatus && matchesSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = filteredOrders.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    tableScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageSizeChange = (size: PageSizeOption) => {
    setPageSize(size);
    setCurrentPage(1);
    tableScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={scrollRef} className="bg-[#EAEDE6] rounded-2xl border border-[#DCDFD6] shadow-card">
      {/* Table Header Controls */}
      <div className="p-4 sm:p-5 border-b border-[#DCDFD6] rounded-t-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E3ECE9] text-[#53746D] flex items-center justify-center border border-[#C5D8D2]">
              <Package className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#1F2724] tracking-tight">
              Incoming Orders &amp; Fulfillment
            </h2>
          </div>
          <p className="text-xs text-[#5E6B65] mt-1">
            Update order stages in real time across Placed, Confirmed, Shipped, and Delivered states.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-[#7C8882] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by ID, customer, product..."
              className="w-full h-9 pl-8 pr-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs text-[#1F2724] placeholder:text-[#7C8882] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] transition-all"
            />
          </div>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F4F5F0]/70 border-b border-[#DCDFD6] flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-[#5E6B65] flex items-center gap-1.5 mr-1">
          <Filter className="w-3.5 h-3.5" /> Status:
        </span>
        {['All', ...STATUS_OPTIONS].map((status) => {
          const count =
            status === 'All'
              ? orders.length
              : orders.filter((o) => getOrderStatus(o) === status).length;
          const isActive = statusFilter === status;

          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#668B83] text-white shadow-card'
                  : 'bg-[#F4F5F0] text-[#55625D] border border-[#D4D9CE] hover:bg-white'
              }`}
            >
              <span>{status === 'Processing' ? 'Confirmed' : status}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                  isActive ? 'bg-white/20 text-white' : 'bg-[#EAEDE6] text-[#55625D]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Data Table */}
      <div
        ref={tableScrollRef}
        className="w-full max-h-[calc(100vh-280px)] overflow-y-auto overflow-x-auto bg-white/70"
      >
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] shadow-[0_1px_0_0_#D5DBD2,0_2px_6px_-2px_rgba(31,39,36,0.08)]">
            <tr className="text-[11px] font-bold uppercase tracking-wider text-[#5E6B65]">
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6">Order Reference</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Customer Details</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Purifier Items</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Total Amount</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Delivery Location</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Status</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7DF] text-[#1F2724] font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-[#7C8882] text-xs">
                  Loading live orders stream...
                </td>
              </tr>
            ) : paginatedOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#E3ECE9] text-[#53746D] flex items-center justify-center mx-auto border border-[#C5D8D2]">
                      <Package className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#1F2724]">No orders found</h4>
                      <p className="text-xs text-[#7C8882] mt-1">
                        Retail and wholesale orders will appear here automatically.
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedOrders.map((order) => {
                const isUpdating = updatingId === order.id;
                const activeStatus = getOrderStatus(order);
                const itemCount = order.items?.reduce((sum, i) => sum + (i.quantity || 1), 0) || 0;
                const firstItem = order.items?.[0];

                return (
                  <tr key={order.id} className="hover:bg-[#F4F5F0]/80 transition-colors group">
                    <td className="py-4 px-5 sm:px-6">
                      <span className="font-bold text-[#1F2724] group-hover:text-[#668B83] transition-colors tabular-nums">
                        #{order.id.slice(-6).toUpperCase()}
                      </span>
                      <span className="text-[11px] text-[#7C8882] block mt-0.5 tabular-nums">
                        {order.createdAt?.seconds
                          ? new Date(order.createdAt.seconds * 1000).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : order.createdAt
                            ? new Date(order.createdAt).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            : 'Recent'}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#E3ECE9] text-[#3F635B] font-bold flex items-center justify-center text-[10px] shrink-0 border border-[#C5D8D2]">
                          {getInitials(order.userName)}
                        </div>
                        <div>
                          <p className="font-semibold text-[#1F2724] leading-snug">
                            {order.userName || 'Guest User'}
                          </p>
                          <span
                            className={`inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded mt-0.5 ${
                              order.userRole === 'dealer'
                                ? 'bg-[#F5EFE0] text-[#8C7440] border border-[#E4D6B6]'
                                : 'bg-[#EAEDE6] text-[#55625D]'
                            }`}
                          >
                            {order.userRole === 'dealer' ? 'Wholesale Dealer' : 'Customer'}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <div className="max-w-[200px]">
                        <p className="font-semibold text-[#1F2724] truncate">
                          {firstItem?.name || 'Water Purifier Unit'}
                        </p>
                        <p className="text-[11px] text-[#7C8882] mt-0.5 tabular-nums">
                          {itemCount} total units{' '}
                          {order.items?.length > 1 ? `(${order.items.length} SKUs)` : ''}
                        </p>
                      </div>
                    </td>

                    <td className="py-4 px-4 font-bold text-[#1F2724] text-xs tabular-nums">
                      {formatINR(order.totalAmount)}
                    </td>

                    <td className="py-4 px-4">
                      <div className="max-w-[200px]">
                        <div className="flex items-center gap-1.5 text-[#55625D] font-medium truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#668B83] shrink-0" />
                          <span className="truncate">
                            {order.deliveryAddress?.text || 'Standard Logistics Hub'}
                          </span>
                        </div>
                        {order.deliveryAddress?.lat ? (
                          <span className="text-[10px] text-[#7C8882] block mt-0.5 tabular-nums">
                            {order.deliveryAddress.lat.toFixed(4)}° N,{' '}
                            {order.deliveryAddress.lng.toFixed(4)}° E
                          </span>
                        ) : null}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <select
                        disabled={isUpdating}
                        value={activeStatus}
                        onChange={(e) =>
                          handleStatusChange(order.id, e.target.value as OrderStatus)
                        }
                        aria-label={`Order status for ${order.id}`}
                        className={`text-xs font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#668B83]/20 cursor-pointer transition-all border ${
                          activeStatus === 'Delivered'
                            ? 'bg-[#E3ECE9] text-[#3F635B] border-[#C5D8D2]'
                            : activeStatus === 'Shipped'
                              ? 'bg-[#E5ECE9] text-[#4E7068] border-[#C6D6D1]'
                              : activeStatus === 'Processing'
                                ? 'bg-[#E6ECEE] text-[#44636C] border-[#CBD8DC]'
                                : activeStatus === 'Cancelled'
                                  ? 'bg-[#F7E8E8] text-[#9B4242] border-[#E8C8C8]'
                                  : 'bg-[#F5EFE0] text-[#8C7440] border-[#E4D6B6]'
                        }`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt === 'Processing' ? 'Confirmed (Processing)' : opt}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-4 px-5 sm:px-6 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder({ ...order, status: activeStatus })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[#1F2724] bg-[#F4F5F0] hover:bg-[#668B83] hover:text-white border border-[#D4D9CE] hover:border-[#668B83] transition-all font-semibold text-xs cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <TablePagination
        totalItems={filteredOrders.length}
        currentPage={safePage}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />

      {/* Order Detail Inspector Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F2724]/40 backdrop-blur-[2px]">
          <div className="bg-[#F4F5F0] rounded-2xl max-w-lg w-full shadow-xl border border-[#DCDFD6] overflow-hidden">
            <div className="p-5 bg-[#EAEDE6] border-b border-[#DCDFD6] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C8882]">
                  Fulfillment Inspector
                </span>
                <h3 className="text-base font-bold text-[#1F2724] mt-0.5 tabular-nums">
                  Order #{selectedOrder.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order inspector"
                className="p-1.5 text-[#5E6B65] hover:text-[#1F2724] rounded-lg hover:bg-[#DFE4DA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between p-3.5 bg-white rounded-xl border border-[#DCDFD6]">
                <div>
                  <span className="text-[10px] text-[#7C8882] uppercase font-bold">Status</span>
                  <div className="mt-1">{getStatusBadge(selectedOrder.status)}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[#7C8882] uppercase font-bold">
                    Total Paid
                  </span>
                  <p className="text-base font-extrabold text-[#1F2724] mt-0.5 tabular-nums">
                    {formatINR(selectedOrder.totalAmount)}
                  </p>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-[#5E6B65] uppercase tracking-wider">
                  Itemized Manifest
                </span>
                <div className="mt-2 space-y-2">
                  {selectedOrder.items?.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-[#DCDFD6] bg-white"
                    >
                      <div className="flex items-center gap-2.5">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-9 h-9 rounded object-cover border border-[#E4E7DF]"
                          />
                        )}
                        <div>
                          <p className="font-semibold text-[#1F2724]">{item.name}</p>
                          <span className="text-[11px] text-[#7C8882] tabular-nums">
                            Qty: {item.quantity} × {formatINR(item.price)}
                          </span>
                        </div>
                      </div>
                      <span className="font-bold text-[#1F2724] tabular-nums">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 bg-white rounded-xl border border-[#DCDFD6]">
                <span className="text-[10px] font-bold text-[#7C8882] uppercase tracking-wider">
                  Delivery Address
                </span>
                <p className="font-semibold text-[#1F2724] mt-1">
                  {selectedOrder.deliveryAddress?.text}
                </p>
                {selectedOrder.deliveryAddress?.lat ? (
                  <p className="text-[11px] text-[#7C8882] mt-1 tabular-nums">
                    Coordinates: {selectedOrder.deliveryAddress.lat},{' '}
                    {selectedOrder.deliveryAddress.lng}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between p-3.5 bg-white rounded-xl border border-[#DCDFD6]">
                <div className="flex items-center gap-2 text-[#55625D]">
                  <CreditCard className="w-4 h-4 text-[#668B83]" />
                  <span className="font-semibold">Payment Reference:</span>
                </div>
                <span className="font-bold text-[#1F2724] tabular-nums">
                  {selectedOrder.paymentId || 'N/A'}
                </span>
              </div>
            </div>

            <div className="p-4 border-t border-[#DCDFD6] bg-[#EAEDE6] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 bg-[#668B83] hover:bg-[#53746D] text-white font-semibold rounded-xl text-xs cursor-pointer transition-colors"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
