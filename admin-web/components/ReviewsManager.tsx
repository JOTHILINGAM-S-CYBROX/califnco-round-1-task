'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Product, ProductReview } from '@/lib/types';
import { AdminToastType } from './Toast';
import TablePagination, { PageSizeOption } from './TablePagination';
import { Star, Search, Filter, CheckCircle2, Trash2 } from 'lucide-react';

interface ReviewsManagerProps {
  reviews: ProductReview[];
  products: Product[];
  loading: boolean;
  externalSearchQuery?: string;
  onNotify?: (type: AdminToastType, title: string, message?: string) => void;
}

type RatingFilter = 'All' | '5' | '4' | '3OrLess';

function formatReviewDate(createdAt: any): string {
  if (!createdAt) return 'Recent';
  const ms =
    typeof createdAt?.seconds === 'number'
      ? createdAt.seconds * 1000
      : new Date(createdAt).getTime();
  if (!ms || Number.isNaN(ms)) return 'Recent';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ReviewsManager({
  reviews,
  products,
  loading,
  externalSearchQuery = '',
  onNotify,
}: ReviewsManagerProps) {
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

  const productNameById = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [products]);

  const effectiveQuery = (searchQuery || externalSearchQuery).toLowerCase().trim();

  useEffect(() => {
    setCurrentPage(1);
  }, [ratingFilter, effectiveQuery, pageSize]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      const ratingVal = Number(r.rating || 0);
      if (ratingFilter === '5' && ratingVal !== 5) return false;
      if (ratingFilter === '4' && ratingVal !== 4) return false;
      if (ratingFilter === '3OrLess' && ratingVal > 3) return false;

      if (effectiveQuery) {
        const prodName = productNameById.get(r.productId) || r.productId;
        return (
          r.userName?.toLowerCase().includes(effectiveQuery) ||
          r.comment?.toLowerCase().includes(effectiveQuery) ||
          prodName.toLowerCase().includes(effectiveQuery) ||
          r.orderId?.toLowerCase().includes(effectiveQuery)
        );
      }
      return true;
    });
  }, [reviews, ratingFilter, effectiveQuery, productNameById]);

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedReviews = filteredReviews.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleDeleteReview = async (rev: ProductReview) => {
    setDeletingId(rev.id);
    try {
      await deleteDoc(doc(db, 'reviews', rev.id));
      onNotify?.('success', 'Review Removed', `Removed feedback from ${rev.userName || 'buyer'}.`);
    } catch (err: any) {
      onNotify?.('error', 'Remove Failed', err?.message || 'Unable to delete review.');
    } finally {
      setDeletingId(null);
    }
  };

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

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
      : '0.0';

  return (
    <div ref={scrollRef} className="bg-[#EAEDE6] rounded-2xl border border-[#DCDFD6] shadow-card">
      <div className="p-4 sm:p-5 border-b border-[#DCDFD6] rounded-t-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F5EFE0] text-[#8C7440] flex items-center justify-center border border-[#E4D6B6]">
              <Star className="w-4 h-4 fill-[#C1A66B] text-[#C1A66B]" />
            </div>
            <h2 className="text-base font-bold text-[#1F2724] tracking-tight">
              Verified Buyer Reviews
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#F5EFE0] text-[#8C7440] border border-[#E4D6B6] tabular-nums">
              {avgRating} ★ avg ({reviews.length})
            </span>
          </div>
          <p className="text-xs text-[#5E6B65] mt-1">
            Customer product ratings submitted after verified deliveries in the mobile storefront.
          </p>
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-[#7C8882] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reviewer, product, feedback..."
            className="w-full h-9 pl-8 pr-3 bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-xs text-[#1F2724] placeholder:text-[#7C8882] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] transition-all"
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F4F5F0]/70 border-b border-[#DCDFD6] flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-[#5E6B65] flex items-center gap-1.5 mr-1">
          <Filter className="w-3.5 h-3.5" /> Rating:
        </span>
        {(
          [
            { key: 'All', label: 'All Ratings' },
            { key: '5', label: '5 Stars' },
            { key: '4', label: '4 Stars' },
            { key: '3OrLess', label: '3 Stars & Below' },
          ] as Array<{ key: RatingFilter; label: string }>
        ).map((opt) => {
          const isActive = ratingFilter === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRatingFilter(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#668B83] text-white shadow-card'
                  : 'bg-[#F4F5F0] text-[#55625D] border border-[#D4D9CE] hover:bg-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Reviews Table */}
      <div
        ref={tableScrollRef}
        className="w-full max-h-[calc(100vh-280px)] overflow-y-auto overflow-x-auto bg-white/70"
      >
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] shadow-[0_1px_0_0_#D5DBD2,0_2px_6px_-2px_rgba(31,39,36,0.08)]">
            <tr className="text-[11px] font-bold uppercase tracking-wider text-[#5E6B65]">
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6">Product &amp; Order</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Reviewer</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Rating</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Review Comment</th>
              <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7DF] text-[#1F2724] font-medium">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#7C8882] text-xs">
                  Loading verified reviews...
                </td>
              </tr>
            ) : paginatedReviews.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center">
                  <div className="max-w-xs mx-auto text-center space-y-2">
                    <div className="w-11 h-11 rounded-2xl bg-[#F5EFE0] text-[#8C7440] flex items-center justify-center mx-auto border border-[#E4D6B6]">
                      <Star className="w-5 h-5" />
                    </div>
                    <h4 className="text-sm font-bold text-[#1F2724]">No reviews found</h4>
                    <p className="text-xs text-[#7C8882]">
                      Delivered-order reviews submitted by buyers will appear here automatically.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedReviews.map((rev) => {
                const productName = productNameById.get(rev.productId) || rev.productId;
                const isDeleting = deletingId === rev.id;
                return (
                  <tr key={rev.id} className="hover:bg-[#F4F5F0]/80 transition-colors">
                    <td className="py-4 px-5 sm:px-6">
                      <p className="font-bold text-[#1F2724] leading-snug max-w-[220px] truncate">
                        {productName}
                      </p>
                      <p className="text-[11px] text-[#7C8882] mt-0.5 tabular-nums">
                        {rev.orderId
                          ? `Order #${rev.orderId.slice(-6).toUpperCase()}`
                          : `SKU: ${rev.productId}`}{' '}
                        · {formatReviewDate(rev.createdAt)}
                      </p>
                    </td>

                    <td className="py-4 px-4">
                      <p className="font-semibold text-[#1F2724]">
                        {rev.userName || 'Verified Buyer'}
                      </p>
                      {rev.verifiedPurchase !== false && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E3ECE9] text-[#3F635B] border border-[#C5D8D2]">
                          <CheckCircle2 className="w-3 h-3" /> Verified Buyer
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center gap-0.5 text-[#C1A66B] text-sm">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <span key={s} className={s <= rev.rating ? 'text-[#C1A66B]' : 'text-[#D4D9CE]'}>
                            ★
                          </span>
                        ))}
                        <span className="ml-1.5 text-xs font-bold text-[#1F2724] tabular-nums">
                          {rev.rating}/5
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <p className="text-xs text-[#55625D] max-w-md line-clamp-2 leading-relaxed">
                        {rev.comment}
                      </p>
                    </td>

                    <td className="py-4 px-5 sm:px-6 text-right">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleDeleteReview(rev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#F7E8E8] border border-[#E8C8C8] text-[#9B4242] hover:bg-[#F1D8D8] disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isDeleting ? 'Removing...' : 'Remove'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        totalItems={filteredReviews.length}
        currentPage={safePage}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
}
