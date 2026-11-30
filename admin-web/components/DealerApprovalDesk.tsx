'use client';

import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { User } from '@/lib/types';
import { Users, CheckCircle2, XCircle, Clock, ShieldAlert, Building2, Phone, Mail } from 'lucide-react';

export default function DealerApprovalDesk() {
  const [dealers, setDealers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved'>('All');
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'users'), where('role', '==', 'dealer'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: User[] = [];
        snapshot.forEach((doc) => {
          list.push({ uid: doc.id, ...doc.data() } as User);
        });
        setDealers(list);
        setLoading(false);
      },
      (err) => {
        console.warn('DealerApprovalDesk onSnapshot notice:', err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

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
    if (filter === 'Pending') return !d.isApproved;
    if (filter === 'Approved') return Boolean(d.isApproved);
    return true;
  });

  const pendingCount = dealers.filter((d) => !d.isApproved).length;
  const approvedCount = dealers.filter((d) => d.isApproved).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-600" />
            Wholesale Dealer Verification Desk
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Vet and activate B2B dealer accounts. Approvals instantly unlock wholesale catalog rates in the mobile app.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filter === 'All'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Dealers ({dealers.length})
          </button>
          <button
            onClick={() => setFilter('Pending')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filter === 'Pending'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <span>Pending Review</span>
            <span className={`text-[10px] px-1.5 rounded-full ${filter === 'Pending' ? 'bg-amber-700 text-white' : 'bg-amber-200 text-amber-800'}`}>
              {pendingCount}
            </span>
          </button>
          <button
            onClick={() => setFilter('Approved')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filter === 'Approved'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            Verified ({approvedCount})
          </button>
        </div>
      </div>

      {/* Dealers List */}
      <div className="p-5">
        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            Loading wholesale dealer registrations...
          </div>
        ) : filteredDealers.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No dealers found in this category.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDealers.map((dealer) => {
              const isApproved = Boolean(dealer.isApproved);
              const isUpdating = updatingUid === dealer.uid;

              return (
                <div
                  key={dealer.uid}
                  className={`rounded-xl p-4 border transition-all ${
                    isApproved
                      ? 'bg-white border-slate-200 shadow-xs'
                      : 'bg-amber-50/40 border-amber-200 shadow-xs ring-1 ring-amber-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900">
                          {dealer.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-0.5">
                          {isApproved ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" /> VERIFIED WHOLESALE
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                              <Clock className="w-3 h-3" /> PENDING VERIFICATION
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="mt-3.5 space-y-1.5 text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{dealer.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{dealer.phone || 'Phone not provided'}</span>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 font-mono">
                      UID: {dealer.uid.substring(0, 10)}...
                    </span>

                    <div className="flex items-center gap-2">
                      {isApproved ? (
                        <button
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(dealer.uid, false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          Revoke Wholesale Access
                        </button>
                      ) : (
                        <button
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(dealer.uid, true)}
                          className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                        >
                          {isUpdating ? 'Approving...' : '✓ Approve Dealer'}
                        </button>
                      )}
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
