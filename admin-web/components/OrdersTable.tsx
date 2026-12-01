'use client';

import React, { useState, useEffect, useRef } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, OrderStatus } from '@/lib/types';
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
  onClearFocusedOrder?: () => void;
}

export default function OrdersTable({
  orders,
  loading,
  externalSearchQuery = '',
  focusedOrderId = null,
  onClearFocusedOrder,
}: OrdersTableProps) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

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

  // Reset to page 1 when filters or search change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, effectiveQuery, pageSize]);

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder({ ...selectedOrder, status: newStatus });
      }
    } catch (err: any) {
      alert('Error updating status: ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Delivered
          </span>
        );
      case 'Shipped':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Truck className="w-3.5 h-3.5 text-indigo-600" /> Shipped
          </span>
        );
      case 'Processing':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284C7] border border-sky-200">
            <span className="inline-flex rounded-full h-2 w-2 bg-[#0284C7]" />
            Processing
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Cancelled
          </span>
        );
      case 'Pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" /> Pending Review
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
    const matchesStatus = statusFilter === 'All' || ord.status === statusFilter;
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
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageSizeChange = (size: PageSizeOption) => {
    setPageSize(size);
    setCurrentPage(1);
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={scrollRef} className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
      {/* Table Header Controls */}
      <div className="p-4 sm:p-5 border-b border-slate-100 rounded-t-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center border border-sky-100">
              <Package className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Live Incoming Orders Feed
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time fulfillment stream. Status updates instantly propagate to the customer mobile app.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by ID, customer, product..."
              className="w-full h-9 pl-8 pr-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-[#0284C7] transition-all"
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mr-1">
          <Filter className="w-3.5 h-3.5" /> Status:
        </span>
        {['All', ...STATUS_OPTIONS].map((status) => {
          const count =
            status === 'All'
              ? orders.length
              : orders.filter((o) => o.status === status).length;
          const isActive = statusFilter === status;

          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#0284C7] text-white shadow-card'
                  : 'bg-white text-slate-600 border border-[#E2E8F0] hover:bg-slate-100'
              }`}
            >
              <span>{status}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                  isActive ? 'bg-sky-700 text-sky-100' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Data Table (sticky thead attaches directly beneath fixed top navbar) */}
      <div className="w-full">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 shadow-card">
            <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-5 sm:px-6 bg-slate-50">Order Reference</th>
              <th className="py-3.5 px-4 bg-slate-50">Customer Details</th>
              <th className="py-3.5 px-4 bg-slate-50">Purifier Items</th>
              <th className="py-3.5 px-4 bg-slate-50">Total Amount</th>
              <th className="py-3.5 px-4 bg-slate-50">Delivery Coordinates</th>
              <th className="py-3.5 px-4 bg-slate-50">Fulfillment Status</th>
              <th className="py-3.5 px-5 sm:px-6 text-right bg-slate-50">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                  Loading live orders stream...
                </td>
              </tr>
            ) : paginatedOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#0284C7] flex items-center justify-center mx-auto border border-sky-100">
                      <Package className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">No active orders found</h4>
                      <p className="text-xs text-slate-400 mt-1">
                        Retail and wholesale orders placed in the mobile app will appear here automatically.
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedOrders.map((order) => {
                const isUpdating = updatingId === order.id;
                const itemCount = order.items?.reduce((sum, i) => sum + (i.quantity || 1), 0) || 0;
                const firstItem = order.items?.[0];

                return (
                  <tr
                    key={order.id}
                    className="hover:bg-slate-50/80 transition-colors group"
                  >
                    {/* Order Reference */}
                    <td className="py-4 px-5 sm:px-6">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 group-hover:text-[#0284C7] transition-colors tabular-nums">
                          #{order.id.slice(-6).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-0.5 tabular-nums">
                        {order.createdAt?.seconds
                          ? new Date(order.createdAt.seconds * 1000).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : 'Just now'}
                      </span>
                    </td>

                    {/* Customer */}
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-sky-50 text-[#0284C7] font-bold flex items-center justify-center text-[10px] shrink-0 border border-sky-200">
                          {getInitials(order.userName)}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 leading-snug">
                            {order.userName || 'Guest User'}
                          </p>
                          <span
                            className={`inline-block text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded mt-0.5 ${
                              order.userRole === 'dealer'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {order.userRole === 'dealer' ? 'Wholesale Dealer' : 'Customer'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Items */}
                    <td className="py-4 px-4">
                      <div className="max-w-[200px]">
                        <p className="font-semibold text-slate-800 truncate">
                          {firstItem?.name || 'Water Purifier Unit'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {itemCount} total units {order.items?.length > 1 ? `(${order.items.length} SKUs)` : ''}
                        </p>
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="py-4 px-4 font-bold text-slate-900 text-xs tabular-nums">
                      {formatINR(order.totalAmount)}
                    </td>

                    {/* Address & Coordinates */}
                    <td className="py-4 px-4">
                      <div className="max-w-[200px]">
                        <div className="flex items-center gap-1.5 text-slate-700 font-medium truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                          <span className="truncate">
                            {order.deliveryAddress?.text || 'Standard Logistics Hub'}
                          </span>
                        </div>
                        {order.deliveryAddress?.lat ? (
                          <span className="text-[10px] text-slate-400 block mt-0.5 tabular-nums">
                            {order.deliveryAddress.lat.toFixed(4)}° N, {order.deliveryAddress.lng.toFixed(4)}° E
                          </span>
                        ) : null}
                      </div>
                    </td>

                    {/* Status Dropdown */}
                    <td className="py-4 px-4">
                      <select
                        disabled={isUpdating}
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        className={`text-xs font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 cursor-pointer transition-all border ${
                          order.status === 'Delivered'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : order.status === 'Shipped'
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : order.status === 'Processing'
                                ? 'bg-sky-50 text-[#0284C7] border-sky-200'
                                : order.status === 'Cancelled'
                                  ? 'bg-red-50 text-red-800 border-red-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Actions */}
                    <td className="py-4 px-5 sm:px-6 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-700 hover:text-[#0284C7] hover:bg-sky-50 border border-[#E2E8F0] hover:border-sky-200 transition-all font-semibold text-xs cursor-pointer"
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

      {/* Modal Inspector for Order Details */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-[#E2E8F0] overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Fulfillment Inspector
                </span>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mt-0.5 tabular-nums">
                  Order #{selectedOrder.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order inspector"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              {/* Status and Total */}
              <div className="flex items-center justify-between p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Status</span>
                  <div className="mt-1">{getStatusBadge(selectedOrder.status)}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Paid</span>
                  <p className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                    {formatINR(selectedOrder.totalAmount)}
                  </p>
                </div>
              </div>

              {/* Line Items */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Itemized Manifest
                </span>
                <div className="mt-2 space-y-2">
                  {selectedOrder.items?.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-[#E2E8F0] bg-white"
                    >
                      <div className="flex items-center gap-2.5">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-9 h-9 rounded object-cover border border-slate-100"
                          />
                        )}
                        <div>
                          <p className="font-semibold text-slate-800">{item.name}</p>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            Qty: {item.quantity} × {formatINR(item.price)}
                          </span>
                        </div>
                      </div>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery Address */}
              <div className="p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Delivery Address
                </span>
                <p className="font-semibold text-slate-800 mt-1">
                  {selectedOrder.deliveryAddress?.text}
                </p>
                {selectedOrder.deliveryAddress?.lat && (
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Coordinates: {selectedOrder.deliveryAddress.lat}, {selectedOrder.deliveryAddress.lng}
                  </p>
                )}
              </div>

              {/* Payment Details */}
              <div className="flex items-center justify-between p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                <div className="flex items-center gap-2 text-slate-600">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span className="font-medium">Payment Reference:</span>
                </div>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {selectedOrder.paymentId || 'N/A'}
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 bg-[#F8FAFC] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs cursor-pointer transition-colors"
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
