'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Product, ProductCategory } from '@/lib/types';
import {
  ProductThumb,
  ProductViewModal,
  ProductFormModal,
  getProductImages,
} from './ProductModals';
import TablePagination, { PageSizeOption } from './TablePagination';
import {
  Layers,
  Search,
  Filter,
  Eye,
  Pencil,
  Plus,
  Minus,
  AlertTriangle,
  CheckCircle2,
  PackageX,
} from 'lucide-react';

interface WarehouseSparesProps {
  products: Product[];
  externalSearchQuery?: string;
  onProductUpdated?: (saved: Product) => void;
}

const SPARES_CATEGORIES: ('All Components' | Extract<ProductCategory, 'Spares' | 'Filters' | 'Pumps'>)[] = [
  'All Components',
  'Spares',
  'Filters',
  'Pumps',
];

export default function WarehouseSpares({
  products,
  externalSearchQuery = '',
  onProductUpdated,
}: WarehouseSparesProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    'All Components' | Extract<ProductCategory, 'Spares' | 'Filters' | 'Pumps'>
  >('All Components');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'healthy'>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const sparesInventory = useMemo(
    () =>
      products.filter(
        (p) => p.category === 'Spares' || p.category === 'Filters' || p.category === 'Pumps'
      ),
    [products]
  );

  const effectiveSearch = (localSearch || externalSearchQuery).trim().toLowerCase();

  // Reset page back to 1 whenever filters, search, or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, stockFilter, effectiveSearch, pageSize]);

  const filtered = useMemo(() => {
    return sparesInventory.filter((item) => {
      if (selectedCategory !== 'All Components' && item.category !== selectedCategory) {
        return false;
      }
      if (stockFilter === 'low' && item.stock > 10) return false;
      if (stockFilter === 'healthy' && item.stock <= 10) return false;
      if (effectiveSearch) {
        return (
          item.name?.toLowerCase().includes(effectiveSearch) ||
          item.id?.toLowerCase().includes(effectiveSearch) ||
          item.category?.toLowerCase().includes(effectiveSearch)
        );
      }
      return true;
    });
  }, [sparesInventory, selectedCategory, stockFilter, effectiveSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSpares = filtered.slice(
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

  const handleAdjustStock = async (item: Product, delta: number) => {
    const nextStock = Math.max(0, (item.stock || 0) + delta);
    if (nextStock === item.stock) return;
    setUpdatingId(item.id);
    try {
      const updatedAt = new Date().toISOString();
      await updateDoc(doc(db, 'products', item.id), {
        stock: nextStock,
        updatedAt,
      });
      onProductUpdated?.({ ...item, stock: nextStock, updatedAt });
    } catch (err: any) {
      alert('Unable to update stock level: ' + (err?.message || 'Unknown error'));
    } finally {
      setUpdatingId(null);
    }
  };

  const lowCount = sparesInventory.filter((p) => p.stock <= 10).length;

  return (
    <>
      <div ref={scrollRef} className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 rounded-t-2xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center border border-sky-100">
                <Layers className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                Warehouse Spares &amp; Replacement Components
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Real-time stock tracking and quick inventory adjustments for OEM spares, filters, and booster pumps.
            </p>
          </div>

          {/* Search & Stock Filter */}
          <div className="w-full lg:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <div className="w-full sm:w-64 relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search spare, filter, SKU..."
                className="w-full h-9 pl-8 pr-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-[#0284C7] text-slate-800 placeholder:text-slate-400 transition-all"
              />
            </div>

            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setStockFilter('all')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                  stockFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-card'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All ({sparesInventory.length})
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('low')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors tabular-nums ${
                  stockFilter === 'low'
                    ? 'bg-white text-amber-700 shadow-card'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Low Stock ({lowCount})
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('healthy')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                  stockFilter === 'healthy'
                    ? 'bg-white text-emerald-700 shadow-card'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Healthy
              </button>
            </div>
          </div>
        </div>

        {/* Category Pills */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-100 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5" /> Component Type:
          </span>
          {SPARES_CATEGORIES.map((cat) => {
            const count =
              cat === 'All Components'
                ? sparesInventory.length
                : sparesInventory.filter((p) => p.category === cat).length;
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#0284C7] text-white shadow-card'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-[#E2E8F0]'
                }`}
              >
                <span>{cat}</span>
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

        {/* Warehouse Spares Table (sticky thead attaches directly beneath fixed top navbar) */}
        <div className="w-full">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 shadow-card">
              <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5 sm:px-6 bg-slate-50">Component &amp; SKU</th>
                <th className="py-3.5 px-4 bg-slate-50">Category</th>
                <th className="py-3.5 px-4 bg-slate-50">Wholesale Rate</th>
                <th className="py-3.5 px-4 bg-slate-50">Stock Status</th>
                <th className="py-3.5 px-4 bg-slate-50">Quick Adjust</th>
                <th className="py-3.5 px-5 sm:px-6 text-right bg-slate-50">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedSpares.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                    No matching warehouse spares found.
                  </td>
                </tr>
              ) : (
                paginatedSpares.map((item) => {
                  const imgList = getProductImages(item);
                  const isUpdating = updatingId === item.id;
                  const isOut = item.stock === 0;
                  const isLow = item.stock > 0 && item.stock <= 10;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-4 px-5 sm:px-6">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            src={imgList[0] || item.imageUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 leading-snug">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              SKU: {item.id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-sky-50 text-[#0284C7] border border-sky-200/80">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-4 px-4 font-semibold text-slate-900 tabular-nums">
                        ₹{item.wholesalePrice.toLocaleString('en-IN')}
                        <span className="block text-[11px] font-medium text-slate-400">
                          MRP ₹{item.retailPrice.toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2.5">
                          {isOut ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 tabular-nums">
                              <PackageX className="w-3 h-3" /> Out of stock
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
                              <AlertTriangle className="w-3 h-3" /> {item.stock} left
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                              <CheckCircle2 className="w-3 h-3" /> {item.stock} units
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="inline-flex items-center gap-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-1">
                          <button
                            type="button"
                            disabled={isUpdating || item.stock <= 0}
                            onClick={() => handleAdjustStock(item, -1)}
                            title="Decrease stock by 1"
                            aria-label={`Decrease stock for ${item.name}`}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 cursor-pointer transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center font-semibold text-slate-900 tabular-nums">
                            {item.stock}
                          </span>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleAdjustStock(item, 5)}
                            title="Restock +5 units"
                            aria-label={`Increase stock by 5 for ${item.name}`}
                            className="px-1.5 h-6 rounded flex items-center justify-center text-[11px] font-semibold text-[#0284C7] hover:bg-sky-50 disabled:opacity-40 cursor-pointer transition-colors"
                          >
                            <Plus className="w-3 h-3 mr-0.5" />5
                          </button>
                        </div>
                      </td>
                      <td className="py-4 px-5 sm:px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingProduct(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProduct(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-50 border border-sky-200 text-[#0284C7] hover:bg-sky-100 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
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
          totalItems={filtered.length}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      </div>

      <ProductViewModal
        product={viewingProduct}
        onClose={() => setViewingProduct(null)}
        onEdit={(prod) => setEditingProduct(prod)}
      />

      {editingProduct && (
        <ProductFormModal
          mode="edit"
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSaved={(saved) => onProductUpdated?.(saved)}
        />
      )}
    </>
  );
}
