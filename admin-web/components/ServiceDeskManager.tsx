'use client';

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc, setDoc, serverTimestamp, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ServiceRequest, ServiceStatus } from '@/lib/types';
import {
  Wrench,
  Search,
  Calendar,
  Phone,
  User,
  CheckCircle2,
  Clock,
  AlertCircle,
  Activity,
  FileText,
  Filter,
  Sparkles,
  Layers,
} from 'lucide-react';

const STATUS_OPTIONS: ServiceStatus[] = [
  'Submitted',
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
];

export default function ServiceDeskManager() {
  const [tickets, setTickets] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'serviceRequests'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ServiceRequest[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as ServiceRequest);
        });

        // Sort descending by createdAt
        list.sort((a, b) => {
          const timeA = a.createdAt?.seconds || (typeof a.createdAt === 'string' ? new Date(a.createdAt).getTime() : 0);
          const timeB = b.createdAt?.seconds || (typeof b.createdAt === 'string' ? new Date(b.createdAt).getTime() : 0);
          return timeB - timeA;
        });

        setTickets(list);
        setLoading(false);
      },
      (err) => {
        console.warn('ServiceDeskManager onSnapshot notice:', err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleStatusChange = async (ticketId: string, newStatus: ServiceStatus) => {
    setUpdatingId(ticketId);
    try {
      await updateDoc(doc(db, 'serviceRequests', ticketId), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err: any) {
      alert('Error updating service request status: ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateSampleTicket = async () => {
    const sampleId = 'SR-' + Math.floor(100000 + Math.random() * 900000);
    const sampleTicket: Partial<ServiceRequest> = {
      userId: 'customer-102',
      userName: 'Suresh Kumar',
      phone: '+91 94440 18293',
      productName: 'Califnco Grand Plus RO+UV Water Purifier',
      issueType: 'Filter Replacement & Periodic Maintenance',
      preferredDate: 'Tomorrow, 10:00 AM - 01:00 PM',
      status: 'Submitted',
      notes: 'Water taste is slightly metallic, membrane TDS indicator reads 320 ppm. Kindly replace sediment and activated carbon filter candles.',
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'serviceRequests', sampleId), sampleTicket);
    } catch (e: any) {
      setTickets((prev) => [{ id: sampleId, ...sampleTicket } as ServiceRequest, ...prev]);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    if (selectedFilter !== 'All' && t.status !== selectedFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = t.userName?.toLowerCase().includes(q);
      const matchPhone = t.phone?.toLowerCase().includes(q);
      const matchProduct = t.productName?.toLowerCase().includes(q);
      const matchIssue = t.issueType?.toLowerCase().includes(q);
      if (!matchName && !matchPhone && !matchProduct && !matchIssue) {
        return false;
      }
    }
    return true;
  });

  const getStatusBadge = (status: ServiceStatus) => {
    switch (status) {
      case 'Submitted':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Submitted
          </span>
        );
      case 'Scheduled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
            <Calendar className="w-3.5 h-3.5 text-sky-600" />
            Scheduled
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Activity className="w-3.5 h-3.5 text-indigo-600" />
            In Progress
          </span>
        );
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Completed
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
            <AlertCircle className="w-3.5 h-3.5 text-slate-500" />
            Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
              <Wrench className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
              Service &amp; Maintenance Operations Desk
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time technician routing, fault diagnostics, and customer appointment scheduling.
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
              placeholder="Search customer, phone, model..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
            />
          </div>

          <button
            onClick={handleCreateSampleTicket}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-2xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>+ Simulate Ticket</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-bold text-slate-400 flex items-center gap-1 mr-2">
          <Filter className="w-3 h-3" /> Filter by:
        </span>
        {['All', ...STATUS_OPTIONS].map((status) => {
          const count =
            status === 'All' ? tickets.length : tickets.filter((t) => t.status === status).length;
          const isActive = selectedFilter === status;
          return (
            <button
              key={status}
              onClick={() => setSelectedFilter(status)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <span>{status}</span>
              <span
                className={`text-[10px] px-1.5 rounded-full ${
                  isActive ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-600 font-semibold'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Ticket Grid */}
      <div className="p-5">
        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            Loading service requests...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="py-12 text-center">
            <div className="max-w-xs mx-auto text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto border border-sky-100">
                <Wrench className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-800">No service requests in queue</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Log a maintenance request in the mobile app, or click below to simulate an incoming customer repair ticket.
                </p>
              </div>
              <button
                onClick={handleCreateSampleTicket}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Simulate Repair Ticket</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredTickets.map((ticket) => {
              const isUpdating = updatingId === ticket.id;

              return (
                <div
                  key={ticket.id}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card hover:border-sky-300 transition-all group"
                >
                  {/* Top Bar: Model & Status */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-100">
                          #{ticket.id.slice(-6).toUpperCase()}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          <Wrench className="w-3 h-3 text-slate-500" />
                          {ticket.issueType || 'General Maintenance'}
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 mt-2 leading-snug">
                        {ticket.productName || 'Califnco RO Water Purifier'}
                      </h3>
                    </div>
                    <div>{getStatusBadge(ticket.status)}</div>
                  </div>

                  {/* Customer & Schedule Details Box */}
                  <div className="mt-4 p-3 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="flex items-center gap-2 font-bold text-slate-900">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {ticket.userName || 'Customer'}
                      </span>
                      <a
                        href={`tel:${ticket.phone}`}
                        className="flex items-center gap-1.5 font-bold text-sky-600 hover:text-sky-700 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {ticket.phone || 'N/A'}
                      </a>
                    </div>

                    <div className="flex items-center gap-2 text-slate-600">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium text-slate-500">Preferred Slot:</span>
                      <span className="font-bold text-slate-800">
                        {ticket.preferredDate || 'Immediate Available Slot'}
                      </span>
                    </div>

                    {ticket.notes && (
                      <div className="flex items-start gap-2 pt-2 border-t border-slate-200/60 text-slate-600">
                        <FileText className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                        <span className="italic leading-relaxed">{ticket.notes}</span>
                      </div>
                    )}
                  </div>

                  {/* Action Controls */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-400">
                      Logged:{' '}
                      {ticket.createdAt?.seconds
                        ? new Date(ticket.createdAt.seconds * 1000).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : 'Recent'}
                    </span>

                    {/* Status Select */}
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                        Status:
                      </label>
                      <select
                        disabled={isUpdating}
                        value={ticket.status}
                        onChange={(e) => handleStatusChange(ticket.id, e.target.value as ServiceStatus)}
                        className="text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer disabled:opacity-50"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
