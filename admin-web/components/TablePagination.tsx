'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type PageSizeOption = 10 | 15 | 25;

interface TablePaginationProps {
  totalItems: number;
  currentPage: number;
  pageSize: PageSizeOption;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
}

const PAGE_SIZE_OPTIONS: PageSizeOption[] = [10, 15, 25];

function getVisiblePages(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    pages.push('ellipsis');
  }
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages - 1) {
    pages.push('ellipsis');
  }
  pages.push(totalPages);

  return pages;
}

export default function TablePagination({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = totalItems === 0 ? 0 : Math.min(safePage * pageSize, totalItems);
  const visiblePages = getVisiblePages(safePage, totalPages);

  return (
    <div className="px-4 sm:px-6 py-3 bg-[#E3E7DF] border-t border-[#D4D9CE] rounded-b-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs select-none">
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-[#55625D]">
        <label className="inline-flex items-center gap-2 font-medium">
          <span className="text-[#5E6B65]">Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSizeOption)}
            aria-label="Rows per page"
            className="h-8 px-2.5 bg-[#F4F5F0] border border-[#D4D9CE] rounded-lg text-xs font-semibold text-[#1F2724] focus:outline-none focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] cursor-pointer tabular-nums"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <span className="text-[#5E6B65] font-medium tabular-nums">
          {totalItems === 0 ? (
            'Showing 0 of 0 items'
          ) : (
            <>
              Showing{' '}
              <span className="font-semibold text-[#1F2724]">
                {startItem}–{endItem}
              </span>{' '}
              of <span className="font-semibold text-[#1F2724]">{totalItems}</span> items
            </>
          )}
        </span>
      </div>

      <nav aria-label="Table pagination" className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1 || totalItems === 0}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#F4F5F0] border border-[#D4D9CE] text-xs font-semibold text-[#1F2724] hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>

        <div className="flex items-center gap-1 px-1">
          {visiblePages.map((entry, idx) =>
            entry === 'ellipsis' ? (
              <span
                key={`ellipsis-${idx}`}
                className="w-7 h-8 flex items-center justify-center text-[#7C8882] font-semibold"
              >
                &hellip;
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                aria-current={entry === safePage ? 'page' : undefined}
                className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  entry === safePage
                    ? 'bg-[#668B83] text-white border border-[#668B83] shadow-card'
                    : 'bg-[#F4F5F0] text-[#55625D] border border-[#D4D9CE] hover:bg-white hover:text-[#1F2724]'
                }`}
              >
                {entry}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          disabled={safePage >= totalPages || totalItems === 0}
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#F4F5F0] border border-[#D4D9CE] text-xs font-semibold text-[#1F2724] hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </nav>
    </div>
  );
}
