/**
 * CartContext - Shopping Cart with Dual Role Wholesale Bulk Rules
 * Automatically enforces and rewards dealers meeting minBulkQty thresholds.
 */
import React, { createContext, useContext, useState, useMemo } from 'react';
import { Product, CartItem } from '../types';
import { useAuth } from './AuthContext';

interface CartContextType {
  items: CartItem[];
  totalAmount: number;
  totalItems: number;
  totalSavings: number;
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;

  // Helper to calculate item prices based on user role and quantity
  const calculateItemPricing = (product: Product, quantity: number) => {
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
  };

  const addToCart = (product: Product, quantity: number = 1) => {
    setItems((prevItems) => {
      const existingIndex = prevItems.findIndex((i) => i.product.id === product.id);

      if (existingIndex > -1) {
        const newQty = prevItems[existingIndex].quantity + quantity;
        const pricing = calculateItemPricing(product, newQty);

        const updated = [...prevItems];
        updated[existingIndex] = {
          product,
          quantity: newQty,
          ...pricing,
        };
        return updated;
      } else {
        const initialQty = isApprovedDealer ? Math.max(quantity, 1) : quantity;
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
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    setItems((prevItems) => {
      return prevItems.map((item) => {
        if (item.product.id === productId) {
          const pricing = calculateItemPricing(item.product, quantity);
          return {
            ...item,
            quantity,
            ...pricing,
          };
        }
        return item;
      });
    });
  };

  const removeFromCart = (productId: string) => {
    setItems((prevItems) => prevItems.filter((i) => i.product.id !== productId));
  };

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
        savings += (retailTotal - item.totalPrice);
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

export default CartContext;
