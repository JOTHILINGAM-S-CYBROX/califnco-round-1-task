'use client';

import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { User } from '@/lib/types';
import {
  Users,
  CheckCircle2,
  Clock,
  Building2,
  Phone,
  Mail,
  ShieldCheck,
  Sparkles,
  Search,
  Filter,
  Check,
  X,
} from 'lucide-react';

export default function DealerApprovalDesk() {
  const [dealers, setDealers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved'>('All');
  const [searchQuery, setSearchQuery] = useState('');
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

  const handleCreateSampleDealer = async () => {
    const mockUid = 'dealer_' + Math.random().toString(36).substring(2, 9);
    const mockDealer: User = {
      uid: mockUid,
      name: 'AquaTech Water Solutions Pvt Ltd',
      email: 'partners@aquatechwater.in',
      phone: '+91 98401 22345',
      role: 'dealer',
      isApproved: false,
      referralCode: 'AQUA88',
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'users', mockUid), mockDealer);
    } catch (e: any) {
      setDealers((prev) => [mockDealer, ...prev]);
    }
  };

  const filteredDealers = dealers.filter((d) => {
    if (filter === 'Pending' && d.isApproved) return false;
    if (filter === 'Approved' && !d.isApproved) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        d.name?.toLowerCase().includes(q) ||
        d.email?.toLowerCase().includes(q) ||
        d.phone?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pendingCount = dealers.filter((d) => !d.isApproved).length;
  const approvedCount = dealers.filter((d) => d.isApproved).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
              Wholesale Partner Verification Desk
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Vet B2B distributor applications. Approval instantly unlocks wholesale bulk rates and minimum order quantities in the mobile app.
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
              placeholder="Search partner, email, phone..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
            />
          </div>

          <button
            onClick={handleCreateSampleDealer}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-2xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>+ Simulate Application</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-bold text-slate-400 flex items-center gap-1 mr-2">
          <Filter className="w-3 h-3" /> Filter:
        </span>
        <button
          onClick={() => setFilter('All')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            filter === 'All'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          All Partners ({dealers.length})
        </button>
        <button
          onClick={() => setFilter('Pending')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            filter === 'Pending'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-amber-700 border border-amber-300 hover:bg-amber-50'
          }`}
        >
          <span>Pending Review</span>
          <span
            className={`text-[10px] px-1.5 rounded-full ${
              filter === 'Pending' ? 'bg-amber-700 text-white' : 'bg-amber-100 text-amber-900 font-bold'
            }`}
          >
            {pendingCount}
          </span>
        </button>
        <button
          onClick={() => setFilter('Approved')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            filter === 'Approved'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-emerald-700 border border-emerald-300 hover:bg-emerald-50'
          }`}
        >
          Verified Partners ({approvedCount})
        </button>
      </div>

      {/* Dealers Grid */}
      <div className="p-5">
        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            Loading wholesale partner accounts...
          </div>
        ) : filteredDealers.length === 0 ? (
          <div className="py-12 text-center">
            <div className="max-w-xs mx-auto text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-100">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-800">No partner registrations found</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Register as a wholesale dealer in the mobile app, or click below to simulate an incoming B2B application.
                </p>
              </div>
              <button
                onClick={handleCreateSampleDealer}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Simulate B2B Application</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDealers.map((dealer) => {
              const isApproved = Boolean(dealer.isApproved);
              const isUpdating = updatingUid === dealer.uid;

              return (
                <div
                  key={dealer.uid}
                  className={`rounded-2xl p-5 border transition-all ${
                    isApproved
                      ? 'bg-white border-slate-200/90 shadow-card hover:border-emerald-200'
                      : 'bg-gradient-to-br from-amber-50/40 via-white to-amber-50/20 border-amber-300 shadow-card ring-1 ring-amber-200/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-base shadow-2xs ${
                          isApproved
                            ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-100 text-amber-700 border border-amber-300'
                        }`}
                      >
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900 leading-snug">
                          {dealer.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          {isApproved ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> VERIFIED WHOLESALE
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300 animate-pulse">
                              <Clock className="w-3 h-3 text-amber-600" /> PENDING VETTING
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Contact Info Box */}
                  <div className="mt-4 p-3 bg-slate-50/80 rounded-xl border border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold text-slate-700">{dealer.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <a
                        href={`tel:${dealer.phone}`}
                        className="font-bold text-sky-600 hover:underline"
                      >
                        {dealer.phone || 'Phone not registered'}
                      </a>
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400">
                      ID: {dealer.uid.slice(0, 10)}...
                    </span>

                    <div className="flex items-center gap-2">
                      {isApproved ? (
                        <button
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(dealer.uid, false)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-all disabled:opacity-50 cursor-pointer shadow-2xs"
                        >
                          Revoke Wholesale Access
                        </button>
                      ) : (
                        <button
                          disabled={isUpdating}
                          onClick={() => handleToggleApproval(dealer.uid, true)}
                          className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isUpdating ? 'Approving...' : 'Approve Partner'}</span>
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
