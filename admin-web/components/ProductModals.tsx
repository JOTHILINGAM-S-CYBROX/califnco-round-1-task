'use client';

import React, { useState, useEffect, useRef } from 'react';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Product, ProductCategory } from '@/lib/types';
import { optimizeImageToWebp, formatBytes } from '@/lib/imageOptimizer';
import {
  getCloudinaryConfig,
  saveLocalCloudinaryConfig,
  clearLocalCloudinaryConfig,
  uploadWebpToCloudinary,
  estimateFreeTierCapacity,
  MIN_PRODUCT_IMAGES,
  MAX_PRODUCT_IMAGES,
} from '@/lib/cloudinary';
import {
  X,
  Eye,
  Pencil,
  Trash2,
  UploadCloud,
  ImagePlus,
  Star,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Cloud,
  ZoomIn,
  Link as LinkIcon,
  Droplets,
  Sparkles,
} from 'lucide-react';

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Purifiers',
  'Dispensers',
  'Pumps',
  'Filters',
  'Spares',
];

export function getProductImages(product: Partial<Product>): string[] {
  const fromArray = Array.isArray(product.images)
    ? product.images.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];
  if (fromArray.length > 0) return fromArray;
  if (product.imageUrl && product.imageUrl.trim().length > 0) {
    return [product.imageUrl.trim()];
  }
  return [];
}

/**
 * Clean thumbnail image with automatic fallback if external URL fails to load.
 */
