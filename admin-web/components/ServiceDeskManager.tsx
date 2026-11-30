'use client';

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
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
} from 'lucide-react';

const STATUS_OPTIONS: ServiceStatus[] = ['Submitted', 'Scheduled', 'In Progress', 'Completed', 'Cancelled'];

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

        // Sort descending by createdAt or id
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

  const filteredTickets = tickets.filter((t) => {
    if (selectedFilter !== 'All' && t.status !== selectedFilter) {
      return false;
    }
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
            <Clock className="w-3.5 h-3.5" />
            Submitted
          </span>
        );
      case 'Scheduled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
            <Calendar className="w-3.5 h-3.5" />
            Scheduled
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Activity className="w-3.5 h-3.5" />
            In Progress
          </span>
        );
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Completed
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
            <AlertCircle className="w-3.5 h-3.5" />
            Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  const getIssueBadge = (issue: string) => {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
        <Wrench className="w-3 h-3 text-slate-500" />
        {issue || 'General Service'}
      </span>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      {/* Header & Controls */}
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Wrench className="w-5 h-5 text-sky-600" />
            Service & Maintenance Operations Desk
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time technician dispatch, maintenance tickets, and service status tracking.
          </p>
        </div>

        {/* Search */}
        <div className="w-full md:w-72 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customer, phone, model..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5 mr-2">
          <Filter className="w-3.5 h-3.5" /> Filter by:
        </span>
        {['All', ...STATUS_OPTIONS].map((status) => {
          const count = status === 'All' ? tickets.length : tickets.filter((t) => t.status === status).length;
          const isActive = selectedFilter === status;
          return (
            <button
              key={status}
              onClick={() => setSelectedFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <span>{status}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Ticket List */}
      <div className="p-5">
        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            Loading service requests...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No service requests found matching your filter criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredTickets.map((ticket) => {
              const isUpdating = updatingId === ticket.id;

              return (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-sky-200 transition-all"
                >
                  {/* Top Bar: Model & Status */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded border border-sky-100">
                          #{ticket.id.slice(-6).toUpperCase()}
                        </span>
                        {getIssueBadge(ticket.issueType)}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-2">
                        {ticket.productName || 'Califnco Water Purifier'}
                      </h3>
                    </div>
                    <div>{getStatusBadge(ticket.status)}</div>
                  </div>

                  {/* Customer & Schedule Details */}
                  <div className="mt-4 p-3 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="flex items-center gap-2 font-medium">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {ticket.userName || 'Valued Customer'}
                      </span>
                      <a
                        href={`tel:${ticket.phone}`}
                        className="flex items-center gap-1.5 font-bold text-sky-600 hover:text-sky-700"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {ticket.phone || 'N/A'}
                      </a>
                    </div>

                    <div className="flex items-center gap-2 text-slate-600">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium">Preferred Slot:</span>
                      <span className="font-bold text-slate-800">{ticket.preferredDate || 'Earliest Available'}</span>
                    </div>

                    {ticket.notes && (
                      <div className="flex items-start gap-2 pt-1.5 border-t border-slate-200/60 text-slate-600">
                        <FileText className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                        <span className="italic">{ticket.notes}</span>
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

                    {/* Quick status transition */}
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                        Update Status:
                      </label>
                      <select
                        disabled={isUpdating}
                        value={ticket.status}
                        onChange={(e) => handleStatusChange(ticket.id, e.target.value as ServiceStatus)}
                        className="text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer disabled:opacity-50"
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
