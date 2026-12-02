'use client';

import React, { useState, useEffect, useRef } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ServiceRequest, ServiceStatus } from '@/lib/types';
import { AdminToastType } from './Toast';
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
  'Open',
  'Submitted',
  'Scheduled',
  'In Progress',
  'Completed',
  'Resolved',
  'Cancelled',
];

interface ServiceDeskManagerProps {
  tickets: ServiceRequest[];
  loading: boolean;
  externalSearchQuery?: string;
  focusedTicketId?: string | null;
  onClearFocusedTicket?: () => void;
  onNotify?: (type: AdminToastType, title: string, message?: string) => void;
}

export default function ServiceDeskManager({
  tickets,
  loading,
  externalSearchQuery = '',
  focusedTicketId = null,
  onClearFocusedTicket,
  onNotify,
}: ServiceDeskManagerProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [optimisticStatuses, setOptimisticStatuses] = useState<Record<string, ServiceStatus>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusedTicketId) return;
    const match = tickets.find((t) => t.id === focusedTicketId);
    if (match) {
      setSelectedFilter('All');
      setCurrentPage(1);
      setSearchQuery(match.id.slice(-6).toUpperCase());
      onClearFocusedTicket?.();
    }
  }, [focusedTicketId, tickets, onClearFocusedTicket]);

  const effectiveQuery = (searchQuery || externalSearchQuery).toLowerCase().trim();

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFilter, effectiveQuery, pageSize]);

  const getTicketStatus = (ticket: ServiceRequest): ServiceStatus =>
    optimisticStatuses[ticket.id] ?? ticket.status;

  const handleStatusChange = async (ticket: ServiceRequest, newStatus: ServiceStatus) => {
    const ticketId = ticket.id;
    const collectionName = ticket._collection || 'serviceRequests';
    setUpdatingId(ticketId);
    setOptimisticStatuses((prev) => ({ ...prev, [ticketId]: newStatus }));

    try {
      await updateDoc(doc(db, collectionName, ticketId), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      onNotify?.(
        'success',
        'Ticket Status Updated',
        `Service ticket #${ticketId.slice(-6).toUpperCase()} set to ${newStatus}.`
      );
    } catch (err: any) {
      setOptimisticStatuses((prev) => {
        const copy = { ...prev };
        delete copy[ticketId];
        return copy;
      });
      onNotify?.('error', 'Update Failed', err?.message || 'Unable to update service ticket.');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    const activeStatus = getTicketStatus(t);
    if (selectedFilter !== 'All' && activeStatus !== selectedFilter) return false;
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
    tableScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageSizeChange = (size: PageSizeOption) => {
    setPageSize(size);
    setCurrentPage(1);
    tableScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getStatusBadge = (status: ServiceStatus) => {
    switch (status) {
      case 'Submitted':
      case 'Open':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F5EFE0] text-[#8C7440] border border-[#E4D6B6]">
            <Clock className="w-3.5 h-3.5 text-[#C1A66B]" />
            {status}
          </span>
        );
      case 'Scheduled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E6ECEE] text-[#44636C] border border-[#CBD8DC]">
            <Calendar className="w-3.5 h-3.5 text-[#668B83]" />
            Scheduled
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E5ECE9] text-[#4E7068] border border-[#C6D6D1]">
            <Activity className="w-3.5 h-3.5 text-[#668B83]" />
            In Progress
          </span>
        );
      case 'Completed':
      case 'Resolved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E3ECE9] text-[#3F635B] border border-[#C5D8D2]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#53746D]" />
            {status}
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F7E8E8] text-[#9B4242] border border-[#E8C8C8]">
            <AlertCircle className="w-3.5 h-3.5 text-[#9B4242]" />
            Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div ref={scrollRef} className="bg-[#EAEDE6] rounded-2xl border border-[#DCDFD6] shadow-card">
      <div className="p-4 sm:p-5 border-b border-[#DCDFD6] rounded-t-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E3ECE9] text-[#53746D] flex items-center justify-center border border-[#C5D8D2]">
              <Wrench className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#1F2724] tracking-tight">
              Service &amp; Maintenance Requests
            </h2>
          </div>
          <p className="text-xs text-[#5E6B65] mt-1">
            Schedule certified technician visits, track filter replacements, and resolve repair requests.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-[#7C8882] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer, phone, model..."
              className="w-full h-9 pl-8 pr-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs text-[#1F2724] placeholder:text-[#7C8882] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] transition-all"
            />
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-2.5 bg-[#F4F5F0]/70 border-b border-[#DCDFD6] flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-[#5E6B65] flex items-center gap-1.5 mr-1">
          <Filter className="w-3.5 h-3.5" /> Status:
        </span>
        {['All', 'Open', 'Submitted', 'Scheduled', 'In Progress', 'Completed', 'Resolved', 'Cancelled'].map(
          (status) => {
            const count =
              status === 'All'
                ? tickets.length
                : tickets.filter((t) => getTicketStatus(t) === status).length;
            if (status !== 'All' && count === 0) return null;
            const isActive = selectedFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setSelectedFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#668B83] text-white shadow-card'
                    : 'bg-[#F4F5F0] text-[#55625D] border border-[#D4D9CE] hover:bg-white'
                }`}
              >
                <span>{status}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    isActive ? 'bg-white/20 text-white' : 'bg-[#EAEDE6] text-[#55625D]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          }
        )}
      </div>

      <div
        ref={tableScrollRef}
        className="w-full max-h-[calc(100vh-280px)] overflow-y-auto overflow-x-auto bg-white/70"
      >
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] shadow-[0_1px_0_0_#D5DBD2,0_2px_6px_-2px_rgba(31,39,36,0.08)]">
            <tr className="text-[11px] font-bold uppercase tracking-wider text-[#5E6B65]">
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6">Ticket &amp; Unit</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Customer Contact</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Issue &amp; Notes</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Preferred Slot</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Status</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6 text-right">Update Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7DF] text-[#1F2724] font-medium">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#7C8882] text-xs">
                  Loading service requests...
                </td>
              </tr>
            ) : paginatedTickets.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#E3ECE9] text-[#53746D] flex items-center justify-center mx-auto border border-[#C5D8D2]">
                      <Wrench className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#1F2724]">
                        No service requests in queue
                      </h4>
                      <p className="text-xs text-[#7C8882] mt-1">
                        Maintenance visits booked by customers will appear here automatically.
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedTickets.map((ticket) => {
                const isUpdating = updatingId === ticket.id;
                const activeStatus = getTicketStatus(ticket);

                return (
                  <tr key={ticket.id} className="hover:bg-[#F4F5F0]/80 transition-colors">
                    <td className="py-4 px-5 sm:px-6">
                      <span className="font-bold text-[#53746D] tabular-nums">
                        #{ticket.id.slice(-6).toUpperCase()}
                      </span>
                      <p className="font-semibold text-[#1F2724] mt-0.5 leading-snug">
                        {ticket.productName || 'Califnco RO Water Purifier'}
                      </p>
                      <span className="text-[11px] text-[#7C8882] block mt-0.5 tabular-nums">
                        {ticket.createdAt?.seconds
                          ? new Date(ticket.createdAt.seconds * 1000).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : ticket.createdAt
                            ? new Date(ticket.createdAt).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            : 'Recent'}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5 font-semibold text-[#1F2724]">
                        <User className="w-3.5 h-3.5 text-[#7C8882] shrink-0" />
                        <span>{ticket.userName || 'Customer'}</span>
                      </div>
                      <a
                        href={`tel:${ticket.phone}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#668B83] hover:underline tabular-nums mt-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{ticket.phone || 'N/A'}</span>
                      </a>
                    </td>
                    <td className="py-4 px-4">
                      <div className="max-w-[240px]">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EAEDE6] text-[#1F2724] border border-[#D4D9CE]">
                          <Wrench className="w-3 h-3 text-[#668B83]" />
                          {ticket.issueType || 'General Maintenance'}
                        </span>
                        {ticket.notes && (
                          <p className="text-[11px] text-[#5E6B65] mt-1 line-clamp-2 leading-relaxed">
                            {ticket.notes}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5 text-[#1F2724] font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-[#7C8882] shrink-0" />
                        <span>{ticket.preferredDate || 'Immediate Slot'}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">{getStatusBadge(activeStatus)}</td>
                    <td className="py-4 px-5 sm:px-6 text-right">
                      <select
                        disabled={isUpdating}
                        value={activeStatus}
                        onChange={(e) =>
                          handleStatusChange(ticket, e.target.value as ServiceStatus)
                        }
                        aria-label={`Update status for ticket ${ticket.id}`}
                        className="text-xs font-semibold bg-[#F4F5F0] border border-[#D4D9CE] rounded-lg px-2.5 py-1.5 text-[#1F2724] focus:outline-none focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] cursor-pointer disabled:opacity-50"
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
