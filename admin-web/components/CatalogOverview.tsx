'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Product, ProductCategory } from '@/lib/types';
import { AdminToastType } from './Toast';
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
  onNotify?: (type: AdminToastType, title: string, message?: string) => void;
}

export default function CatalogOverview({
  products,
  onSavedProduct,
  onDeletedProduct,
  externalSearchQuery = '',
  focusedProductId = null,
  onClearFocusedProduct,
  onNotify,
}: CatalogOverviewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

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
    tableScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageSizeChange = (size: PageSizeOption) => {
    setPageSize(size);
    setCurrentPage(1);
    tableScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <div ref={scrollRef} className="bg-[#EAEDE6] rounded-2xl border border-[#DCDFD6] shadow-card">
        <div className="p-4 sm:p-5 border-b border-[#DCDFD6] rounded-t-2xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#E3ECE9] text-[#53746D] flex items-center justify-center border border-[#C5D8D2]">
                <PackageSearch className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-[#1F2724] tracking-tight tabular-nums">
                {products.length}-Item Master Purifier &amp; Component Catalog
              </h2>
            </div>
            <p className="text-xs text-[#5E6B65] mt-1">
              Manage retail MRPs, wholesale B2B pricing tiers, bulk minimum quantities, and stock counts.
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <div className="w-full sm:w-64 relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8882] pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search model, SKU, parts..."
                className="w-full h-9 pl-8 pr-3 text-xs bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#668B83]/20 focus:border-[#668B83] text-[#1F2724] placeholder:text-[#7C8882] transition-all"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsCreatingProduct(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold bg-[#668B83] hover:bg-[#53746D] text-white shadow-card cursor-pointer whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-2.5 bg-[#F4F5F0]/70 border-b border-[#DCDFD6] flex flex-wrap gap-2 items-center">
          <span className="text-xs font-semibold text-[#5E6B65] flex items-center gap-1.5 mr-1">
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
                    ? 'bg-[#668B83] text-white shadow-card'
                    : 'bg-[#F4F5F0] text-[#55625D] hover:bg-white border border-[#D4D9CE]'
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    isActive ? 'bg-white/20 text-white' : 'bg-[#EAEDE6] text-[#55625D]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div
          ref={tableScrollRef}
          className="w-full max-h-[calc(100vh-280px)] overflow-y-auto overflow-x-auto bg-white/70"
        >
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] shadow-[0_1px_0_0_#D5DBD2,0_2px_6px_-2px_rgba(31,39,36,0.08)]">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-[#5E6B65]">
                <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6">Product &amp; SKU</th>
                <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Category</th>
                <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Retail MRP</th>
                <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Wholesale Rate</th>
                <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Bulk Min Qty</th>
                <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-4">Stock Level</th>
                <th className="sticky top-0 z-20 bg-[#EAEDE6] border-b border-[#D5DBD2] py-3.5 px-5 sm:px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7DF] text-xs">
              {paginatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#7C8882] text-xs">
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
                    <tr key={item.id} className="hover:bg-[#F4F5F0]/80 transition-colors">
                      <td className="py-4 px-5 sm:px-6">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            src={imgList[0] || item.imageUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg"
                          />
                          <div>
                            <p className="font-semibold text-[#1F2724] leading-snug">{item.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="text-[11px] text-[#7C8882] tabular-nums">
                                SKU: {item.id}
                              </p>
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border tabular-nums ${
                                  imgCount >= MIN_PRODUCT_IMAGES
                                    ? 'bg-[#E3ECE9] text-[#3F635B] border-[#C5D8D2]'
                                    : 'bg-[#F5EFE0] text-[#8C7440] border-[#E4D6B6]'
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
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#E3ECE9] text-[#3F635B] border border-[#C5D8D2]">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-4 px-4 font-bold text-[#1F2724] tabular-nums">
                        ₹{item.retailPrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#53746D] tabular-nums">
                            ₹{item.wholesalePrice.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E3ECE9] text-[#3F635B] border border-[#C5D8D2] tabular-nums">
                            -{margin}%
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-medium text-[#55625D] tabular-nums">
                        {item.minBulkQty} units
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-[#E1E5DC] rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-1.5 rounded-full ${
                                item.stock <= 10 ? 'bg-[#C1A66B]' : 'bg-[#668B83]'
                              }`}
                              style={{ width: `${Math.min(item.stock * 2, 100)}%` }}
                            />
                          </div>
                          <span className="font-semibold text-[#1F2724] text-[11px] tabular-nums">
                            {item.stock} in stock
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-5 sm:px-6">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingProduct(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#F4F5F0] border border-[#D4D9CE] text-[#1F2724] hover:bg-white cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#5E6B65]" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingProduct(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#E3ECE9] border border-[#C5D8D2] text-[#3F635B] hover:bg-[#D5E3DF] cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#53746D]" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingProduct(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#F7E8E8] border border-[#E8C8C8] text-[#9B4242] hover:bg-[#F1D8D8] cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-[#9B4242]" />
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

      {(isCreatingProduct || editingProduct) && (
        <ProductFormModal
          mode={isCreatingProduct ? 'create' : 'edit'}
          product={editingProduct}
          onClose={() => {
            setIsCreatingProduct(false);
            setEditingProduct(null);
          }}
          onSaved={(saved) => {
            onSavedProduct(saved);
            onNotify?.(
              'success',
              isCreatingProduct ? 'Product Created' : 'Product Updated',
              `${saved.name} saved to catalog.`
            );
          }}
        />
      )}

      <ProductDeleteModal
        product={deletingProduct}
        onClose={() => setDeletingProduct(null)}
        onDeleted={(deletedId) => {
          onDeletedProduct(deletedId);
          onNotify?.('info', 'Product Removed', `SKU ${deletedId} deleted from catalog.`);
        }}
      />
    </>
  );
}
