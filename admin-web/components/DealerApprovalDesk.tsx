'use client';

import React, { useState, useEffect, useRef } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { User } from '@/lib/types';
import TablePagination, { PageSizeOption } from './TablePagination';
import {
  Users,
  CheckCircle2,
  Clock,
  Building2,
  Phone,
  Mail,
  Search,
  Filter,
  Check,
} from 'lucide-react';

interface DealerApprovalDeskProps {
  dealers: User[];
  loading: boolean;
  externalSearchQuery?: string;
  focusedDealerId?: string | null;
}

export default function DealerApprovalDesk({
  dealers,
  loading,
  externalSearchQuery = '',
  focusedDealerId = null,
}: DealerApprovalDeskProps) {
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusedDealerId) return;
    const match = dealers.find((d) => d.uid === focusedDealerId);
    if (match) {
      setFilter('All');
      setCurrentPage(1);
      setSearchQuery(match.name || match.email || '');
    }
  }, [focusedDealerId, dealers]);

  const effectiveQuery = (searchQuery || externalSearchQuery).toLowerCase().trim();

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, effectiveQuery, pageSize]);

  const handleToggleApproval = async (uid: string, approveState: boolean) => {
    setUpdatingUid(uid);
    try {
      await updateDoc(doc(db, 'users', uid), {
        isApproved: approveState,
        updatedAt: serverTimestamp(),
      });
    } catch (err: any) {
      alert('Error updating dealer approval: ' + err.message);
    } finally {
      setUpdatingUid(null);
    }
  };

  const filteredDealers = dealers.filter((d) => {
    if (filter === 'Pending' && d.isApproved) return false;
    if (filter === 'Approved' && !d.isApproved) return false;
    if (effectiveQuery) {
      return (
        d.name?.toLowerCase().includes(effectiveQuery) ||
        d.email?.toLowerCase().includes(effectiveQuery) ||
        d.phone?.toLowerCase().includes(effectiveQuery) ||
        d.uid?.toLowerCase().includes(effectiveQuery)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredDealers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedDealers = filteredDealers.slice(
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

  const pendingCount = dealers.filter((d) => !d.isApproved).length;
  const approvedCount = dealers.filter((d) => d.isApproved).length;

  return (
    <div ref={scrollRef} className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-slate-100 rounded-t-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center border border-sky-100">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Wholesale Partner Verification Desk
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Vet B2B distributor applications. Approval instantly unlocks wholesale bulk rates and minimum order quantities in the mobile app.
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search partner, email, phone..."
              className="w-full h-9 pl-8 pr-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-[#0284C7] transition-all"
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mr-1">
          <Filter className="w-3.5 h-3.5" /> Filter:
        </span>
        <button
          type="button"
          onClick={() => setFilter('All')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums ${
            filter === 'All'
              ? 'bg-[#0284C7] text-white shadow-card'
              : 'bg-white text-slate-600 border border-[#E2E8F0] hover:bg-slate-100'
          }`}
        >
          All Partners ({dealers.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('Pending')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            filter === 'Pending'
              ? 'bg-amber-600 text-white shadow-card'
              : 'bg-white text-amber-700 border border-amber-200 hover:bg-amber-50'
          }`}
        >
          <span>Pending Review</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
              filter === 'Pending' ? 'bg-amber-700 text-white' : 'bg-amber-100 text-amber-900 font-semibold'
            }`}
          >
            {pendingCount}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setFilter('Approved')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums ${
            filter === 'Approved'
              ? 'bg-emerald-600 text-white shadow-card'
              : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
          }`}
        >
          Verified Partners ({approvedCount})
        </button>
      </div>

      {/* Wholesale Dealers Table (sticky thead attaches directly beneath fixed top navbar) */}
      <div className="w-full">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 shadow-card">
            <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-5 sm:px-6 bg-slate-50">Partner &amp; Business</th>
              <th className="py-3.5 px-4 bg-slate-50">Email Address</th>
              <th className="py-3.5 px-4 bg-slate-50">Phone Number</th>
              <th className="py-3.5 px-4 bg-slate-50">Verification Status</th>
              <th className="py-3.5 px-5 sm:px-6 text-right bg-slate-50">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-slate-400 text-xs">
                  Loading wholesale partner accounts...
                </td>
              </tr>
            ) : paginatedDealers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-100">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">No partner registrations found</h4>
                      <p className="text-xs text-slate-400 mt-1">
                        New wholesale dealer applications submitted through the mobile app will appear here in real time.
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedDealers.map((dealer) => {
                const isApproved = Boolean(dealer.isApproved);
                const isUpdating = updatingUid === dealer.uid;
                const isFocused = focusedDealerId === dealer.uid;

                return (
                  <tr
                    key={dealer.uid}
                    className={`transition-colors ${
                      isFocused ? 'bg-sky-50/70' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-4 px-5 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                            isApproved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 leading-snug">
                            {dealer.name}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                            ID: {dealer.uid.slice(0, 12)}...
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[220px]">{dealer.email}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <a
                        href={`tel:${dealer.phone}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] hover:underline tabular-nums"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{dealer.phone || 'Not registered'}</span>
                      </a>
                    </td>
                    <td className="py-4 px-4">
                      {isApproved ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Verified Wholesale
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                          <Clock className="w-3.5 h-3.5 text-amber-600" /> Pending Review
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5 sm:px-6 text-right">
                      {isApproved ? (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(dealer.uid, false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-all disabled:opacity-50 cursor-pointer"
                        >
                          Revoke Access
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(dealer.uid, true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-all disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isUpdating ? 'Approving...' : 'Approve Partner'}</span>
                        </button>
                      )}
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
        totalItems={filteredDealers.length}
        currentPage={safePage}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
}
