/**
 * CheckoutScreen - Order Review, OpenStreetMap Delivery Address & Razorpay Test Payment
 * Writes order to Firestore and automatically triggers EmailJS + TextBee alerts.
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useModal } from '../context/ModalContext';
import { DeliveryAddress, Order } from '../types';
import { getDefaultAddress } from '../services/osmService';
import { getStripePublishableKey, PaymentOptions } from '../services/razorpayService';
import { sendOrderConfirmationEmail, sendOrderSmsAlert } from '../services/notifications';
import { collection, doc, getDoc, increment, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';
import { AddressPickerModal } from '../components/AddressPickerModal';
import { RazorpayCheckoutModal } from '../components/RazorpayCheckoutModal';

interface CheckoutScreenProps {
  navigation: any;
}

export const CheckoutScreen: React.FC<CheckoutScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { items, totalAmount, totalSavings, clearCart } = useCart();
  const { showWarning, showError } = useModal();
  const [address, setAddress] = useState<DeliveryAddress>(getDefaultAddress());
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [razorpayVisible, setRazorpayVisible] = useState(false);
  const [razorpayKey, setRazorpayKey] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState<Order | null>(null);

  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  const paymentOptions: PaymentOptions = {
    amount: totalAmount,
    description: `Califnco Water Purifier Order (${items.length} items)`,
    customerName: user?.name || 'Customer',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
  };

  const finalizeOrderAfterPayment = async (paymentId: string) => {
    setRazorpayVisible(false);
    setIsProcessing(true);

    try {
      const orderData: Omit<Order, 'id'> = {
        userId: user?.uid || '',
        userName: user?.name || 'Customer',
        userRole: user?.role || 'customer',
        items: items.map((i) => ({
          productId: i.product.id,
          name: i.product.name,
          price: i.unitPrice,
          quantity: i.quantity,
          imageUrl: i.product.imageUrl,
        })),
        totalAmount,
        paymentId,
        deliveryAddress: address,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };

      const orderId = await runTransaction(db, async (transaction) => {
        // Aggregate quantities by unique productId for multi-item safety
        const qtyByProductId = new Map<string, number>();
        items.forEach((cartItem) => {
          const prevQty = qtyByProductId.get(cartItem.product.id) ?? 0;
          qtyByProductId.set(cartItem.product.id, prevQty + cartItem.quantity);
        });

        // Firestore transactions require all reads before any writes
        const productEntries = await Promise.all(
          Array.from(qtyByProductId.entries()).map(async ([productId, qty]) => {
            const productRef = doc(db, 'products', productId);
            const snap = await transaction.get(productRef);
            return { productRef, qty, snap };
          })
        );

        const orderRef = doc(collection(db, 'orders'));
        transaction.set(orderRef, {
          ...orderData,
          createdAtServer: serverTimestamp(),
        });

        productEntries.forEach(({ productRef, qty, snap }) => {
          if (!snap.exists()) return;
          const rawStock = Number(snap.data()?.stock ?? 0);
          const currentStock = Math.max(0, rawStock);
          const deduction = Math.min(currentStock, qty);
          if (deduction > 0) {
            transaction.update(productRef, {
              stock: increment(-deduction),
            });
          } else if (rawStock < 0) {
            transaction.update(productRef, { stock: 0 });
          }
        });

        return orderRef.id;
      });

      const savedOrder: Order = {
        ...orderData,
        id: orderId,
      };

      // Trigger real EmailJS + TextBee notifications asynchronously
      if (user?.email) {
        sendOrderConfirmationEmail(savedOrder, user.email).catch((e) =>
          console.warn('Email confirmation notice:', e?.message || e)
        );
      }
      if (user?.phone) {
        sendOrderSmsAlert(savedOrder, user.phone).catch((e) =>
          console.warn('SMS alert notice:', e?.message || e)
        );
      }

      clearCart();
      setOrderPlaced(savedOrder);
    } catch (err: any) {
      showError(
        'Order Save Error',
        err?.message || 'Payment succeeded, but saving the order failed. Please contact support with Payment ID: ' + paymentId
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayNow = async () => {
    if (items.length === 0) {
      showWarning('Empty Cart', 'Please add items to cart before proceeding.');
      return;
    }

    const keyId = getStripePublishableKey();
    if (!keyId) {
      showError(
        'Payment Unavailable',
        'Payment gateway key is not configured. Please contact support.'
      );
      return;
    }

    setIsProcessing(true);
    try {
      const stockChecks = await Promise.all(
        items.map(async (cartItem) => {
          const snap = await getDoc(doc(db, 'products', cartItem.product.id));
          const liveStock = snap.exists()
            ? Math.max(0, Number(snap.data()?.stock ?? 0))
            : Math.max(0, Number(cartItem.product.stock ?? 0));
          return { cartItem, liveStock };
        })
      );

      for (const { cartItem, liveStock } of stockChecks) {
        if (liveStock <= 0) {
          showError(
            'Out of Stock',
            `${cartItem.product.name} is currently out of stock. Please remove it from your cart.`
          );
          return;
        }
        if (cartItem.quantity > liveStock) {
          showError(
            'Insufficient Stock',
            `Only ${liveStock} unit(s) of ${cartItem.product.name} available. Please update your cart quantity.`
          );
          return;
        }
      }

      setRazorpayKey(keyId);
      setRazorpayVisible(true);
    } catch (err: any) {
      showError(
        'Stock Verification Failed',
        err?.message || 'Unable to verify product availability right now.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // Order Success Screen View
  if (orderPlaced) {
    return (
      <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
        <StatusBar style="dark" />
        <View style={styles.successContainer}>
          <View style={styles.successIconBadge}>
            <Text style={styles.successCheckmark}>✓</Text>
          </View>

          <Text style={styles.successTitle}>Order Placed Successfully!</Text>
          <Text style={styles.successSubtitle}>
            Order ID: <Text style={styles.orderIdHighlight}>#{orderPlaced.id}</Text>
          </Text>

          <View style={styles.successReceiptCard}>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Transaction ID</Text>
              <Text style={styles.receiptValue}>{orderPlaced.paymentId}</Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Payment Method</Text>
              <Text style={styles.receiptValue}>Online Payment (UPI / Card)</Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Total Paid</Text>
              <Text style={styles.receiptTotal}>{formatINR(orderPlaced.totalAmount)}</Text>
            </View>

            <View style={styles.receiptDivider} />

            <Text style={styles.receiptLabel}>Delivery Destination</Text>
            <Text style={styles.receiptAddressText} numberOfLines={2}>
              {orderPlaced.deliveryAddress.text}
            </Text>
          </View>

          <View style={styles.alertNotifBox}>
            <Text style={styles.alertNotifTitle}>🔔 Order Confirmation Sent</Text>
            <Text style={styles.alertNotifText}>
              • Order receipt emailed to {user?.email || 'your email'}
            </Text>
            <Text style={styles.alertNotifText}>
              • Order update SMS sent to {user?.phone || 'your registered phone'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.ordersButton}
            onPress={() => navigation.navigate('Orders')}
            activeOpacity={0.8}
          >
            <Text style={styles.ordersButtonText}>View in Order History</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.continueShoppingBtn}
            onPress={() => navigation.navigate('CatalogList')}
            activeOpacity={0.7}
          >
            <Text style={styles.continueShoppingBtnText}>Return to Catalog</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar style="dark" />

      {/* Navigation Header */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Text style={styles.backButtonText}>← Back to Cart</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Secure Checkout</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Delivery Address Section */}
        <View style={styles.cardSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>📍 Delivery Address</Text>
            <TouchableOpacity
              onPress={() => setAddressModalVisible(true)}
              style={styles.changeAddressBtn}
            >
              <Text style={styles.changeAddressBtnText}>Change Location</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.addressDisplayCard}>
            <Text style={styles.addressName}>{user?.name || 'Customer'}</Text>
            <Text style={styles.addressText}>{address.text}</Text>

            <View style={styles.osmBadgeRow}>
              <View style={styles.osmBadge}>
                <Text style={styles.osmBadgeText}>
                  📍 Verified Location: {address.lat.toFixed(4)}, {address.lng.toFixed(4)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Order Summary Section */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>🛍️ Items in Order ({items.length})</Text>

          {items.map((item) => (
            <View key={item.product.id} style={styles.orderItemRow}>
              <View style={styles.itemTitleCol}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.product.name}
                </Text>
                <Text style={styles.itemSubtext}>
                  Qty: {item.quantity} × {formatINR(item.unitPrice)}
                </Text>
              </View>
              <Text style={styles.itemPrice}>{formatINR(item.totalPrice)}</Text>
            </View>
          ))}

          {totalSavings > 0 && (
            <View style={styles.savingsRow}>
              <Text style={styles.savingsLabel}>Wholesale Bulk Savings</Text>
              <Text style={styles.savingsValue}>−{formatINR(totalSavings)}</Text>
            </View>
          )}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Payable</Text>
            <Text style={styles.totalValue}>{formatINR(totalAmount)}</Text>
          </View>
        </View>

        {/* Payment Method Section */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>💳 Payment Gateway</Text>

          <View style={styles.paymentMethodCard}>
            <View style={styles.radioSelected}>
              <View style={styles.radioInner} />
            </View>
            <View style={styles.paymentInfo}>
              <Text style={styles.paymentTitle}>Online Payment</Text>
              <Text style={styles.paymentSubtitle}>
                Supports UPI, Credit/Debit Cards, NetBanking, and Wallets
              </Text>
            </View>
            <View style={styles.testBadge}>
              <Text style={styles.testBadgeText}>SECURE</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Pay Button */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={styles.bottomTotalCol}>
          <Text style={styles.bottomTotalLabel}>Total Amount</Text>
          <Text style={styles.bottomTotalValue}>{formatINR(totalAmount)}</Text>
        </View>

        <TouchableOpacity
          style={[styles.payButton, isProcessing && styles.buttonDisabled]}
          onPress={handlePayNow}
          disabled={isProcessing}
          activeOpacity={0.85}
        >
          {isProcessing ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.payButtonText}>Pay &amp; Place Order</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Address Search Modal */}
      <AddressPickerModal
        visible={addressModalVisible}
        initialAddress={address}
        onSelectAddress={(newAddr) => setAddress(newAddr)}
        onClose={() => setAddressModalVisible(false)}
      />

      {/* Checkout Payment Modal */}
      <RazorpayCheckoutModal
        visible={razorpayVisible}
        keyId={razorpayKey}
        options={paymentOptions}
        onSuccess={finalizeOrderAfterPayment}
        onError={(msg) => {
          setRazorpayVisible(false);
          showError('Payment Failed', msg);
        }}
        onCancel={() => {
          setRazorpayVisible(false);
          showWarning('Payment Cancelled', 'Your payment was cancelled. No order has been placed.');
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface, // pure white behind status bar
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 110,
  },
  cardSection: {
    backgroundColor: colors.surface, // pure white #FFFFFF
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  changeAddressBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#E0F2FE',
    borderRadius: 6,
  },
  changeAddressBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  addressDisplayCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addressName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  addressText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  osmBadgeRow: {
    flexDirection: 'row',
  },
  osmBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  osmBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.primary,
  },
  orderItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  itemTitleCol: {
    flex: 1,
    marginRight: 10,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  itemSubtext: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  savingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  savingsLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  savingsValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary, // sky-600 #0284C7
  },
  paymentMethodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginTop: 10,
  },
  radioSelected: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  paymentSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  testBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
  },
  testBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  bottomTotalCol: {
    flex: 1,
  },
  bottomTotalLabel: {
    fontSize: 11,
    color: colors.textMuted,
  },
  bottomTotalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  payButton: {
    flex: 1.3,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.secondary, // emerald-500 #10B981
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  payButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  // Success confirmation styles
  successContainer: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successIconBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#D1FAE5',
    borderWidth: 3,
    borderColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successCheckmark: {
    fontSize: 32,
    color: '#059669',
    fontWeight: '900',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 20,
  },
  orderIdHighlight: {
    fontWeight: '800',
    color: colors.primary,
  },
  successReceiptCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  receiptLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  receiptValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  receiptTotal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  receiptDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 10,
  },
  receiptAddressText: {
    fontSize: 12,
    color: colors.textPrimary,
    lineHeight: 16,
  },
  alertNotifBox: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  alertNotifTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
    marginBottom: 4,
  },
  alertNotifText: {
    fontSize: 11,
    color: '#166534',
    lineHeight: 16,
  },
  ordersButton: {
    width: '100%',
    height: 48,
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  ordersButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  continueShoppingBtn: {
    width: '100%',
    paddingVertical: 12,
    alignItems: 'center',
  },
  continueShoppingBtnText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
});

export default CheckoutScreen;