export function ProductThumb({
  src,
  alt,
  className = 'w-10 h-10 rounded-lg',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-500 shrink-0`}
        title="No preview image"
      >
        <Droplets className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`${className} object-cover bg-slate-100 border border-slate-200 shrink-0`}
    />
  );
}

/* ============================================================================
 * 1. Product View & Lightbox Modal
 * ==========================================================================*/
export function ProductViewModal({
  product,
  onClose,
  onEdit,
}: {
  product: Product | null;
  onClose: () => void;
  onEdit: (product: Product) => void;
}) {
  const images = product ? getProductImages(product) : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setLightboxOpen(false);
  }, [product?.id]);

  if (!product) return null;

  const activeUrl = images[activeIndex] || images[0] || '';
  const margin =
    product.retailPrice > 0
      ? Math.round(((product.retailPrice - product.wholesalePrice) / product.retailPrice) * 100)
      : 0;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                  {product.category}
                </span>
                <span className="text-xs font-mono text-slate-400">SKU: {product.id}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-1 truncate">
                {product.name}
              </h3>
            </div>
            <button
              onClick={onClose}
              aria-label="Close product preview"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Gallery Column */}
            <div className="md:col-span-5 space-y-3">
              <div className="relative group aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <ProductThumb
                  src={activeUrl}
                  alt={product.name}
                  className="w-full h-full rounded-none border-0"
                />
                {activeUrl && (
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/95 border border-slate-200 text-xs font-semibold text-slate-700 shadow-sm hover:bg-white cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5 text-sky-600" />
                    <span>Zoom</span>
                  </button>
                )}
              </div>

              {/* Thumbnails */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Product Gallery ({images.length} {images.length === 1 ? 'image' : 'images'})
                  </span>
                  {images.length < MIN_PRODUCT_IMAGES && (
                    <span className="text-[11px] font-semibold text-amber-600">
                      Needs {MIN_PRODUCT_IMAGES - images.length} more
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {images.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        idx === activeIndex
                          ? 'border-sky-600 ring-2 ring-sky-600/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <ProductThumb
                        src={url}
                        alt={`${product.name} ${idx + 1}`}
                        className="w-full h-full rounded-none border-0"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Details Column */}
            <div className="md:col-span-7 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] font-semibold text-slate-500">Retail MRP</p>
                  <p className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                    ₹{product.retailPrice.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <p className="text-[11px] font-semibold text-emerald-700">Wholesale Rate</p>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <p className="text-lg font-bold font-mono text-emerald-700">
                      ₹{product.wholesalePrice.toLocaleString('en-IN')}
                    </p>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      -{margin}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-slate-200 bg-white">
                  <p className="text-slate-400 font-medium">Bulk Min Qty</p>
                  <p className="font-bold text-slate-900 mt-0.5 font-mono">
                    {product.minBulkQty} units
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-white">
                  <p className="text-slate-400 font-medium">Stock Level</p>
                  <p className="font-bold text-slate-900 mt-0.5 font-mono">
                    {product.stock} units
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-white">
                  <p className="text-slate-400 font-medium">Rating</p>
                  <p className="font-bold text-slate-900 mt-0.5 font-mono">
                    ★ {product.rating || 4.8}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-1">Description</h4>
                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {product.description || 'No description added yet.'}
                </p>
              </div>

              {product.specifications && Object.keys(product.specifications).length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-1.5">Technical Specifications</h4>
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden text-xs">
                    {Object.entries(product.specifications).map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between px-3 py-2 bg-white">
                        <span className="text-slate-500 font-medium">{key}</span>
                        <span className="text-slate-800 font-semibold">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(product);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Product & Images</span>
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Image Zoom Overlay */}
      {lightboxOpen && activeUrl && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-6"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative bg-white p-2 rounded-2xl border border-slate-200 shadow-2xl max-w-3xl max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 shadow-md flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={activeUrl}
              alt={product.name}
              className="max-h-[80vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}

/* ============================================================================
 * 2. Product Edit / Add Modal with Client-Side WebP (1–2 MP) + Cloudinary Upload
 * ==========================================================================*/
interface UploadStat {
  fileName: string;
  originalBytes: number;
  compressedBytes: number;
  originalMegapixels: number;
  megapixels: number;
  savedPercent: number;
}

export function ProductFormModal({
  mode,
  product,
  onClose,
  onOpenCloudinarySettings,
  onSaved,
}: {
  mode: 'create' | 'edit';
  product?: Product | null;
  onClose: () => void;
  onOpenCloudinarySettings: () => void;
  onSaved: (savedProduct: Product) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Purifiers');
  const [retailPrice, setRetailPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [minBulkQty, setMinBulkQty] = useState('3');
  const [stock, setStock] = useState('25');
  const [rating, setRating] = useState('4.8');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [manualUrl, setManualUrl] = useState('');

  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadStats, setUploadStats] = useState<UploadStat[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const cloudinaryConfig = getCloudinaryConfig();

  useEffect(() => {
    if (mode === 'edit' && product) {
      setSku(product.id);
      setName(product.name || '');
      setCategory(product.category || 'Purifiers');
      setRetailPrice(String(product.retailPrice ?? ''));
      setWholesalePrice(String(product.wholesalePrice ?? ''));
      setMinBulkQty(String(product.minBulkQty ?? 3));
      setStock(String(product.stock ?? 0));
      setRating(String(product.rating ?? 4.8));
      setDescription(product.description || '');
      setImages(getProductImages(product));
    } else {
      setSku(`califnco-${Date.now().toString().slice(-5)}`);
      setName('');
      setCategory('Purifiers');
      setRetailPrice('');
      setWholesalePrice('');
      setMinBulkQty('3');
      setStock('25');
      setRating('4.8');
      setDescription('');
      setImages([]);
    }
    setUploadStats([]);
    setError('');
  }, [mode, product]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const remainingSlots = MAX_PRODUCT_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setError(`Maximum ${MAX_PRODUCT_IMAGES} images allowed per product.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setError('');
    setUploadingCount(toProcess.length);

    const newUrls: string[] = [];
    const newStats: UploadStat[] = [];

    try {
      for (const file of toProcess) {
        // 1. Convert to WebP + scale down to 1–2 MP in browser
        const optimized = await optimizeImageToWebp(file);
        try {
          // 2. Upload compressed WebP directly to Cloudinary Free Tier
          const uploaded = await uploadWebpToCloudinary(
            optimized.blob,
            optimized.fileName,
            sku || 'products'
          );
          newUrls.push(uploaded.secureUrl);
          newStats.push({
            fileName: optimized.fileName,
            originalBytes: optimized.originalBytes,
            compressedBytes: optimized.compressedBytes,
            originalMegapixels: optimized.originalMegapixels,
            megapixels: optimized.megapixels,
            savedPercent: optimized.savedPercent,
          });
        } finally {
          URL.revokeObjectURL(optimized.previewUrl);
        }
      }

      if (newUrls.length > 0) {
        setImages((prev) => [...prev, ...newUrls]);
        setUploadStats((prev) => [...newStats, ...prev].slice(0, 6));
      }
    } catch (err: any) {
      setError(err?.message || 'Image optimization or Cloudinary upload failed.');
    } finally {
      setUploadingCount(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddManualUrl = () => {
    const clean = manualUrl.trim();
    if (!clean) return;
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      setError('Image URL must start with https:// or http://');
      return;
    }
    if (images.length >= MAX_PRODUCT_IMAGES) {
      setError(`Maximum ${MAX_PRODUCT_IMAGES} images allowed per product.`);
      return;
    }
    setError('');
    setImages((prev) => [...prev, clean]);
    setManualUrl('');
  };

  const handleSetCover = (idx: number) => {
    if (idx === 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const [picked] = copy.splice(idx, 1);
      return [picked, ...copy];
    });
  };

  const handleRemoveImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSku = sku.trim();
    const cleanName = name.trim();
    const rPrice = Number(retailPrice);
    const wPrice = Number(wholesalePrice);
    const bulkQty = Number(minBulkQty);
    const stockQty = Number(stock);
    const ratingVal = Number(rating) || 4.8;

    if (!cleanSku || !cleanName) {
      setError('Product SKU and Product Name are required.');
      return;
    }
    if (!Number.isFinite(rPrice) || rPrice <= 0 || !Number.isFinite(wPrice) || wPrice <= 0) {
      setError('Please enter valid Retail MRP and Wholesale prices.');
      return;
    }
    if (images.length < MIN_PRODUCT_IMAGES) {
      setError(
        `Minimum ${MIN_PRODUCT_IMAGES} product images are required (currently ${images.length}/${MIN_PRODUCT_IMAGES}). Upload ${
          MIN_PRODUCT_IMAGES - images.length
        } more WebP image(s).`
      );
      return;
    }

    setSaving(true);
    setError('');

    const payload: Product = {
      id: cleanSku,
      name: cleanName,
      category,
      retailPrice: rPrice,
      wholesalePrice: wPrice,
      minBulkQty: Math.max(1, Math.round(bulkQty || 1)),
      stock: Math.max(0, Math.round(stockQty || 0)),
      rating: ratingVal,
      description: description.trim(),
      imageUrl: images[0],
      images,
      ...(product?.specifications ? { specifications: product.specifications } : {}),
      updatedAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'products', cleanSku), payload, { merge: true });
      onSaved(payload);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save product to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const hasEnoughImages = images.length >= MIN_PRODUCT_IMAGES;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {mode === 'create' ? 'Add New Product' : `Edit Product: ${product?.name}`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Images auto-convert to WebP (1–2 MP) before uploading to Cloudinary Free Tier.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Product Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product SKU / ID
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                disabled={mode === 'edit'}
                placeholder="purifier-56"
                className="w-full h-9 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Califnco AquaMax RO+UV Purifier"
                className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Retail MRP (₹) *
              </label>
              <input
                type="number"
                min="1"
                value={retailPrice}
                onChange={(e) => setRetailPrice(e.target.value)}
                placeholder="14999"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Wholesale Rate (₹) *
              </label>
              <input
                type="number"
                min="1"
                value={wholesalePrice}
                onChange={(e) => setWholesalePrice(e.target.value)}
                placeholder="9499"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bulk Min Qty
              </label>
              <input
                type="number"
                min="1"
                value={minBulkQty}
                onChange={(e) => setMinBulkQty(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Stock Level
              </label>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rating
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="sm:col-span-12">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Multi-stage RO+UV+UF purification details, capacity, and TDS suitability..."
                className="w-full p-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>
          </div>

          {/* Multi-Image WebP Upload Section */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span>Product Images</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                      hasEnoughImages
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {images.length} / {MIN_PRODUCT_IMAGES} min required (max {MAX_PRODUCT_IMAGES})
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Automatically converts JPG/PNG to <strong>WebP</strong> and scales down to{' '}
                  <strong>1–2 MP</strong> (~150–250 KB) before uploading to Cloudinary.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenCloudinarySettings}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  cloudinaryConfig.cloudName
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {cloudinaryConfig.cloudName
                    ? `Cloudinary: ${cloudinaryConfig.cloudName}`
                    : 'Configure Cloudinary Free Tier'}
                </span>
              </button>
            </div>

            {!cloudinaryConfig.cloudName && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
                <div>
                  <p className="font-bold">Cloudinary Upload Preset Required for File Uploads</p>
                  <p className="text-amber-800 mt-0.5">
                    Add your free Cloudinary Cloud Name & Unsigned Upload Preset to upload WebP images directly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenCloudinarySettings}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0 cursor-pointer"
                >
                  Setup Now
                </button>
              </div>
            )}

            {/* Upload Dropzone */}
            <div
              onClick={() => uploadingCount === 0 && fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (uploadingCount === 0) handleFilesSelected(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-slate-300 hover:border-sky-500 bg-slate-50/70 hover:bg-sky-50/30 rounded-xl p-5 text-center transition-colors cursor-pointer"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              {uploadingCount > 0 ? (
                <div className="flex flex-col items-center gap-2 py-2">
                  <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
                  <p className="text-xs font-semibold text-slate-800">
                    Converting {uploadingCount} image(s) to 1–2 MP WebP & uploading to Cloudinary...
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-800">
                    Click to select or drag &amp; drop product images (select multiple at once)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    JPG, PNG, or WebP &rarr; auto-resized to 1–2 MP &amp; compressed to WebP
                  </p>
                </div>
              )}
            </div>

            {/* Optimization Telemetry Log */}
            {uploadStats.length > 0 && (
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3 space-y-1.5">
                <p className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> WebP &amp; 1–2 MP Compression Summary
                </p>
                {uploadStats.map((stat, i) => (
                  <div
                    key={`${stat.fileName}-${i}`}
                    className="flex flex-wrap items-center justify-between text-[11px] text-emerald-900 bg-white/80 px-2.5 py-1 rounded-lg border border-emerald-100"
                  >
                    <span className="font-mono truncate max-w-[200px]">{stat.fileName}</span>
                    <span className="font-mono">
                      {formatBytes(stat.originalBytes)} ({stat.originalMegapixels} MP) &rarr;{' '}
                      <strong>
                        {formatBytes(stat.compressedBytes)} ({stat.megapixels} MP)
                      </strong>{' '}
                      <span className="text-emerald-700 font-bold">-{stat.savedPercent}%</span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Image Gallery Grid (4+ slots) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Array.from({ length: Math.max(MIN_PRODUCT_IMAGES, images.length) }).map((_, idx) => {
                const url = images[idx];
                if (!url) {
                  return (
                    <button
                      key={`empty-${idx}`}
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-square rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 hover:border-sky-400 hover:bg-sky-50/40 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-sky-600 transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-5 h-5" />
                      <span className="text-[11px] font-semibold">
                        {idx === 0 ? 'Cover Image 1' : `Image ${idx + 1}`}
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={`${url}-${idx}`}
                    className={`relative group aspect-square rounded-xl overflow-hidden border-2 ${
                      idx === 0 ? 'border-sky-600' : 'border-slate-200'
                    } bg-slate-50`}
                  >
                    <ProductThumb
                      src={url}
                      alt={`Product preview ${idx + 1}`}
                      className="w-full h-full rounded-none border-0"
                    />
                    {idx === 0 && (
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold shadow-xs">
                        Cover
                      </span>
                    )}
                    <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      {idx !== 0 ? (
                        <button
                          type="button"
                          onClick={() => handleSetCover(idx)}
                          title="Set as Primary Cover"
                          className="px-2 py-1 rounded bg-white/95 border border-slate-200 text-[10px] font-bold text-slate-700 hover:text-sky-600 shadow-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Star className="w-3 h-3" /> Cover
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        title="Remove image"
                        className="p-1.5 rounded bg-white/95 border border-red-200 text-red-600 hover:bg-red-50 shadow-xs cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Optional Paste Image URL */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <LinkIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="url"
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="Or paste an image URL (https://res.cloudinary.com/...)"
                  className="w-full h-9 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>
              <button
                type="button"
                onClick={handleAddManualUrl}
                className="px-3.5 h-9 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                Add URL
              </button>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">
            {hasEnoughImages ? (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Minimum {MIN_PRODUCT_IMAGES} images met
              </span>
            ) : (
              <span className="text-amber-700 font-semibold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Upload at least{' '}
                {MIN_PRODUCT_IMAGES - images.length} more image(s) to save
              </span>
            )}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || uploadingCount > 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{mode === 'create' ? 'Create Product' : 'Save Changes'}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Delete Confirmation Modal
 * ==========================================================================*/
export function ProductDeleteModal({
  product,
  onClose,
  onDeleted,
}: {
  product: Product | null;
  onClose: () => void;
  onDeleted: (productId: string) => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  if (!product) return null;

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteDoc(doc(db, 'products', product.id));
      onDeleted(product.id);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete product from Firestore.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Delete Product</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                This will permanently remove this product from Firestore and sync immediately to the mobile app.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
            <ProductThumb src={product.imageUrl} alt={product.name} className="w-10 h-10 rounded-lg" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{product.name}</p>
              <p className="text-[11px] font-mono text-slate-500">
                SKU: {product.id} &middot; ₹{product.retailPrice.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 cursor-pointer"
          >
            {deleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <span>Delete Product</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Cloudinary Free Tier Settings & 60-Product Capacity Planner Modal
 * ==========================================================================*/
export function CloudinarySettingsModal({
  open,
  productCount,
  onClose,
}: {
  open: boolean;
  productCount: number;
  onClose: () => void;
}) {
  const existing = getCloudinaryConfig();
  const [cloudName, setCloudName] = useState(existing.cloudName);
  const [uploadPreset, setUploadPreset] = useState(existing.uploadPreset);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open) {
      const cfg = getCloudinaryConfig();
      setCloudName(cfg.cloudName);
      setUploadPreset(cfg.uploadPreset);
      setSavedNotice(false);
    }
  }, [open]);

  if (!open) return null;

  const est60 = estimateFreeTierCapacity(Math.max(productCount, 60), 4, 180);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudName.trim() || !uploadPreset.trim()) return;
    saveLocalCloudinaryConfig(cloudName, uploadPreset);
    setSavedNotice(true);
    setTimeout(() => onClose(), 700);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-900">
              Cloudinary Free Tier &amp; Upload Setup
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          {/* Free Tier Capacity Calculator Box */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <p className="font-bold text-slate-800">
              Free Tier Capacity (25 Credits/mo &middot; 1 Credit = 1 GB Storage / Bandwidth)
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <p className="text-slate-400">60 Products &times; 4 WebP (1–2 MP)</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {est60.totalImages} images &asymp; {est60.totalStorageMb} MB
                </p>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <p className="text-slate-400">Free Tier Storage Credit Used</p>
                <p className="font-bold text-emerald-700 mt-0.5">
                  {est60.storageCredits} / 25 Credits ({est60.remainingBandwidthGb} GB CDN left)
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Because images are compressed in-browser to ~180 KB WebP before upload, 1 GB holds{' '}
              <strong>~{est60.maxImagesAt1Gb.toLocaleString()} images</strong> (~
              {est60.maxProductsAt4PerItem.toLocaleString()} products at 4 images each) with 0 transformation credits used.
            </p>
          </div>

          {existing.source === 'env' ? (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              Configured via environment variables (<code>NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME</code>).
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cloudinary Cloud Name
                </label>
                <input
                  type="text"
                  value={cloudName}
                  onChange={(e) => setCloudName(e.target.value)}
                  placeholder="e.g. dcalifnco123"
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unsigned Upload Preset
                </label>
                <input
                  type="text"
                  value={uploadPreset}
                  onChange={(e) => setUploadPreset(e.target.value)}
                  placeholder="e.g. califnco_unsigned"
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  In Cloudinary Dashboard: Settings &rarr; Upload &rarr; Upload presets &rarr; Add preset &rarr; Signing Mode: <strong>Unsigned</strong>.
                </p>
              </div>
            </div>
          )}

          {savedNotice && (
            <p className="text-xs font-semibold text-emerald-700">
              Cloudinary settings saved!
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            {existing.source === 'local' ? (
              <button
                type="button"
                onClick={() => {
                  clearLocalCloudinaryConfig();
                  setCloudName('');
                  setUploadPreset('');
                }}
                className="text-xs text-red-600 hover:underline cursor-pointer"
              >
                Reset saved config
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              {existing.source !== 'env' && (
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 cursor-pointer"
                >
                  Save Preset
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
