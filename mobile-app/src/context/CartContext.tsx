/**
 * CartContext - Shopping Cart with Persistent Guest Storage & Dual-Role Wholesale Bulk Rules
 * Persists items in AsyncStorage across screens and login transitions,
 * and recalculates wholesale vs retail pricing automatically when user role changes.
 */
import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Product, CartItem } from '../types';
import { useAuth } from './AuthContext';

const CART_STORAGE_KEY = '@califnco_cart_v1';

export interface AddToCartResult {
  ok: boolean;
  reason?: 'out_of_stock' | 'stock_limit';
  availableStock: number;
}

interface CartContextType {
  items: CartItem[];
  totalAmount: number;
  totalItems: number;
  totalSavings: number;
  addToCart: (product: Product, quantity?: number) => AddToCartResult;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  syncProductStock: (stockById: Record<string, number>) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function computeItemPricing(product: Product, quantity: number, isApprovedDealer: boolean) {
  let unitPrice = Number(product.retailPrice) || 0;
  let isBulkPricingApplied = false;

  if (isApprovedDealer && quantity >= Number(product.minBulkQty || 1)) {
    unitPrice = Number(product.wholesalePrice) || unitPrice;
    isBulkPricingApplied = true;
  }

  const totalPrice = unitPrice * quantity;
  return { unitPrice, totalPrice, isBulkPricingApplied };
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const hydratedRef = useRef(false);

  const isApprovedDealer = Boolean(user?.role === 'dealer' && user?.isApproved);

  // Hydrate guest/user cart from AsyncStorage on startup
  useEffect(() => {
    let active = true;
    const hydrateCart = async () => {
      try {
        const raw = await AsyncStorage.getItem(CART_STORAGE_KEY);
        if (!active || !raw) {
          hydratedRef.current = true;
          return;
        }
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const sanitized: CartItem[] = parsed
            .filter((entry) => entry && entry.product && entry.product.id && entry.quantity > 0)
            .map((entry) => {
              const qty = Math.max(1, Number(entry.quantity) || 1);
              const pricing = computeItemPricing(entry.product, qty, isApprovedDealer);
              return {
                product: entry.product,
                quantity: qty,
                ...pricing,
              };
            });
          setItems(sanitized);
        }
      } catch {
        // Ignore malformed cache
      } finally {
        hydratedRef.current = true;
      }
    };

    hydrateCart();
    return () => {
      active = false;
    };
  }, []);

  // Persist cart to AsyncStorage whenever items change after hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items)).catch(() => {});
  }, [items]);

  // Recalculate wholesale vs retail pricing automatically when user signs in / logs out / gets approved
  useEffect(() => {
    setItems((prevItems) => {
      if (prevItems.length === 0) return prevItems;
      let changed = false;
      const recalculated = prevItems.map((item) => {
        const pricing = computeItemPricing(item.product, item.quantity, isApprovedDealer);
        if (
          pricing.unitPrice !== item.unitPrice ||
          pricing.totalPrice !== item.totalPrice ||
          pricing.isBulkPricingApplied !== item.isBulkPricingApplied
        ) {
          changed = true;
          return {
            ...item,
            ...pricing,
          };
        }
        return item;
      });
      return changed ? recalculated : prevItems;
    });
  }, [isApprovedDealer]);

  const calculateItemPricing = useCallback(
    (product: Product, quantity: number) =>
      computeItemPricing(product, quantity, isApprovedDealer),
    [isApprovedDealer]
  );

  const addToCart = useCallback(
    (product: Product, quantity: number = 1): AddToCartResult => {
      const availableStock = Math.max(0, Number(product.stock ?? 0));
      if (availableStock <= 0) {
        return { ok: false, reason: 'out_of_stock', availableStock: 0 };
      }

      const existingItem = items.find((i) => i.product.id === product.id);
      const existingQty = existingItem?.quantity ?? 0;
      if (existingQty >= availableStock) {
        return { ok: false, reason: 'stock_limit', availableStock };
      }

      setItems((prevItems) => {
        const existingIndex = prevItems.findIndex((i) => i.product.id === product.id);

        if (existingIndex > -1) {
          const currentQty = prevItems[existingIndex].quantity;
          if (currentQty >= availableStock) {
            return prevItems;
          }
          const newQty = Math.min(currentQty + quantity, availableStock);
          const pricing = calculateItemPricing(product, newQty);

          const updated = [...prevItems];
          updated[existingIndex] = {
            product,
            quantity: newQty,
            ...pricing,
          };
          return updated;
        }

        const requestedQty = isApprovedDealer ? Math.max(quantity, 1) : quantity;
        const initialQty = Math.min(requestedQty, availableStock);
        const pricing = calculateItemPricing(product, initialQty);

        return [
          ...prevItems,
          {
            product,
            quantity: initialQty,
            ...pricing,
          },
        ];
      });

      return { ok: true, availableStock };
    },
    [items, isApprovedDealer, calculateItemPricing]
  );

  const removeFromCart = useCallback((productId: string) => {
    setItems((prevItems) => prevItems.filter((i) => i.product.id !== productId));
  }, []);

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity <= 0) {
        removeFromCart(productId);
        return;
      }

      setItems((prevItems) =>
        prevItems.map((item) => {
          if (item.product.id === productId) {
            const availableStock = Math.max(0, Number(item.product.stock ?? 0));
            if (
              quantity > item.quantity &&
              (availableStock <= 0 || item.quantity >= availableStock)
            ) {
              return item;
            }
            const clampedQty = availableStock > 0 ? Math.min(quantity, availableStock) : quantity;
            const pricing = calculateItemPricing(item.product, clampedQty);
            return {
              ...item,
              quantity: clampedQty,
              ...pricing,
            };
          }
          return item;
        })
      );
    },
    [calculateItemPricing, removeFromCart]
  );

  const syncProductStock = useCallback((stockById: Record<string, number>) => {
    setItems((prevItems) => {
      let changed = false;
      const next = prevItems.map((item) => {
        const liveStock = stockById[item.product.id];
        if (typeof liveStock === 'number' && liveStock !== item.product.stock) {
          changed = true;
          return {
            ...item,
            product: {
              ...item.product,
              stock: liveStock,
            },
          };
        }
        return item;
      });
      return changed ? next : prevItems;
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    AsyncStorage.removeItem(CART_STORAGE_KEY).catch(() => {});
  }, []);

  const { totalAmount, totalItems, totalSavings } = useMemo(() => {
    let amount = 0;
    let count = 0;
    let savings = 0;

    items.forEach((item) => {
      amount += item.totalPrice;
      count += item.quantity;
      if (item.isBulkPricingApplied) {
        const retailTotal = item.product.retailPrice * item.quantity;
        savings += Math.max(0, retailTotal - item.totalPrice);
      }
    });

    return { totalAmount: amount, totalItems: count, totalSavings: savings };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        totalAmount,
        totalItems,
        totalSavings,
        addToCart,
        removeFromCart,
        updateQuantity,
        syncProductStock,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
