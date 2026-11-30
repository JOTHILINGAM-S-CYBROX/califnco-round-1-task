'use client';

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, OrderStatus } from '@/lib/types';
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
  Building2,
  User,
  ExternalLink,
  ChevronRight,
  Filter,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';

const STATUS_OPTIONS: OrderStatus[] = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export default function OrdersTable() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'orders'),
      (snapshot) => {
        const list: Order[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as Order);
        });
        // Sort newest first
        list.sort((a, b) => {
          const timeA = a.createdAt?.seconds || new Date(a.createdAt || 0).getTime();
          const timeB = b.createdAt?.seconds || new Date(b.createdAt || 0).getTime();
          return timeB - timeA;
        });
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        console.warn('OrdersTable onSnapshot notice:', err.message);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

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

  const handleCreateSampleOrder = async () => {
    const sampleId = 'ORD-' + Math.floor(100000 + Math.random() * 900000);
    const sampleOrder: Partial<Order> = {
      userId: 'demo-user-1',
      userName: 'Kavitha Ramachandran',
      userRole: 'dealer',
      items: [
        {
          productId: 'purifier-01',
          name: 'Califnco Grand Plus RO+UV+UF+TDS Water Purifier',
          price: 9499,
          quantity: 3,
          imageUrl:
            'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=800&auto=format&fit=crop&q=80',
        },
        {
          productId: 'filter-01',
          name: 'Califnco Carbon Block 10-Inch OEM Filter',
          price: 349,
          quantity: 6,
          imageUrl:
            'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=800&auto=format&fit=crop&q=80',
        },
      ],
      totalAmount: 30591,
      paymentId: 'pay_test_' + Math.random().toString(36).substring(2, 10),
      deliveryAddress: {
        text: '42, Mount Road, Anna Salai, Guindy, Chennai, Tamil Nadu 600032',
        lat: 13.0067,
        lng: 80.2023,
      },
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'orders', sampleId), sampleOrder);
    } catch (e: any) {
      // Local fallback for offline simulation
      setOrders((prev) => [{ id: sampleId, ...sampleOrder } as Order, ...prev]);
    }
  };

  const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Delivered
          </span>
        );
      case 'Shipped':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Truck className="w-3.5 h-3.5 text-indigo-600" /> Shipped
          </span>
        );
      case 'Processing':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
            </span>
            Processing
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Cancelled
          </span>
        );
      case 'Pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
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
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      ord.id?.toLowerCase().includes(q) ||
      ord.userName?.toLowerCase().includes(q) ||
      ord.deliveryAddress?.text?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      {/* Table Header Controls */}
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
              <Package className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
              Live Incoming Orders Feed
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time fulfillment stream. Status updates instantly propagate to the customer mobile app.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Search */}
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by ID, customer, address..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
            />
          </div>

          {/* Quick Sample Order Button */}
          <button
            onClick={handleCreateSampleOrder}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-2xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>+ Simulate Order</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-bold text-slate-400 flex items-center gap-1 mr-2">
          <Filter className="w-3 h-3" /> Status:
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
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>{status}</span>
              <span
                className={`text-[10px] px-1.5 rounded-full ${
                  isActive ? 'bg-sky-700 text-sky-100' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-5">Order Reference</th>
              <th className="py-3.5 px-4">Customer Details</th>
              <th className="py-3.5 px-4">Purifier Items</th>
              <th className="py-3.5 px-4">Total Amount</th>
              <th className="py-3.5 px-4">Delivery Coordinates</th>
              <th className="py-3.5 px-4">Fulfillment Status</th>
              <th className="py-3.5 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                  Connecting to live orders stream...
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto border border-sky-100">
                      <Package className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">No active orders found</h4>
                      <p className="text-xs text-slate-400 mt-1">
                        Place a retail or wholesale order in the mobile app, or click below to simulate an incoming order stream.
                      </p>
                    </div>
                    <button
                      onClick={handleCreateSampleOrder}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Simulate Wholesale Order</span>
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => {
                const isUpdating = updatingId === order.id;
                const itemCount = order.items?.reduce((sum, i) => sum + (i.quantity || 1), 0) || 0;
                const firstItem = order.items?.[0];

                return (
                  <tr
                    key={order.id}
                    className="hover:bg-slate-50/70 transition-colors group"
                  >
                    {/* Order Reference */}
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 group-hover:text-sky-600 transition-colors">
                          #{order.id.slice(-6).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        {order.createdAt?.seconds
                          ? new Date(order.createdAt.seconds * 1000).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : 'Just now'}
                      </span>
                    </td>

                    {/* Customer */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-100 to-sky-200 text-sky-800 font-extrabold flex items-center justify-center text-[10px] shrink-0 border border-sky-300/60">
                          {getInitials(order.userName)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 leading-snug">
                            {order.userName || 'Guest User'}
                          </p>
                          <span
                            className={`inline-block text-[9px] font-black uppercase tracking-wider px-1.5 rounded ${
                              order.userRole === 'dealer'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {order.userRole === 'dealer' ? 'Wholesale Dealer' : 'Customer'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Items */}
                    <td className="py-3.5 px-4">
                      <div className="max-w-[200px]">
                        <p className="font-bold text-slate-800 truncate">
                          {firstItem?.name || 'Water Purifier Unit'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {itemCount} total units {order.items?.length > 1 ? `(${order.items.length} SKUs)` : ''}
                        </p>
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-xs">
                      {formatINR(order.totalAmount)}
                    </td>

                    {/* Address & Coordinates */}
                    <td className="py-3.5 px-4">
                      <div className="max-w-[200px]">
                        <div className="flex items-center gap-1 text-slate-700 font-medium truncate">
                          <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span className="truncate">
                            {order.deliveryAddress?.text || 'Standard Logistics Hub'}
                          </span>
                        </div>
                        {order.deliveryAddress?.lat ? (
                          <span className="text-[10px] font-mono text-slate-400 block mt-0.5">
                            {order.deliveryAddress.lat.toFixed(4)}° N, {order.deliveryAddress.lng.toFixed(4)}° E
                          </span>
                        ) : null}
                      </div>
                    </td>

                    {/* Status Dropdown */}
                    <td className="py-3.5 px-4">
                      <select
                        disabled={isUpdating}
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        className={`text-xs font-bold rounded-lg px-2.5 py-1 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer transition-all border ${
                          order.status === 'Delivered'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : order.status === 'Shipped'
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : order.status === 'Processing'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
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
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-600 hover:text-sky-700 hover:bg-sky-50 border border-slate-200 hover:border-sky-200 transition-all font-bold text-xs cursor-pointer shadow-2xs"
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

      {/* Modal Inspector for Order Details */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Fulfillment Inspector
                </span>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 mt-0.5">
                  Order #{selectedOrder.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              {/* Status and Total */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Status</span>
                  <div className="mt-1">{getStatusBadge(selectedOrder.status)}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Total Paid</span>
                  <p className="text-base font-mono font-black text-slate-900 mt-0.5">
                    {formatINR(selectedOrder.totalAmount)}
                  </p>
                </div>
              </div>

              {/* Line Items */}
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Itemized Manifest
                </span>
                <div className="mt-2 space-y-2">
                  {selectedOrder.items?.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 bg-white"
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
                          <p className="font-bold text-slate-800">{item.name}</p>
                          <span className="text-[11px] text-slate-400 font-mono">
                            Qty: {item.quantity} × {formatINR(item.price)}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono font-bold text-slate-800">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery Address */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  OpenStreetMap Geocoded Delivery Point
                </span>
                <p className="font-semibold text-slate-800 mt-1">
                  {selectedOrder.deliveryAddress?.text}
                </p>
                {selectedOrder.deliveryAddress?.lat && (
                  <p className="text-[11px] font-mono text-slate-400 mt-1">
                    Coordinates: {selectedOrder.deliveryAddress.lat}, {selectedOrder.deliveryAddress.lng}
                  </p>
                )}
              </div>

              {/* Payment Details */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2 text-slate-600">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span className="font-medium">Razorpay Ref:</span>
                </div>
                <span className="font-mono font-bold text-slate-800">
                  {selectedOrder.paymentId || 'pay_test_offline'}
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs cursor-pointer"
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
