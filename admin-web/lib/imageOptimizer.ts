/**
 * Client-side WebP Converter & 1–2 MP Image Optimizer
 * Resizes large product photos down to 1.0–1.9 MP and converts to compact WebP
 * before uploading to Cloudinary Free Tier.
 */

export interface OptimizedImageResult {
  blob: Blob;
  fileName: string;
  previewUrl: string;
  width: number;
  height: number;
  megapixels: number;
  originalWidth: number;
  originalHeight: number;
  originalMegapixels: number;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
}

const TARGET_RESIZED_PIXELS = 1_550_000; // ~1.55 MP (cleanly within 1–2 MP range)
const MAX_ALLOWED_PIXELS = 1_900_000; // cap below 2.0 MP
const MAX_DIMENSION_PX = 1800;
const SOFT_MAX_BYTES = 350 * 1024; // aim under ~350 KB per product image

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to decode image "${file.name}". Please upload JPG, PNG, or WebP.`));
    };
    img.src = objectUrl;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode WebP image in browser.'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Converts an uploaded File to an optimized 1–2 MP WebP Blob.
 * Smaller images (< 1.9 MP) keep their original resolution and are converted to WebP without upscaling.
 */
export async function optimizeImageToWebp(file: File): Promise<OptimizedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }

  const { img, objectUrl } = await loadImageFromFile(file);

  try {
    const originalWidth = img.naturalWidth || img.width;
    const originalHeight = img.naturalHeight || img.height;
    const originalPixels = originalWidth * originalHeight;

    let targetWidth = originalWidth;
    let targetHeight = originalHeight;

    if (originalPixels > MAX_ALLOWED_PIXELS || Math.max(originalWidth, originalHeight) > MAX_DIMENSION_PX) {
      const pixelScale =
        originalPixels > MAX_ALLOWED_PIXELS
          ? Math.sqrt(TARGET_RESIZED_PIXELS / originalPixels)
          : 1;
      const edgeScale =
        Math.max(originalWidth, originalHeight) > MAX_DIMENSION_PX
          ? MAX_DIMENSION_PX / Math.max(originalWidth, originalHeight)
          : 1;
      const scale = Math.min(pixelScale, edgeScale);

      targetWidth = Math.max(1, Math.round(originalWidth * scale));
      targetHeight = Math.max(1, Math.round(originalHeight * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable in this browser.');
    }

    // White backing prevents transparent PNGs from turning black in previews
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const qualities = [0.82, 0.74, 0.66, 0.58];
    let finalBlob = await canvasToWebpBlob(canvas, qualities[0]);

    for (let i = 1; i < qualities.length && finalBlob.size > SOFT_MAX_BYTES; i++) {
      finalBlob = await canvasToWebpBlob(canvas, qualities[i]);
    }

    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-');
    const fileName = `${baseName || 'product'}.webp`;
    const previewUrl = URL.createObjectURL(finalBlob);

    const megapixels = Number(((targetWidth * targetHeight) / 1_000_000).toFixed(2));
    const originalMegapixels = Number((originalPixels / 1_000_000).toFixed(2));
    const savedPercent =
      file.size > 0
        ? Math.max(0, Math.round(((file.size - finalBlob.size) / file.size) * 100))
        : 0;

    return {
      blob: finalBlob,
      fileName,
      previewUrl,
      width: targetWidth,
      height: targetHeight,
      megapixels,
      originalWidth,
      originalHeight,
      originalMegapixels,
      originalBytes: file.size,
      compressedBytes: finalBlob.size,
      savedPercent,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
