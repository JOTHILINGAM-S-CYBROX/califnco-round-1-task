'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, User } from '@/lib/types';
import { AdminToastType } from './Toast';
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
  User as UserIcon,
} from 'lucide-react';

interface CustomersManagerProps {
  users: User[];
  orders: Order[];
  loading: boolean;
  externalSearchQuery?: string;
  focusedUserId?: string | null;
  onClearFocusedUser?: () => void;
  onNotify?: (type: AdminToastType, title: string, message?: string) => void;
}

type AccountFilter = 'All' | 'Customers' | 'Wholesale Dealers' | 'Pending B2B';

export default function CustomersManager({
  users,
  orders,
  loading,
  externalSearchQuery = '',
  focusedUserId = null,
  onClearFocusedUser,
  onNotify,
}: CustomersManagerProps) {
  const [filter, setFilter] = useState<AccountFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [optimisticApprovals, setOptimisticApprovals] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

  const accountList = useMemo(
    () => users.filter((u) => u.role !== 'admin'),
    [users]
  );

  useEffect(() => {
    if (!focusedUserId) return;
    const match = accountList.find((u) => u.uid === focusedUserId);
    if (match) {
      setFilter('All');
      setCurrentPage(1);
      setSearchQuery(match.name || match.email || '');
      onClearFocusedUser?.();
    }
  }, [focusedUserId, accountList, onClearFocusedUser]);

  const effectiveQuery = (searchQuery || externalSearchQuery).toLowerCase().trim();

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, effectiveQuery, pageSize]);

  // Aggregate order count & spend per user from live orders
  const spendByUid = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    orders.forEach((o) => {
      if (!o.userId) return;
      const prev = map.get(o.userId) || { count: 0, total: 0 };
      prev.count += 1;
      if (o.status !== 'Cancelled') {
        prev.total += Number(o.totalAmount || 0);
      }
      map.set(o.userId, prev);
    });
    return map;
  }, [orders]);

  const getEffectiveApproved = (u: User) =>
    optimisticApprovals[u.uid] !== undefined
      ? optimisticApprovals[u.uid]
      : Boolean(u.isApproved);

  const handleToggleApproval = async (account: User, approveState: boolean) => {
    const uid = account.uid;
    setUpdatingUid(uid);
    setOptimisticApprovals((prev) => ({ ...prev, [uid]: approveState }));

    try {
      await updateDoc(doc(db, 'users', uid), {
        isApproved: approveState,
        updatedAt: serverTimestamp(),
      });
      onNotify?.(
        'success',
        approveState ? 'Wholesale Partner Approved' : 'Wholesale Access Revoked',
        `${account.name || account.email} ${approveState ? 'now has B2B pricing unlocked.' : 'returned to pending review.'}`
      );
    } catch (err: any) {
      setOptimisticApprovals((prev) => {
        const copy = { ...prev };
        delete copy[uid];
        return copy;
      });
      onNotify?.('error', 'Approval Update Failed', err?.message || 'Unable to update dealer status.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const filteredAccounts = accountList.filter((u) => {
    const isDealer = u.role === 'dealer';
    const approved = getEffectiveApproved(u);

    if (filter === 'Customers' && isDealer) return false;
    if (filter === 'Wholesale Dealers' && !isDealer) return false;
    if (filter === 'Pending B2B' && (!isDealer || approved)) return false;

    if (effectiveQuery) {
      return (
        u.name?.toLowerCase().includes(effectiveQuery) ||
        u.email?.toLowerCase().includes(effectiveQuery) ||
        u.phone?.toLowerCase().includes(effectiveQuery) ||
        u.uid?.toLowerCase().includes(effectiveQuery)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAccounts = filteredAccounts.slice(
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

  const customersCount = accountList.filter((u) => u.role === 'customer').length;
  const dealersCount = accountList.filter((u) => u.role === 'dealer').length;
  const pendingB2BCount = accountList.filter(
    (u) => u.role === 'dealer' && !getEffectiveApproved(u)
  ).length;

  const formatINR = (val: number) => '₹' + Math.round(val || 0).toLocaleString('en-IN');

  return (
    <div ref={scrollRef} className="bg-[#EAEDE6] rounded-2xl border border-[#DCDFD6] shadow-card">
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-[#DCDFD6] rounded-t-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E3ECE9] text-[#53746D] flex items-center justify-center border border-[#C5D8D2]">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#1F2724] tracking-tight">
              Customers &amp; Wholesale Partners
            </h2>
          </div>
          <p className="text-xs text-[#5E6B65] mt-1">
            Manage retail customer order activity and approve wholesale dealer accounts in real time.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-[#7C8882] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, phone..."
              className="w-full h-9 pl-8 pr-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs text-[#1F2724] placeholder:text-[#7C8882] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] transition-all"
            />
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F4F5F0]/70 border-b border-[#DCDFD6] flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-[#5E6B65] flex items-center gap-1.5 mr-1">
          <Filter className="w-3.5 h-3.5" /> Segment:
        </span>
        {(
          [
            { key: 'All', count: accountList.length },
            { key: 'Customers', count: customersCount },
            { key: 'Wholesale Dealers', count: dealersCount },
            { key: 'Pending B2B', count: pendingB2BCount },
          ] as Array<{ key: AccountFilter; count: number }>
        ).map((tab) => {
          const isActive = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#668B83] text-white shadow-card'
                  : 'bg-[#F4F5F0] text-[#55625D] border border-[#D4D9CE] hover:bg-white'
              }`}
            >
              <span>{tab.key}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                  isActive ? 'bg-white/20 text-white' : 'bg-[#EAEDE6] text-[#55625D]'
                }`}
              >
                {tab.count}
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
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6">Account</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Role &amp; Status</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Contact</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Orders &amp; Spend</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7DF] text-[#1F2724] font-medium">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#7C8882] text-xs">
                  Loading accounts...
                </td>
              </tr>
            ) : paginatedAccounts.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-2">
                    <div className="w-11 h-11 rounded-2xl bg-[#E3ECE9] text-[#53746D] flex items-center justify-center mx-auto border border-[#C5D8D2]">
                      <Users className="w-5 h-5" />
                    </div>
                    <h4 className="text-sm font-bold text-[#1F2724]">No matching accounts</h4>
                    <p className="text-xs text-[#7C8882]">
                      Registered customers and wholesale dealer applications will appear here.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedAccounts.map((account) => {
                const isDealer = account.role === 'dealer';
                const isApproved = getEffectiveApproved(account);
                const isUpdating = updatingUid === account.uid;
                const spend = spendByUid.get(account.uid) || { count: 0, total: 0 };

                return (
                  <tr key={account.uid} className="hover:bg-[#F4F5F0]/80 transition-colors">
                    <td className="py-4 px-5 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            isDealer
                              ? isApproved
                                ? 'bg-[#E3ECE9] text-[#3F635B] border-[#C5D8D2]'
                                : 'bg-[#F5EFE0] text-[#8C7440] border-[#E4D6B6]'
                              : 'bg-[#F4F5F0] text-[#55625D] border-[#D4D9CE]'
                          }`}
                        >
                          {isDealer ? (
                            <Building2 className="w-4 h-4" />
                          ) : (
                            <UserIcon className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#1F2724] leading-snug truncate">
                            {account.name || 'Califnco User'}
                          </p>
                          <p className="text-[11px] text-[#7C8882] mt-0.5 tabular-nums">
                            ID: {account.uid.slice(0, 12)}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      {!isDealer ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#55625D] bg-[#EAEDE6] px-2.5 py-1 rounded-full border border-[#D4D9CE]">
                          Retail Customer
                        </span>
                      ) : isApproved ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3F635B] bg-[#E3ECE9] px-2.5 py-1 rounded-full border border-[#C5D8D2]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified B2B
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C7440] bg-[#F5EFE0] px-2.5 py-1 rounded-full border border-[#E4D6B6]">
                          <Clock className="w-3.5 h-3.5" /> Pending B2B
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-[#1F2724]">
                          <Mail className="w-3.5 h-3.5 text-[#7C8882] shrink-0" />
                          <span className="truncate max-w-[200px]">{account.email || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[#53746D] font-semibold tabular-nums">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{account.phone || 'Not provided'}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 tabular-nums">
                      <p className="font-bold text-[#1F2724]">{formatINR(spend.total)}</p>
                      <p className="text-[11px] text-[#5E6B65]">
                        {spend.count} {spend.count === 1 ? 'order' : 'orders'}
                      </p>
                    </td>

                    <td className="py-4 px-5 sm:px-6 text-right">
                      {!isDealer ? (
                        <span className="text-[11px] text-[#7C8882] font-medium">
                          Active Retail
                        </span>
                      ) : isApproved ? (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(account, false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#9B4242] bg-[#F7E8E8] hover:bg-[#F1D8D8] border border-[#E8C8C8] transition-all disabled:opacity-50 cursor-pointer"
                        >
                          Revoke B2B
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(account, true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#668B83] hover:bg-[#53746D] transition-all disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isUpdating ? 'Approving...' : 'Approve B2B'}</span>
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
        totalItems={filteredAccounts.length}
        currentPage={safePage}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
}
