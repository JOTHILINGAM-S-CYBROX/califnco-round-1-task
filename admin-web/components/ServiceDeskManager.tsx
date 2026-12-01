'use client';

import React, { useState, useEffect, useRef } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ServiceRequest, ServiceStatus } from '@/lib/types';
import TablePagination, { PageSizeOption } from './TablePagination';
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
  Filter,
} from 'lucide-react';

const STATUS_OPTIONS: ServiceStatus[] = [
  'Submitted',
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
];

interface ServiceDeskManagerProps {
  tickets: ServiceRequest[];
  loading: boolean;
  externalSearchQuery?: string;
  focusedTicketId?: string | null;
}

export default function ServiceDeskManager({
  tickets,
  loading,
  externalSearchQuery = '',
  focusedTicketId = null,
}: ServiceDeskManagerProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusedTicketId) return;
    const match = tickets.find((t) => t.id === focusedTicketId);
    if (match) {
      setSelectedFilter('All');
      setCurrentPage(1);
      setSearchQuery(match.id.slice(-6).toUpperCase());
    }
  }, [focusedTicketId, tickets]);

  const effectiveQuery = (searchQuery || externalSearchQuery).toLowerCase().trim();

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFilter, effectiveQuery, pageSize]);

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
    if (selectedFilter !== 'All' && t.status !== selectedFilter) return false;
    if (effectiveQuery) {
      const matchId = t.id?.toLowerCase().includes(effectiveQuery);
      const matchName = t.userName?.toLowerCase().includes(effectiveQuery);
      const matchPhone = t.phone?.toLowerCase().includes(effectiveQuery);
      const matchProduct = t.productName?.toLowerCase().includes(effectiveQuery);
      const matchIssue = t.issueType?.toLowerCase().includes(effectiveQuery);
      if (!matchId && !matchName && !matchPhone && !matchProduct && !matchIssue) {
        return false;
      }
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTickets = filteredTickets.slice(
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

  const getStatusBadge = (status: ServiceStatus) => {
    switch (status) {
      case 'Submitted':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Submitted
          </span>
        );
      case 'Scheduled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284C7] border border-sky-200">
            <Calendar className="w-3.5 h-3.5 text-[#0284C7]" />
            Scheduled
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Activity className="w-3.5 h-3.5 text-indigo-600" />
            In Progress
          </span>
        );
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Completed
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <AlertCircle className="w-3.5 h-3.5 text-slate-500" />
            Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div ref={scrollRef} className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-slate-100 rounded-t-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center border border-sky-100">
              <Wrench className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Service &amp; Maintenance Operations Desk
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time technician routing, fault diagnostics, and customer appointment scheduling.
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
              placeholder="Search customer, phone, model..."
              className="w-full h-9 pl-8 pr-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-[#0284C7] transition-all"
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mr-1">
          <Filter className="w-3.5 h-3.5" /> Filter by:
        </span>
        {['All', ...STATUS_OPTIONS].map((status) => {
          const count =
            status === 'All' ? tickets.length : tickets.filter((t) => t.status === status).length;
          const isActive = selectedFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setSelectedFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#0284C7] text-white shadow-card'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-[#E2E8F0]'
              }`}
            >
              <span>{status}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                  isActive ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Service Desk Table (sticky thead attaches directly beneath fixed top navbar) */}
      <div className="w-full">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 shadow-card">
            <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-5 sm:px-6 bg-slate-50">Ticket &amp; Unit</th>
              <th className="py-3.5 px-4 bg-slate-50">Customer Contact</th>
              <th className="py-3.5 px-4 bg-slate-50">Issue &amp; Notes</th>
              <th className="py-3.5 px-4 bg-slate-50">Preferred Slot</th>
              <th className="py-3.5 px-4 bg-slate-50">Status</th>
              <th className="py-3.5 px-5 sm:px-6 text-right bg-slate-50">Update Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                  Loading service requests...
                </td>
              </tr>
            ) : paginatedTickets.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#0284C7] flex items-center justify-center mx-auto border border-sky-100">
                      <Wrench className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">No service requests in queue</h4>
                      <p className="text-xs text-slate-400 mt-1">
                        Maintenance requests booked by customers in the mobile app will appear here automatically.
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedTickets.map((ticket) => {
                const isUpdating = updatingId === ticket.id;
                const isFocused = focusedTicketId === ticket.id;

                return (
                  <tr
                    key={ticket.id}
                    className={`transition-colors ${
                      isFocused ? 'bg-sky-50/70' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-4 px-5 sm:px-6">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#0284C7] tabular-nums">
                          #{ticket.id.slice(-6).toUpperCase()}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900 mt-0.5 leading-snug">
                        {ticket.productName || 'Califnco RO Water Purifier'}
                      </p>
                      <span className="text-[11px] text-slate-400 block mt-0.5 tabular-nums">
                        {ticket.createdAt?.seconds
                          ? new Date(ticket.createdAt.seconds * 1000).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : 'Recent'}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{ticket.userName || 'Customer'}</span>
                      </div>
                      <a
                        href={`tel:${ticket.phone}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] hover:underline tabular-nums mt-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{ticket.phone || 'N/A'}</span>
                      </a>
                    </td>
                    <td className="py-4 px-4">
                      <div className="max-w-[240px]">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-[#E2E8F0]">
                          <Wrench className="w-3 h-3 text-slate-500" />
                          {ticket.issueType || 'General Maintenance'}
                        </span>
                        {ticket.notes && (
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {ticket.notes}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{ticket.preferredDate || 'Immediate Slot'}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">{getStatusBadge(ticket.status)}</td>
                    <td className="py-4 px-5 sm:px-6 text-right">
                      <select
                        disabled={isUpdating}
                        value={ticket.status}
                        onChange={(e) => handleStatusChange(ticket.id, e.target.value as ServiceStatus)}
                        aria-label={`Update status for ticket ${ticket.id}`}
                        className="text-xs font-semibold bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-[#0284C7] cursor-pointer disabled:opacity-50"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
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
        totalItems={filteredTickets.length}
        currentPage={safePage}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
}
