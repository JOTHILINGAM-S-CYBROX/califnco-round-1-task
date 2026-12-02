/**
 * CartScreen - Shopping Cart with Wholesale Bulk Rules
 * Displays line items, quantity adjustments, bulk threshold guidance, and savings.
 */
import React, { useEffect } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, onSnapshot } from 'firebase/firestore';
import { colors } from '../theme/colors';
import { db } from '../services/firebase';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { useTheme } from '../context/ThemeContext';
import { CartItem } from '../types';

interface CartScreenProps {
  navigation: any;
}

export const CartScreen: React.FC<CartScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, setPendingCheckout } = useAuth();
  const { showConfirm, showWarning } = useModal();
  const { isDark, tokens } = useTheme();
  const {
    items,
    totalAmount,
    totalItems,
    totalSavings,
    updateQuantity,
    removeFromCart,
    syncProductStock,
    clearCart,
  } = useCart();

  useEffect(() => {
    if (items.length === 0) return;

    const unsubscribe = onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        const stockMap: Record<string, number> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (typeof data.stock === 'number') {
            stockMap[docSnap.id] = data.stock;
          }
        });
        syncProductStock(stockMap);
      },
      (err) => {
        console.warn('Cart live stock sync note:', err.message);
      }
    );

    return () => unsubscribe();
  }, [items.length > 0, syncProductStock]);

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;
  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  const hasStockIssue = items.some((item) => {
    const availableStock = Math.max(0, Number(item.product.stock ?? 0));
    return availableStock <= 0 || item.quantity > availableStock;
  });

  const renderCartItem = ({ item }: { item: CartItem }) => {
    const { product, quantity, unitPrice, totalPrice, isBulkPricingApplied } = item;
    const neededForWholesale = Math.max(0, product.minBulkQty - quantity);
    const availableStock = Math.max(0, Number(product.stock ?? 0));
    const isOutOfStock = availableStock <= 0;
    const exceedsStock = !isOutOfStock && quantity > availableStock;
    const atMaxStock = !isOutOfStock && quantity >= availableStock;

    return (
      <View style={[styles.cartCard, { backgroundColor: tokens.card, borderColor: tokens.border }]}>
        {/* Top Product Row */}
        <View style={styles.itemHeader}>
          <Image
            source={{ uri: product.imageUrl }}
            style={[styles.thumbnail, { backgroundColor: tokens.cardSubtle }]}
          />

          <View style={styles.itemInfo}>
            <View style={styles.categoryRow}>
              <Text
                style={[
                  styles.categoryBadge,
                  { color: tokens.primary, backgroundColor: tokens.infoBg },
                ]}
              >
                {product.category}
              </Text>
              {isBulkPricingApplied && (
                <View style={[styles.wholesalePill, { backgroundColor: tokens.successBg }]}>
                  <Text style={[styles.wholesalePillText, { color: tokens.successText }]}>
                    WHOLESALE RATE
                  </Text>
                </View>
              )}
              {isOutOfStock ? (
                <View style={[styles.outOfStockPill, { backgroundColor: tokens.dangerBg }]}>
                  <Text style={[styles.outOfStockPillText, { color: tokens.dangerText }]}>
                    Out of Stock
                  </Text>
                </View>
              ) : exceedsStock ? (
                <View style={[styles.lowStockPill, { backgroundColor: tokens.warningBg }]}>
                  <Text style={[styles.lowStockPillText, { color: tokens.warningText }]}>
                    Only {availableStock} left
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={[styles.itemTitle, { color: tokens.text }]} numberOfLines={2}>
              {product.name}
            </Text>

            <View style={styles.priceRow}>
              <Text style={[styles.unitPriceText, { color: tokens.text }]}>
                {formatINR(unitPrice)} / unit
              </Text>
              {isBulkPricingApplied && (
                <Text style={[styles.strikethroughText, { color: tokens.textMuted }]}>
                  {formatINR(product.retailPrice)}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Dealer Wholesale Guidance Banner */}
        {isApprovedDealer && (
          <View
            style={[
              styles.dealerThresholdBanner,
              {
                backgroundColor: isBulkPricingApplied ? tokens.successBg : tokens.warningBg,
              },
            ]}
          >
            {isBulkPricingApplied ? (
              <Text style={[styles.thresholdUnlockedText, { color: tokens.successText }]}>
                ✓ Wholesale Volume Unlocked (Min: {product.minBulkQty} units)
              </Text>
            ) : (
              <Text style={[styles.thresholdLockedText, { color: tokens.warningText }]}>
                💡 Add {neededForWholesale} more unit{neededForWholesale > 1 ? 's' : ''} to unlock wholesale price of {formatINR(product.wholesalePrice)}!
              </Text>
            )}
          </View>
        )}

        {/* Quantity Controls & Line Item Total */}
        <View style={[styles.itemFooter, { borderTopColor: tokens.border }]}>
          <TouchableOpacity
            onPress={() => removeFromCart(product.id)}
            style={styles.deleteBtn}
          >
            <Text style={[styles.deleteBtnText, { color: tokens.dangerText }]}>Remove</Text>
          </TouchableOpacity>

          <View
            style={[
              styles.stepperContainer,
              { backgroundColor: tokens.bg, borderColor: tokens.border },
            ]}
          >
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => updateQuantity(product.id, quantity - 1)}
            >
              <Text style={[styles.stepperBtnText, { color: tokens.text }]}>−</Text>
            </TouchableOpacity>

            <Text style={[styles.quantityText, { color: tokens.text }]}>{quantity}</Text>

            <TouchableOpacity
              style={[
                styles.stepperBtn,
                (isOutOfStock || atMaxStock) && styles.stepperBtnDisabled,
              ]}
              onPress={() => {
                if (isOutOfStock || atMaxStock) {
                  showWarning(
                    isOutOfStock ? 'Out of Stock' : 'Stock Limit Reached',
                    isOutOfStock
                      ? `${product.name} is currently out of stock.`
                      : `Only ${availableStock} unit(s) available in stock.`
                  );
                  return;
                }
                updateQuantity(product.id, quantity + 1);
              }}
              disabled={isOutOfStock || atMaxStock}
            >
              <Text
                style={[
                  styles.stepperBtnText,
                  { color: tokens.text },
                  (isOutOfStock || atMaxStock) && { color: tokens.textMuted },
                ]}
              >
                +
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.itemTotalText, { color: tokens.text }]}>
            {formatINR(totalPrice)}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View
      style={[
        styles.safeArea,
        { paddingTop: Math.max(insets.top, 16), backgroundColor: tokens.bg },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Screen Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: tokens.card, borderBottomColor: tokens.border },
        ]}
      >
        <View>
          <Text style={[styles.headerTitle, { color: tokens.text }]}>Shopping Cart</Text>
          <Text style={[styles.headerSubtitle, { color: tokens.subtext }]}>
            {totalItems} item{totalItems === 1 ? '' : 's'} in your order
          </Text>
        </View>
        {items.length > 0 && (
          <TouchableOpacity
            onPress={() =>
              showConfirm(
                'Clear Cart?',
                'Are you sure you want to remove all items from your shopping cart?',
                () => clearCart(),
                'Clear All',
                'Keep Items',
                true
              )
            }
            style={[styles.clearBtn, { backgroundColor: tokens.dangerBg }]}
          >
            <Text style={[styles.clearBtnText, { color: tokens.dangerText }]}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {items.length === 0 ? (
        <View style={[styles.emptyContainer, { backgroundColor: tokens.bg }]}>
          <Text style={styles.emptyIcon}>🛍️</Text>
          <Text style={[styles.emptyTitle, { color: tokens.text }]}>Your cart is empty</Text>
          <Text style={[styles.emptyDescription, { color: tokens.subtext }]}>
            Explore our water purifiers, pumps, dispensers, and replacement filter spares.
          </Text>
          <TouchableOpacity
            style={[styles.exploreBtn, { backgroundColor: tokens.primaryBtn }]}
            onPress={() => navigation.navigate('CatalogTab', { screen: 'CatalogList' })}
            activeOpacity={0.75}
          >
            <Text style={styles.exploreBtnText}>Browse Catalog</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(i) => i.product.id}
            renderItem={renderCartItem}
            contentContainerStyle={styles.listContent}
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            windowSize={5}
            removeClippedSubviews={true}
          />

          {/* Bottom Order Summary & Checkout Trigger */}
          <View
            style={[
              styles.summaryCard,
              { backgroundColor: tokens.card, borderTopColor: tokens.border },
            ]}
          >
            {totalSavings > 0 && (
              <View style={[styles.savingsBanner, { backgroundColor: tokens.successBg }]}>
                <Text style={[styles.savingsBannerText, { color: tokens.successText }]}>
                  🎉 You are saving {formatINR(totalSavings)} on wholesale bulk rates!
                </Text>
              </View>
            )}

            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: tokens.subtext }]}>Subtotal</Text>
              <Text style={[styles.summaryValue, { color: tokens.text }]}>
                {formatINR(totalAmount)}
              </Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: tokens.subtext }]}>
                Shipping &amp; Delivery
              </Text>
              <Text style={[styles.freeShippingText, { color: tokens.badgeGreen }]}>FREE</Text>
            </View>

            <View style={[styles.summaryRow, styles.totalRow, { borderTopColor: tokens.border }]}>
              <Text style={[styles.totalLabel, { color: tokens.text }]}>Total Payable</Text>
              <Text style={[styles.totalValue, { color: tokens.primary }]}>
                {formatINR(totalAmount)}
              </Text>
            </View>

            {hasStockIssue && (
              <View
                style={[
                  styles.stockIssueBanner,
                  { backgroundColor: tokens.dangerBg, borderColor: tokens.dangerBorder },
                ]}
              >
                <Text style={[styles.stockIssueText, { color: tokens.dangerText }]}>
                  Remove out-of-stock items or reduce quantities to available stock to checkout.
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.checkoutBtn,
                { backgroundColor: tokens.primaryBtn },
                hasStockIssue && [
                  styles.checkoutBtnDisabled,
                  { backgroundColor: tokens.cardSubtle },
                ],
              ]}
              onPress={() => {
                if (hasStockIssue) {
                  showWarning(
                    'Adjust Cart Stock',
                    'Please remove out-of-stock items or adjust quantities to available stock before proceeding.'
                  );
                  return;
                }
                if (!user) {
                  setPendingCheckout(true);
                  navigation.navigate('Login', { redirectTo: 'Checkout' });
                  return;
                }
                navigation.navigate('Checkout');
              }}
              disabled={hasStockIssue}
              activeOpacity={0.75}
            >
              <Text style={styles.checkoutBtnText}>
                {hasStockIssue ? 'Resolve Stock Limits' : 'Proceed to Checkout'}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface, // pure white behind status bar
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  clearBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
  listContent: {
    padding: 16,
    paddingBottom: 20,
  },
  cartCard: {
    backgroundColor: colors.surface, // pure white #FFFFFF
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  itemHeader: {
    flexDirection: 'row',
  },
  thumbnail: {
    width: 76,
    height: 76,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  categoryBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  wholesalePill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  wholesalePillText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.secondaryDark,
  },
  outOfStockPill: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  outOfStockPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#B91C1C',
  },
  lowStockPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  lowStockPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#B45309',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 18,
    marginBottom: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  unitPriceText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  strikethroughText: {
    fontSize: 12,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  dealerThresholdBanner: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  thresholdUnlocked: {
    backgroundColor: '#ECFDF5',
  },
  thresholdUnlockedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  thresholdLocked: {
    backgroundColor: '#FFFBEB',
  },
  thresholdLockedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D97706',
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  deleteBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  deleteBtnText: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '600',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepperBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  stepperBtnDisabled: {
    opacity: 0.4,
  },
  stepperBtnTextDisabled: {
    color: colors.textMuted,
  },
  quantityText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: 12,
  },
  itemTotalText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  emptyIcon: {
    fontSize: 54,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  emptyDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  exploreBtn: {
    backgroundColor: colors.primary, // sky-600 #0284C7
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: colors.surface,
    padding: 18,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  savingsBanner: {
    backgroundColor: '#D1FAE5',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  savingsBannerText: {
    color: '#059669',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  freeShippingText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#10B981',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginTop: 4,
    marginBottom: 14,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary, // sky-600 #0284C7
  },
  stockIssueBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  stockIssueText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  checkoutBtn: {
    backgroundColor: colors.primary,
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkoutBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});

export default CartScreen;
