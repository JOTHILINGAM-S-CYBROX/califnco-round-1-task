'use client';

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Product, ProductCategory } from '@/lib/types';
import fallbackProducts from '../../seed-script/data/products.json';
import {
  ProductThumb,
  ProductViewModal,
  ProductFormModal,
  ProductDeleteModal,
  CloudinarySettingsModal,
  getProductImages,
} from './ProductModals';
import { MIN_PRODUCT_IMAGES } from '@/lib/cloudinary';
import {
  PackageSearch,
  Search,
  Filter,
  Eye,
  Pencil,
  Trash2,
  Plus,
  Cloud,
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

export default function CatalogOverview() {
  const [products, setProducts] = useState<Product[]>(fallbackProducts as any);
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [search, setSearch] = useState('');

  // Modal states
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [cloudinaryModalOpen, setCloudinaryModalOpen] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'products')),
      (snapshot) => {
        const list: Product[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as Product);
        });
        if (list.length > 0) {
          list.sort((a, b) => a.id.localeCompare(b.id));
          setProducts(list);
        }
      },
      (err) => {
        console.warn('CatalogOverview snapshot fallback to static json:', err.message);
      }
    );

    return () => unsub();
  }, []);

  const filtered = products.filter((p) => {
    if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleSavedProduct = (saved: Product) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });
  };

  const handleDeletedProduct = (deletedId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== deletedId));
  };

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <PackageSearch className="w-5 h-5 text-sky-600" />
              {products.length}-Item Master Purifier &amp; Component Catalog
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active SKUs across Domestic RO, Dispensers, High-Flow Booster Pumps, and OEM Filters.
            </p>
          </div>

          {/* Search + Controls */}
          <div className="w-full lg:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <div className="w-full sm:w-64 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search model, SKU, parts..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800"
              />
            </div>

            <button
              type="button"
              onClick={() => setCloudinaryModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5 text-sky-600" />
              <span>Cloudinary</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCreatingProduct(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5 mr-2">
            <Filter className="w-3.5 h-3.5" /> Category:
          </span>
          {CATEGORIES.map((cat) => {
            const count =
              cat === 'All' ? products.length : products.filter((p) => p.category === cat).length;
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Catalog Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-5">Product &amp; SKU</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Retail MRP</th>
                <th className="py-3 px-4">Wholesale Rate</th>
                <th className="py-3 px-4">Bulk Min Qty</th>
                <th className="py-3 px-4">Stock Level</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const margin =
                    item.retailPrice > 0
                      ? Math.round(
                          ((item.retailPrice - item.wholesalePrice) / item.retailPrice) * 100
                        )
                      : 0;
                  const imgList = getProductImages(item);
                  const imgCount = imgList.length;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            src={imgList[0] || item.imageUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg"
                          />
                          <div>
                            <p className="font-bold text-slate-900 leading-snug">{item.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="text-[11px] font-mono text-slate-400">
                                SKU: {item.id}
                              </p>
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold border ${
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
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                        ₹{item.retailPrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-emerald-600">
                            ₹{item.wholesalePrice.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                            -{margin}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-600">
                        {item.minBulkQty} units
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-emerald-500 h-1.5 rounded-full"
                              style={{ width: `${Math.min(item.stock * 2, 100)}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-slate-700 text-[11px]">
                            {item.stock} in stock
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingProduct(item)}
                            title="View Product & Gallery"
                            aria-label={`View ${item.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingProduct(item)}
                            title="Edit Product & Upload Images"
                            aria-label={`Edit ${item.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5 text-sky-600" />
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
          onOpenCloudinarySettings={() => setCloudinaryModalOpen(true)}
          onSaved={handleSavedProduct}
        />
      )}

      <ProductDeleteModal
        product={deletingProduct}
        onClose={() => setDeletingProduct(null)}
        onDeleted={handleDeletedProduct}
      />

      <CloudinarySettingsModal
        open={cloudinaryModalOpen}
        productCount={products.length}
        onClose={() => setCloudinaryModalOpen(false)}
      />
    </>
  );
}
