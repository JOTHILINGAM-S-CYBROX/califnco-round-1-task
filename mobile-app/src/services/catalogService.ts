/**
 * Califnco Product Catalog Service
 * Reads 100% live catalog data from Firestore `/products` with memory + AsyncStorage
 * stale-while-revalidate (SWR) caching for instant renders and tab switching.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, getDocs, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { Product, ProductCategory } from '../types';

const PRODUCTS_CACHE_KEY = '@califnco_products_cache_v1';

let memoryProductsCache: Product[] | null = null;
let inflightFetch: Promise<Product[]> | null = null;

function filterProductsList(
  products: Product[],
  category?: ProductCategory | 'All',
  searchQuery?: string
): Product[] {
  let list = products;

  if (category && category !== 'All') {
    list = list.filter((p) => p.category === category);
  }

  if (searchQuery && searchQuery.trim().length > 0) {
    const q = searchQuery.toLowerCase().trim();
    list = list.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
    );
  }

  return list;
}

async function persistProductsCache(products: Product[]): Promise<void> {
  memoryProductsCache = products;
  try {
    await AsyncStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(products));
  } catch {
    // Ignore storage quota or serialization errors
  }
}

export function getCachedProductsSync(): Product[] | null {
  return memoryProductsCache;
}

export async function getCachedProducts(): Promise<Product[]> {
  if (memoryProductsCache) {
    return memoryProductsCache;
  }
  try {
    const raw = await AsyncStorage.getItem(PRODUCTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryProductsCache = parsed as Product[];
      return memoryProductsCache;
    }
  } catch {
    // Ignore malformed cache
  }
  return [];
}

export async function fetchLiveProducts(): Promise<Product[]> {
  if (inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'products'));
      const remoteProducts: Product[] = [];
      querySnapshot.forEach((docSnap) => {
        remoteProducts.push({ id: docSnap.id, ...docSnap.data() } as Product);
      });
      await persistProductsCache(remoteProducts);
      return remoteProducts;
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
}

/**
 * Stale-while-revalidate product fetch:
 * Returns cached products immediately if present while revalidating in the background.
 * On cold start with no cache, awaits the live Firestore fetch.
 */
export const getProducts = async (
  category?: ProductCategory | 'All',
  searchQuery?: string
): Promise<Product[]> => {
  const cached = await getCachedProducts();
  if (cached.length > 0) {
    fetchLiveProducts().catch(() => {});
    return filterProductsList(cached, category, searchQuery);
  }

  try {
    const live = await fetchLiveProducts();
    return filterProductsList(live, category, searchQuery);
  } catch {
    return [];
  }
};

/**
 * Subscribes to live Firestore product updates and updates memory + AsyncStorage caches.
 */
export function subscribeToProducts(
  onUpdate: (products: Product[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      const liveList: Product[] = [];
      snapshot.forEach((docSnap) => {
        liveList.push({ id: docSnap.id, ...docSnap.data() } as Product);
      });
      // Never wipe valid AsyncStorage cache if offline Firestore cache emits an empty snapshot
      if (liveList.length === 0 && snapshot.metadata?.fromCache) {
        return;
      }
      persistProductsCache(liveList);
      onUpdate(liveList);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export const getCachedProductById = async (id: string): Promise<Product | undefined> => {
  const cached = await getCachedProducts();
  return cached.find((p) => p.id === id);
};

export const getProductById = async (id: string): Promise<Product | undefined> => {
  try {
    const docSnap = await getDoc(doc(db, 'products', id));
    if (docSnap.exists()) {
      const liveProduct = { id: docSnap.id, ...docSnap.data() } as Product;
      if (memoryProductsCache) {
        const idx = memoryProductsCache.findIndex((p) => p.id === id);
        if (idx > -1) {
          const next = [...memoryProductsCache];
          next[idx] = liveProduct;
          persistProductsCache(next);
        }
      }
      return liveProduct;
    }
  } catch {
    // Fall back to cached copy if temporarily offline
  }

  return getCachedProductById(id);
};

export default {
  getProducts,
  getProductById,
  getCachedProductById,
  getCachedProducts,
  getCachedProductsSync,
  fetchLiveProducts,
  subscribeToProducts,
};
