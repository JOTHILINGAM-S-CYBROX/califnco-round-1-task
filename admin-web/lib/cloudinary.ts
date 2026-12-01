/**
 * Cloudinary Free Tier Upload Service & Quota Estimator
 * Performs direct unsigned browser uploads of pre-compressed WebP images
 * so zero Cloudinary transformation credits are consumed per upload.
 */

export interface CloudinaryConfig {
  cloudName: string;
  uploadPreset: string;
  source: 'env' | 'local' | 'unconfigured';
}

export interface CloudinaryUploadResponse {
  secureUrl: string;
  publicId: string;
  bytes: number;
  width: number;
  height: number;
  format: string;
}

const STORAGE_KEY = 'califnco_cloudinary_config';

export const CLOUDINARY_FREE_CREDITS_MONTHLY = 25;
export const CLOUDINARY_GB_PER_CREDIT = 1; // 1 credit = 1 GB storage OR 1 GB bandwidth OR 1,000 transformations
export const MIN_PRODUCT_IMAGES = 4;
export const MAX_PRODUCT_IMAGES = 8;

export function getCloudinaryConfig(): CloudinaryConfig {
  const envCloud = (process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || '').trim();
  const envPreset = (process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || '').trim();

  if (envCloud && envPreset) {
    return { cloudName: envCloud, uploadPreset: envPreset, source: 'env' };
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const cloudName = (parsed?.cloudName || '').trim();
        const uploadPreset = (parsed?.uploadPreset || '').trim();
        if (cloudName && uploadPreset) {
          return { cloudName, uploadPreset, source: 'local' };
        }
      }
    } catch {
      // ignore invalid JSON
    }
  }

  return { cloudName: '', uploadPreset: '', source: 'unconfigured' };
}

export function saveLocalCloudinaryConfig(cloudName: string, uploadPreset: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      cloudName: cloudName.trim(),
      uploadPreset: uploadPreset.trim(),
    })
  );
}

export function clearLocalCloudinaryConfig(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}

/**
 * Uploads an already-compressed WebP Blob directly to Cloudinary using an Unsigned Upload Preset.
 */
export async function uploadWebpToCloudinary(
  blob: Blob,
  fileName: string,
  skuOrFolderId = 'products'
): Promise<CloudinaryUploadResponse> {
  const config = getCloudinaryConfig();
  if (!config.cloudName || !config.uploadPreset) {
    throw new Error(
      'Cloudinary is not configured yet. Click "Cloudinary Setup" to enter your Cloud Name and Unsigned Upload Preset.'
    );
  }

  const formData = new FormData();
  formData.append('file', blob, fileName);
  formData.append('upload_preset', config.uploadPreset);
  formData.append('folder', `califnco/${skuOrFolderId.replace(/[^a-zA-Z0-9_-]/g, '') || 'products'}`);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    config.cloudName
  )}/image/upload`;

  const res = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  const payload = await res.json();
  if (!res.ok) {
    const errMsg = payload?.error?.message || `Cloudinary upload failed (${res.status})`;
    throw new Error(errMsg);
  }

  return {
    secureUrl: payload.secure_url,
    publicId: payload.public_id,
    bytes: payload.bytes,
    width: payload.width,
    height: payload.height,
    format: payload.format,
  };
}

/**
 * Estimates Cloudinary Free Tier storage & bandwidth usage for catalog planning.
 */
export function estimateFreeTierCapacity(productCount = 60, imagesPerProduct = 4, avgImageKb = 180) {
  const totalImages = productCount * imagesPerProduct;
  const totalStorageMb = (totalImages * avgImageKb) / 1024;
  const totalStorageGb = totalStorageMb / 1024;
  const storageCredits = totalStorageGb / CLOUDINARY_GB_PER_CREDIT;
  const remainingBandwidthGb = Math.max(0, CLOUDINARY_FREE_CREDITS_MONTHLY - storageCredits);
  const maxImagesAt1Gb = Math.floor((1024 * 1024) / avgImageKb);
  const maxProductsAt4PerItem = Math.floor(maxImagesAt1Gb / 4);

  return {
    totalImages,
    totalStorageMb: Number(totalStorageMb.toFixed(1)),
    storageCredits: Number(storageCredits.toFixed(3)),
    remainingBandwidthGb: Number(remainingBandwidthGb.toFixed(1)),
    maxImagesAt1Gb,
    maxProductsAt4PerItem,
  };
}
