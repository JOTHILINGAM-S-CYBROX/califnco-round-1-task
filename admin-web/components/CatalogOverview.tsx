'use client';

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Product, ProductCategory } from '@/lib/types';
import fallbackProducts from '../../seed-script/data/products.json';
import {
  PackageSearch,
  Search,
  Filter,
  CheckCircle2,
  Tag,
  Boxes,
  TrendingDown,
  Layers,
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

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'products')),
      (snapshot) => {
        if (!snapshot.empty) {
          const list: Product[] = [];
          snapshot.forEach((doc) => {
            list.push({ id: doc.id, ...doc.data() } as Product);
          });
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

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <PackageSearch className="w-5 h-5 text-sky-600" />
            55-Item Master Purifier & Component Catalog
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Active SKUs across Domestic RO, Dispensers, High-Flow Booster Pumps, and OEM Filters.
          </p>
        </div>

        {/* Search */}
        <div className="w-full md:w-72 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search model, SKU, parts..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800"
          />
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
              <th className="py-3 px-5">Product & SKU</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Retail MRP</th>
              <th className="py-3 px-4">Wholesale Rate</th>
              <th className="py-3 px-4">Bulk Min Qty</th>
              <th className="py-3 px-4">Stock Level</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filtered.map((item) => {
              const margin = Math.round(
                ((item.retailPrice - item.wholesalePrice) / item.retailPrice) * 100
              );

              return (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-10 h-10 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                      />
                      <div>
                        <p className="font-bold text-slate-900 leading-snug">{item.name}</p>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          SKU: {item.id}
                        </p>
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
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
