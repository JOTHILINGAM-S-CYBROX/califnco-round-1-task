/**
 * CartContext - Shopping Cart with Dual Role Wholesale Bulk Rules
 * Automatically enforces stock limits and rewards dealers meeting minBulkQty thresholds.
 */
import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import { Product, CartItem } from '../types';
import { useAuth } from './AuthContext';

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

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;

  // Helper to calculate item prices based on user role and quantity
  const calculateItemPricing = useCallback(
    (product: Product, quantity: number) => {
      let unitPrice = product.retailPrice;
      let isBulkPricingApplied = false;

      if (isApprovedDealer) {
        if (quantity >= product.minBulkQty) {
          unitPrice = product.wholesalePrice;
          isBulkPricingApplied = true;
        } else {
          unitPrice = product.retailPrice;
          isBulkPricingApplied = false;
        }
      }

      const totalPrice = unitPrice * quantity;
      return { unitPrice, totalPrice, isBulkPricingApplied };
    },
    [isApprovedDealer]
  );

  const addToCart = (product: Product, quantity: number = 1): AddToCartResult => {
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
      } else {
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
      }
    });

    return { ok: true, availableStock };
  };

  const removeFromCart = useCallback((productId: string) => {
    setItems((prevItems) => prevItems.filter((i) => i.product.id !== productId));
  }, []);

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    setItems((prevItems) => {
      return prevItems.map((item) => {
        if (item.product.id === productId) {
          const availableStock = Math.max(0, Number(item.product.stock ?? 0));
          // Prevent increasing quantity if out of stock or already at stock cap
          if (quantity > item.quantity && (availableStock <= 0 || item.quantity >= availableStock)) {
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
      });
    });
  };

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

  const clearCart = () => {
    setItems([]);
  };

  // Compute overall summary totals
  const { totalAmount, totalItems, totalSavings } = useMemo(() => {
    let amount = 0;
    let count = 0;
    let savings = 0;

    items.forEach((item) => {
      amount += item.totalPrice;
      count += item.quantity;
      if (item.isBulkPricingApplied) {
        const retailTotal = item.product.retailPrice * item.quantity;
        savings += retailTotal - item.totalPrice;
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
