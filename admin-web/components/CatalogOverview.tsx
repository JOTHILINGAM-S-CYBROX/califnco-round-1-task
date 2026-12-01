'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Product, ProductCategory } from '@/lib/types';
import {
  ProductThumb,
  ProductViewModal,
  ProductFormModal,
  ProductDeleteModal,
  getProductImages,
} from './ProductModals';
import TablePagination, { PageSizeOption } from './TablePagination';
import { MIN_PRODUCT_IMAGES } from '@/lib/cloudinary';
import {
  PackageSearch,
  Search,
  Filter,
  Eye,
  Pencil,
  Trash2,
  Plus,
  Images,
} from 'lucide-react';

const CATEGORIES: ('All' | ProductCategory)[] = [
  'All',
  'Purifiers',
  'Dispensers',
  'Pumps',
  'Filters',
  'Spares',
];

interface CatalogOverviewProps {
  products: Product[];
  onSavedProduct: (saved: Product) => void;
  onDeletedProduct: (deletedId: string) => void;
  externalSearchQuery?: string;
  focusedProductId?: string | null;
  onClearFocusedProduct?: () => void;
}

export default function CatalogOverview({
  products,
  onSavedProduct,
  onDeletedProduct,
  externalSearchQuery = '',
  focusedProductId = null,
  onClearFocusedProduct,
}: CatalogOverviewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Modal states
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (!focusedProductId) return;
    const match = products.find((p) => p.id === focusedProductId);
    if (match) {
      setSelectedCategory('All');
      setCurrentPage(1);
      setViewingProduct(match);
      onClearFocusedProduct?.();
    }
  }, [focusedProductId, products, onClearFocusedProduct]);

  const effectiveSearch = (search || externalSearchQuery).toLowerCase().trim();

  // Reset page back to 1 whenever filters, search, or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, effectiveSearch, pageSize]);

  const filtered = products.filter((p) => {
    if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
    if (effectiveSearch) {
      return (
        p.name.toLowerCase().includes(effectiveSearch) ||
        p.category.toLowerCase().includes(effectiveSearch) ||
        p.id.toLowerCase().includes(effectiveSearch)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = filtered.slice(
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

  return (
    <>
      <div ref={scrollRef} className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 rounded-t-2xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center border border-sky-100">
                <PackageSearch className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight tabular-nums">
                {products.length}-Item Master Purifier &amp; Component Catalog
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Active SKUs across Domestic RO, Dispensers, High-Flow Booster Pumps, and OEM Filters.
            </p>
          </div>

          {/* Search + Controls */}
          <div className="w-full lg:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <div className="w-full sm:w-64 relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search model, SKU, parts..."
                className="w-full h-9 pl-8 pr-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-[#0284C7] text-slate-800 placeholder:text-slate-400 transition-all"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsCreatingProduct(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-card cursor-pointer whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-100 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5" /> Category:
          </span>
          {CATEGORIES.map((cat) => {
            const count =
              cat === 'All' ? products.length : products.filter((p) => p.category === cat).length;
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

        {/* Catalog Table (sticky thead attaches directly beneath fixed top navbar) */}
        <div className="w-full">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 shadow-card">
              <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5 sm:px-6 bg-slate-50">Product &amp; SKU</th>
                <th className="py-3.5 px-4 bg-slate-50">Category</th>
                <th className="py-3.5 px-4 bg-slate-50">Retail MRP</th>
                <th className="py-3.5 px-4 bg-slate-50">Wholesale Rate</th>
                <th className="py-3.5 px-4 bg-slate-50">Bulk Min Qty</th>
                <th className="py-3.5 px-4 bg-slate-50">Stock Level</th>
                <th className="py-3.5 px-5 sm:px-6 text-right bg-slate-50">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((item) => {
                  const margin =
                    item.retailPrice > 0
                      ? Math.round(
                          ((item.retailPrice - item.wholesalePrice) / item.retailPrice) * 100
                        )
                      : 0;
                  const imgList = getProductImages(item);
                  const imgCount = imgList.length;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-5 sm:px-6">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            src={imgList[0] || item.imageUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 leading-snug">{item.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="text-[11px] text-slate-400 tabular-nums">
                                SKU: {item.id}
                              </p>
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border tabular-nums ${
                                  imgCount >= MIN_PRODUCT_IMAGES
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                <Images className="w-2.5 h-2.5" />
                                {imgCount}/{MIN_PRODUCT_IMAGES}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-sky-50 text-[#0284C7] border border-sky-200/80">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-4 px-4 font-semibold text-slate-900 tabular-nums">
                        ₹{item.retailPrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-emerald-600 tabular-nums">
                            ₹{item.wholesalePrice.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                            -{margin}%
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-medium text-slate-600 tabular-nums">
                        {item.minBulkQty} units
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-emerald-500 h-1.5 rounded-full"
                              style={{ width: `${Math.min(item.stock * 2, 100)}%` }}
                            />
                          </div>
                          <span className="font-semibold text-slate-700 text-[11px] tabular-nums">
                            {item.stock} in stock
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-5 sm:px-6">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingProduct(item)}
                            title="View Product & Gallery"
                            aria-label={`View ${item.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingProduct(item)}
                            title="Edit Product & Upload Images"
                            aria-label={`Edit ${item.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-50 border border-sky-200 text-[#0284C7] hover:bg-sky-100 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#0284C7]" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingProduct(item)}
                            title="Delete Product"
                            aria-label={`Delete ${item.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
                            <span>Delete</span>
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

      {/* Product Modals */}
      <ProductViewModal
        product={viewingProduct}
        onClose={() => setViewingProduct(null)}
        onEdit={(prod) => setEditingProduct(prod)}
      />

      {(isCreatingProduct || editingProduct) && (
        <ProductFormModal
          mode={isCreatingProduct ? 'create' : 'edit'}
          product={editingProduct}
          onClose={() => {
            setIsCreatingProduct(false);
            setEditingProduct(null);
          }}
          onSaved={onSavedProduct}
        />
      )}

      <ProductDeleteModal
        product={deletingProduct}
        onClose={() => setDeletingProduct(null)}
        onDeleted={onDeletedProduct}
      />
    </>
  );
}
