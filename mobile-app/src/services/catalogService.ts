/**
 * Califnco Product Catalog Service
 * Loads 55 items from local verified catalog and syncs with Cloud Firestore /products.
 */
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Product, ProductCategory } from '../types';

// Load default 55-item dataset
export const defaultProducts: Product[] = require('../data/products.json');

export const getProducts = async (
  category?: ProductCategory | 'All',
  searchQuery?: string
): Promise<Product[]> => {
  let list: Product[] = [...defaultProducts];

  // Try fetching live products from Firestore with a short timeout to prevent UI hang
  try {
    const fetchPromise = getDocs(collection(db, 'products'));
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Firestore timeout')), 1000)
    );
    const querySnapshot = (await Promise.race([fetchPromise, timeoutPromise])) as any;
    if (querySnapshot && !querySnapshot.empty) {
      const remoteProducts: Product[] = [];
      querySnapshot.forEach((doc: any) => {
        remoteProducts.push({ id: doc.id, ...doc.data() } as Product);
      });
      if (remoteProducts.length > 0) {
        list = remoteProducts;
      }
    }
  } catch (err) {
    // Graceful instantaneous fallback to verified 55 items
  }

  // Filter by category
  if (category && category !== 'All') {
    list = list.filter((p) => p.category === category);
  }

  // Filter by search query
  if (searchQuery && searchQuery.trim().length > 0) {
    const q = searchQuery.toLowerCase().trim();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }

  return list;
};

export const getProductById = async (id: string): Promise<Product | undefined> => {
  try {
    const docSnap = await getDoc(doc(db, 'products', id));
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as Product;
    }
  } catch (err) {
    // fallback
  }

  return defaultProducts.find((p) => p.id === id);
};

export default {
  getProducts,
  getProductById
};
