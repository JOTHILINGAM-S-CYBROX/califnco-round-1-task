/**
 * OrdersScreen - Real-Time Customer & Dealer Order History & Live Tracking
 * Clickable order cards open a visual step-by-step Order Tracking Timeline.
 * Verified product rating & review is strictly gated behind `Delivered` status.
 */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  ScrollView,
  Image,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  getDocs,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNetwork, OFFLINE_ACTION_MESSAGE } from '../context/NetworkContext';
import { ToastBanner, ToastType } from '../components/ToastBanner';
import { db } from '../services/firebase';
import { Order, OrderItem, OrderStatus, ProductReview } from '../types';

interface OrdersScreenProps {
  navigation: any;
}

interface ReviewTarget {
  orderId: string;
  orderRefCode: string;
  item: OrderItem;
}

interface TrackingStep {
  key: OrderStatus;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const TRACKING_STEPS: TrackingStep[] = [
  {
    key: 'Pending',
    title: 'Order Placed',
    subtitle: 'Confirmed & received by Califnco',
    icon: 'receipt-outline',
  },
  {
    key: 'Processing',
    title: 'Processing',
    subtitle: 'Preparing & quality check',
    icon: 'construct-outline',
  },
  {
    key: 'Shipped',
    title: 'Shipped',
    subtitle: 'Out for delivery to your address',
    icon: 'car-outline',
  },
  {
    key: 'Delivered',
    title: 'Delivered',
    subtitle: 'Completed & handed over',
    icon: 'checkmark-done-outline',
  },
];

const STATUS_STEP_INDEX: Record<Exclude<OrderStatus, 'Cancelled'>, number> = {
  Pending: 0,
  Processing: 1,
  Shipped: 2,
  Delivered: 3,
};

const formatOrderRef = (orderId?: string): string => {
  const cleaned = (orderId || '').trim();
  if (!cleaned) return 'CAL-ORDER';
  return `CAL-${cleaned.slice(-6).toUpperCase()}`;
};

const getOrderTimeMs = (createdAt: any): number => {
  if (!createdAt) return 0;
  if (typeof createdAt?.toDate === 'function') {
    return createdAt.toDate().getTime();
  }
  const parsed = new Date(createdAt).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const formatOrderDate = (createdAt: any): string => {
  const ms = getOrderTimeMs(createdAt);
  if (!ms) return 'Recent';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

export const OrdersScreen: React.FC<OrdersScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { isDark, tokens } = useTheme();
  const { isOnline, checkIsOnline } = useNetwork();

  const [toast, setToast] = useState<{
    visible: boolean;
    type: ToastType;
    title: string;
    message: string;
  }>({ visible: false, type: 'info', title: '', message: '' });

  const showToast = useCallback((type: ToastType, title: string, message: string) => {
    setToast({ visible: true, type, title, message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected Order for Details & Live Tracking Modal
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Track which (orderId, productId) or legacy productIds have been reviewed by this user
  const [reviewedOrderProductKeys, setReviewedOrderProductKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [reviewedLegacyProductIds, setReviewedLegacyProductIds] = useState<Set<string>>(
    () => new Set()
  );
  const [optimisticReviewedKeys, setOptimisticReviewedKeys] = useState<Set<string>>(
    () => new Set()
  );

  // Rate & Review Modal State
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const submittingReviewRef = useRef(false);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const currentUserId = user.uid || (user as any).id;
      const q = query(collection(db, 'orders'), where('userId', '==', currentUserId));

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: Order[] = [];
          const seenIds = new Set<string>();

          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as Order;
            const orderId = docSnap.id;
            if (!seenIds.has(orderId)) {
              seenIds.add(orderId);
              list.push({ ...data, id: orderId });
            }
          });

          list.sort((a, b) => getOrderTimeMs(b.createdAt) - getOrderTimeMs(a.createdAt));
          setOrders(list);
          setLoading(false);
        },
        (err) => {
          console.warn('Orders listener notice:', err.message);
          setOrders([]);
          setLoading(false);
        }
      );

      return () => unsubscribe();
    } catch {
      setOrders([]);
      setLoading(false);
    }
  }, [user]);

  // Listen to this user's submitted reviews so items show "Reviewed ✓"
  useEffect(() => {
    if (!user) {
      setReviewedOrderProductKeys(new Set());
      setReviewedLegacyProductIds(new Set());
      setOptimisticReviewedKeys(new Set());
      return;
    }

    const currentUserId = user.uid || (user as any).id;
    const reviewsQuery = query(
      collection(db, 'reviews'),
      where('userId', '==', currentUserId)
    );

    const unsubscribe = onSnapshot(
      reviewsQuery,
      (snapshot) => {
        const orderProdKeys = new Set<string>();
        const legacyProdIds = new Set<string>();

        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Partial<ProductReview>;
          if (!data.productId) return;
          if (data.orderId) {
            orderProdKeys.add(`${data.orderId}::${data.productId}`);
          } else {
            legacyProdIds.add(data.productId);
          }
        });

        setReviewedOrderProductKeys(orderProdKeys);
        setReviewedLegacyProductIds(legacyProdIds);
      },
      () => {
        // Ignore non-fatal listener notices
      }
    );

    return () => unsubscribe();
  }, [user]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const isItemReviewed = useCallback(
    (orderId: string | undefined, productId: string): boolean => {
      if (!orderId || !productId) return false;
      const key = `${orderId}::${productId}`;
      return (
        optimisticReviewedKeys.has(key) ||
        reviewedOrderProductKeys.has(key) ||
        reviewedLegacyProductIds.has(productId)
      );
    },
    [optimisticReviewedKeys, reviewedOrderProductKeys, reviewedLegacyProductIds]
  );

  const openReviewModal = useCallback((order: Order, item: OrderItem) => {
    if (!order.id || order.status !== 'Delivered') return;
    setReviewTarget({
      orderId: order.id,
      orderRefCode: formatOrderRef(order.id),
      item,
    });
    setReviewRating(5);
    setReviewComment('');
  }, []);

  const handleSubmitReview = async () => {
    if (!user || !reviewTarget || submittingReviewRef.current || submittingReview) return;

    const trimmedComment = reviewComment.trim();
    if (!trimmedComment) {
      showToast('error', 'Feedback Required', 'Write a short review before submitting.');
      return;
    }

    if (!isOnline || !(await checkIsOnline())) {
      showToast('error', 'Offline', OFFLINE_ACTION_MESSAGE);
      return;
    }

    submittingReviewRef.current = true;
    setSubmittingReview(true);

    const currentUserId = user.uid || (user as any).id;
    const { orderId, item } = reviewTarget;

    try {
      const reviewPayload: Omit<ProductReview, 'id'> = {
        productId: item.productId,
        orderId,
        userId: currentUserId,
        userName: user.name?.trim() || 'Verified Buyer',
        rating: reviewRating,
        comment: trimmedComment,
        verifiedPurchase: true,
        createdAt: new Date().toISOString(),
      };

      await addDoc(collection(db, 'reviews'), reviewPayload);

      // Recalculate product's average rating & reviewCount from live reviews
      try {
        const productReviewsSnap = await getDocs(
          query(collection(db, 'reviews'), where('productId', '==', item.productId))
        );
        let ratingSum = 0;
        let reviewCount = 0;
        productReviewsSnap.forEach((revDoc) => {
          const rVal = Number(revDoc.data()?.rating ?? 0);
          if (rVal > 0) {
            ratingSum += rVal;
            reviewCount += 1;
          }
        });

        if (reviewCount > 0) {
          const avgRating = Number((ratingSum / reviewCount).toFixed(1));
          await updateDoc(doc(db, 'products', item.productId), {
            rating: avgRating,
            reviewCount,
          });
        }
      } catch {
        // Ignore if product document is unavailable
      }

      const key = `${orderId}::${item.productId}`;
      setOptimisticReviewedKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });

      setReviewTarget(null);
      setReviewComment('');
      setReviewRating(5);

      showToast(
        'success',
        'Review Submitted',
        `Thank you for rating ${item.name}!`
      );
    } catch (err: any) {
      showToast(
        'error',
        'Submission Failed',
        err?.message || 'Unable to save your review right now.'
      );
    } finally {
      submittingReviewRef.current = false;
      setSubmittingReview(false);
    }
  };

  const getStatusBadgeStyle = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return {
          bg: tokens.successBg,
          text: tokens.successText,
          border: tokens.successBorder,
        };
      case 'Shipped':
        return {
          bg: tokens.purpleBg,
          text: tokens.purpleText,
          border: tokens.infoBorder,
        };
      case 'Processing':
        return {
          bg: tokens.infoBg,
          text: tokens.infoText,
          border: tokens.infoBorder,
        };
      case 'Cancelled':
        return {
          bg: tokens.dangerBg,
          text: tokens.dangerText,
          border: tokens.dangerBorder,
        };
      case 'Pending':
      default:
        return {
          bg: tokens.warningBg,
          text: tokens.warningText,
          border: tokens.warningBorder,
        };
    }
  };

  const renderOrderItem = useCallback(
    ({ item }: { item: Order }) => {
      const badge = getStatusBadgeStyle(item.status);
      const dateFormatted = formatOrderDate(item.createdAt);
      const orderRef = formatOrderRef(item.id);
      const isDelivered = item.status === 'Delivered';

      return (
        <TouchableOpacity
          style={[
            styles.orderCard,
            { backgroundColor: tokens.card, borderColor: tokens.border },
          ]}
          onPress={() => setSelectedOrderId(item.id || null)}
          activeOpacity={0.75}
        >
          {/* Card Header */}
          <View style={[styles.cardHeader, { borderBottomColor: tokens.border }]}>
            <View style={styles.headerLeftCol}>
              <Text style={[styles.orderIdText, { color: tokens.text }]}>#{orderRef}</Text>
              <Text style={[styles.orderDateText, { color: tokens.textMuted }]}>
                {dateFormatted}
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                { backgroundColor: badge.bg, borderColor: badge.border },
              ]}
            >
              <Text style={[styles.statusText, { color: badge.text }]}>
                {item.status.toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Line Items List */}
          <View
            style={[
              styles.itemsSection,
              {
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : tokens.card,
                borderRadius: 10,
                paddingHorizontal: isDark ? 10 : 0,
                marginVertical: 4,
              },
            ]}
          >
            {(item.items || []).map((prod, idx) => (
              <View
                key={`${prod.productId || idx}-${idx}`}
                style={[
                  styles.itemRow,
                  idx < (item.items || []).length - 1 && {
                    paddingBottom: 6,
                    marginBottom: 6,
                    borderBottomWidth: 1,
                    borderBottomColor: tokens.border,
                  },
                ]}
              >
                <Text style={[styles.itemName, { color: tokens.text }]} numberOfLines={1}>
                  • {prod.name}
                </Text>
                <Text style={[styles.itemQtyPrice, { color: tokens.subtext }]}>
                  {prod.quantity} × {formatINR(prod.price)}
                </Text>
              </View>
            ))}
          </View>

          {/* Card Footer Details */}
          <View style={[styles.cardFooter, { borderTopColor: tokens.border }]}>
            <View style={styles.addressCol}>
              <Text style={[styles.addressLabel, { color: tokens.textMuted }]}>Destination:</Text>
              <Text style={[styles.addressText, { color: tokens.subtext }]} numberOfLines={1}>
                {item.deliveryAddress?.text || 'Address pending'}
              </Text>
            </View>

            <View style={styles.amountCol}>
              <Text style={[styles.amountLabel, { color: tokens.textMuted }]}>Total Paid</Text>
              <Text style={[styles.amountValue, { color: tokens.primary }]}>
                {formatINR(item.totalAmount)}
              </Text>
            </View>
          </View>

          {/* Track Order Footer Hint */}
          <View style={[styles.txnRow, { borderTopColor: tokens.border }]}>
            <Text style={[styles.txnText, { color: tokens.textMuted }]} numberOfLines={1}>
              Payment: {item.paymentId || 'N/A'}
            </Text>
            <Text style={[styles.trackLinkText, { color: tokens.primary }]}>Track Order →</Text>
          </View>

          {/* Delivered-Only Inline Feedback Section */}
          {isDelivered && item.items && item.items.length > 0 && (
            <View
              style={[
                styles.cardFeedbackSection,
                {
                  backgroundColor: tokens.infoBg,
                  borderColor: tokens.infoBorder,
                },
              ]}
            >
              <View style={styles.cardFeedbackHeader}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={[styles.cardFeedbackTitle, { color: tokens.text }]}>
                  Share Feedback / Rate Product
                </Text>
              </View>

              {item.items.map((prod, idx) => {
                const reviewed = isItemReviewed(item.id, prod.productId);
                return (
                  <View
                    key={`${prod.productId || idx}-rate`}
                    style={[
                      styles.cardFeedbackRow,
                      { borderBottomColor: tokens.border },
                      idx === item.items.length - 1 && styles.cardFeedbackRowLast,
                    ]}
                  >
                    <Text
                      style={[styles.cardFeedbackItemName, { color: tokens.text }]}
                      numberOfLines={1}
                    >
                      {prod.name}
                    </Text>

                    {reviewed ? (
                      <View
                        style={[styles.reviewedPill, { backgroundColor: tokens.successBg }]}
                      >
                        <Text style={[styles.reviewedPillText, { color: tokens.successText }]}>
                          Reviewed ✓
                        </Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={[styles.rateBtn, { backgroundColor: tokens.primaryBtn }]}
                        onPress={() => openReviewModal(item, prod)}
                        activeOpacity={0.75}
                      >
                        <Text style={styles.rateBtnText}>Rate &amp; Review</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </TouchableOpacity>
      );
    },
    [isItemReviewed, openReviewModal, tokens, isDark]
  );

  const keyExtractor = useCallback(
    (item: Order, index: number) => `${item.id || 'ord'}-${index}`,
    []
  );

  const renderTrackingModal = () => {
    if (!selectedOrder) return null;

    const badge = getStatusBadgeStyle(selectedOrder.status);
    const isCancelled = selectedOrder.status === 'Cancelled';
    const isDelivered = selectedOrder.status === 'Delivered';
    const currentStepIdx = isCancelled
      ? -1
      : STATUS_STEP_INDEX[selectedOrder.status as Exclude<OrderStatus, 'Cancelled'>] ?? 0;

    return (
      <Modal
        visible={Boolean(selectedOrder)}
        animationType="slide"
        onRequestClose={() => setSelectedOrderId(null)}
      >
        <View
          style={[
            styles.modalSafeArea,
            {
              backgroundColor: tokens.bg,
              paddingTop: Math.max(insets.top, 14),
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <StatusBar style={isDark ? 'light' : 'dark'} />

          {/* Modal Top Header */}
          <View
            style={[
              styles.modalHeader,
              { backgroundColor: tokens.card, borderBottomColor: tokens.border },
            ]}
          >
            <View>
              <Text style={[styles.modalTitle, { color: tokens.text }]}>
                Order Details &amp; Live Tracking
              </Text>
              <Text style={[styles.modalSubtitle, { color: tokens.subtext }]}>
                Ref #{formatOrderRef(selectedOrder.id)} • {formatOrderDate(selectedOrder.createdAt)}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.modalCloseBtn, { backgroundColor: tokens.cardSubtle }]}
              onPress={() => setSelectedOrderId(null)}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color={tokens.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Reference & Status Card */}
            <View
              style={[
                styles.modalCard,
                { backgroundColor: tokens.card, borderColor: tokens.border },
              ]}
            >
              <View style={styles.modalRefTopRow}>
                <View>
                  <Text style={[styles.modalRefLabel, { color: tokens.textMuted }]}>
                    ORDER REFERENCE
                  </Text>
                  <Text style={[styles.modalRefCode, { color: tokens.text }]}>
                    #{formatOrderRef(selectedOrder.id)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: badge.bg, borderColor: badge.border },
                  ]}
                >
                  <Text style={[styles.statusText, { color: badge.text }]}>
                    {selectedOrder.status.toUpperCase()}
                  </Text>
                </View>
              </View>
              <Text style={[styles.modalOrderFullId, { color: tokens.textMuted }]}>
                Order ID: {selectedOrder.id}
              </Text>
            </View>

            {/* Visual Status Timeline OR Cancelled Banner */}
            <View
              style={[
                styles.modalCard,
                { backgroundColor: tokens.card, borderColor: tokens.border },
              ]}
            >
              <Text style={[styles.modalSectionTitle, { color: tokens.text }]}>
                Order Status Timeline
              </Text>

              {isCancelled ? (
                <View
                  style={[
                    styles.cancelledBanner,
                    { backgroundColor: tokens.dangerBg, borderColor: tokens.dangerBorder },
                  ]}
                >
                  <Ionicons name="close-circle" size={24} color={tokens.dangerText} />
                  <View style={styles.cancelledTextCol}>
                    <Text style={[styles.cancelledTitle, { color: tokens.dangerText }]}>
                      Order Cancelled
                    </Text>
                    <Text style={[styles.cancelledDesc, { color: tokens.subtext }]}>
                      This order has been cancelled. If you paid online, any eligible refund will be processed to your original payment method.
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.timelineWrap}>
                  {TRACKING_STEPS.map((step, index) => {
                    const isCompleted =
                      index < currentStepIdx ||
                      (selectedOrder.status === 'Delivered' && index === TRACKING_STEPS.length - 1);
                    const isActive =
                      index === currentStepIdx && selectedOrder.status !== 'Delivered';
                    const isLast = index === TRACKING_STEPS.length - 1;

                    const circleBg = isCompleted
                      ? tokens.badgeGreen
                      : isActive
                        ? tokens.primaryBtn
                        : tokens.cardSubtle;
                    const ringBg = isCompleted
                      ? tokens.successBg
                      : isActive
                        ? tokens.infoBg
                        : tokens.bg;
                    const lineColor = index < currentStepIdx ? tokens.badgeGreen : tokens.border;

                    return (
                      <View key={step.key} style={styles.timelineRow}>
                        {/* Left Stepper Node + Connector */}
                        <View style={styles.timelineNodeCol}>
                          <View style={[styles.timelineRing, { backgroundColor: ringBg }]}>
                            <View style={[styles.timelineCircle, { backgroundColor: circleBg }]}>
                              <Ionicons
                                name={isCompleted ? 'checkmark' : step.icon}
                                size={15}
                                color={isCompleted || isActive ? '#FFFFFF' : tokens.textMuted}
                              />
                            </View>
                          </View>
                          {!isLast && (
                            <View
                              style={[
                                styles.timelineConnector,
                                { backgroundColor: lineColor },
                              ]}
                            />
                          )}
                        </View>

                        {/* Right Step Content */}
                        <View style={styles.timelineTextCol}>
                          <View style={styles.timelineTitleRow}>
                            <Text
                              style={[
                                styles.timelineTitle,
                                { color: tokens.subtext },
                                isCompleted && { color: tokens.successText },
                                isActive && { color: tokens.primary },
                              ]}
                            >
                              {step.title}
                            </Text>
                            {isActive && (
                              <View style={[styles.currentPill, { backgroundColor: tokens.infoBg }]}>
                                <Text style={[styles.currentPillText, { color: tokens.infoText }]}>
                                  IN PROGRESS
                                </Text>
                              </View>
                            )}
                            {isCompleted && (
                              <Text style={[styles.doneLabel, { color: tokens.successText }]}>
                                ✓ Done
                              </Text>
                            )}
                          </View>
                          <Text style={[styles.timelineSubtitle, { color: tokens.textMuted }]}>
                            {step.subtitle}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Itemized Products */}
            <View
              style={[
                styles.modalCard,
                { backgroundColor: tokens.card, borderColor: tokens.border },
              ]}
            >
              <Text style={[styles.modalSectionTitle, { color: tokens.text }]}>
                Items Ordered ({selectedOrder.items?.length || 0})
              </Text>

              {(selectedOrder.items || []).map((prod, idx) => (
                <View
                  key={`${prod.productId || idx}-detail`}
                  style={[
                    styles.detailItemRow,
                    { borderBottomColor: tokens.border },
                    idx === (selectedOrder.items?.length || 0) - 1 && styles.detailItemRowLast,
                  ]}
                >
                  {prod.imageUrl ? (
                    <Image
                      source={{ uri: prod.imageUrl }}
                      style={[styles.detailItemThumb, { backgroundColor: tokens.cardSubtle }]}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.detailItemThumb,
                        styles.detailItemThumbFallback,
                        { backgroundColor: tokens.infoBg },
                      ]}
                    >
                      <Ionicons name="water-outline" size={20} color={tokens.primary} />
                    </View>
                  )}

                  <View style={styles.detailItemInfo}>
                    <Text style={[styles.detailItemName, { color: tokens.text }]} numberOfLines={2}>
                      {prod.name}
                    </Text>
                    <Text style={[styles.detailItemMeta, { color: tokens.subtext }]}>
                      Qty: {prod.quantity} × {formatINR(prod.price)}
                    </Text>
                  </View>

                  <Text style={[styles.detailItemTotal, { color: tokens.text }]}>
                    {formatINR(prod.price * prod.quantity)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Delivery Address & Payment Summary */}
            <View
              style={[
                styles.modalCard,
                { backgroundColor: tokens.card, borderColor: tokens.border },
              ]}
            >
              <Text style={[styles.modalSectionTitle, { color: tokens.text }]}>
                Delivery &amp; Payment
              </Text>

              <View style={styles.infoBlock}>
                <Text style={[styles.infoLabel, { color: tokens.textMuted }]}>
                  Delivery Address
                </Text>
                <Text style={[styles.infoValue, { color: tokens.text }]}>
                  {selectedOrder.deliveryAddress?.text || 'Address pending'}
                </Text>
              </View>

              <View style={[styles.summaryDivider, { backgroundColor: tokens.border }]} />

              <View style={styles.paymentRow}>
                <Text style={[styles.infoLabel, { color: tokens.textMuted }]}>Payment ID</Text>
                <Text style={[styles.paymentIdMono, { color: tokens.subtext }]}>
                  {selectedOrder.paymentId || 'N/A'}
                </Text>
              </View>

              <View style={styles.paymentRow}>
                <Text style={[styles.totalPaidLabel, { color: tokens.text }]}>Total Paid</Text>
                <Text style={[styles.totalPaidValue, { color: tokens.primary }]}>
                  {formatINR(selectedOrder.totalAmount)}
                </Text>
              </View>
            </View>

            {/* Delivered-Only Share Feedback / Rate Product Card inside Detail Modal */}
            {isDelivered && selectedOrder.items && selectedOrder.items.length > 0 && (
              <View
                style={[
                  styles.modalFeedbackCard,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <View style={styles.modalFeedbackHeader}>
                  <View
                    style={[styles.modalFeedbackIconWrap, { backgroundColor: tokens.warningBg }]}
                  >
                    <Ionicons name="star" size={16} color={tokens.warningText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalFeedbackTitle, { color: tokens.text }]}>
                      Share Feedback / Rate Product
                    </Text>
                    <Text style={[styles.modalFeedbackSubtitle, { color: tokens.subtext }]}>
                      Your order is delivered. Rate your products to help fellow buyers.
                    </Text>
                  </View>
                </View>

                {selectedOrder.items.map((prod, idx) => {
                  const reviewed = isItemReviewed(selectedOrder.id, prod.productId);
                  return (
                    <View
                      key={`${prod.productId || idx}-modal-rate`}
                      style={[
                        styles.modalFeedbackItemRow,
                        { borderBottomColor: tokens.border },
                        idx === selectedOrder.items.length - 1 &&
                          styles.modalFeedbackItemRowLast,
                      ]}
                    >
                      {prod.imageUrl ? (
                        <Image
                          source={{ uri: prod.imageUrl }}
                          style={[styles.feedbackThumb, { backgroundColor: tokens.cardSubtle }]}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.feedbackThumb,
                            styles.detailItemThumbFallback,
                            { backgroundColor: tokens.infoBg },
                          ]}
                        >
                          <Ionicons name="water-outline" size={16} color={tokens.primary} />
                        </View>
                      )}

                      <Text
                        style={[styles.modalFeedbackItemName, { color: tokens.text }]}
                        numberOfLines={2}
                      >
                        {prod.name}
                      </Text>

                      {reviewed ? (
                        <View
                          style={[styles.reviewedPill, { backgroundColor: tokens.successBg }]}
                        >
                          <Text style={[styles.reviewedPillText, { color: tokens.successText }]}>
                            Reviewed ✓
                          </Text>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={[styles.rateBtn, { backgroundColor: tokens.primaryBtn }]}
                          onPress={() => openReviewModal(selectedOrder, prod)}
                          activeOpacity={0.75}
                        >
                          <Text style={styles.rateBtnText}>Rate &amp; Review</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    );
  };

  const renderRateReviewModal = () => {
    if (!reviewTarget) return null;

    return (
      <Modal
        visible={Boolean(reviewTarget)}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          if (!submittingReview) setReviewTarget(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.reviewModalBackdrop}
        >
          <ToastBanner
            visible={toast.visible}
            type={toast.type}
            title={toast.title}
            message={toast.message}
            onDismiss={dismissToast}
          />
          <View
            style={[
              styles.reviewModalCard,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
          >
            <View style={styles.reviewModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewModalTitle, { color: tokens.text }]}>
                  Rate &amp; Review
                </Text>
                <Text style={[styles.reviewModalOrderRef, { color: tokens.subtext }]}>
                  Delivered Order #{reviewTarget.orderRefCode}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (!submittingReview) setReviewTarget(null);
                }}
                style={[styles.reviewModalCloseBtn, { backgroundColor: tokens.cardSubtle }]}
                activeOpacity={0.75}
                disabled={submittingReview}
              >
                <Ionicons name="close" size={18} color={tokens.subtext} />
              </TouchableOpacity>
            </View>

            {/* Product Preview */}
            <View style={[styles.reviewProductStrip, { backgroundColor: tokens.bg }]}>
              {reviewTarget.item.imageUrl ? (
                <Image
                  source={{ uri: reviewTarget.item.imageUrl }}
                  style={[styles.reviewProductThumb, { backgroundColor: tokens.cardSubtle }]}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    styles.reviewProductThumb,
                    styles.detailItemThumbFallback,
                    { backgroundColor: tokens.infoBg },
                  ]}
                >
                  <Ionicons name="water-outline" size={18} color={tokens.primary} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewProductName, { color: tokens.text }]} numberOfLines={2}>
                  {reviewTarget.item.name}
                </Text>
                <View style={[styles.verifiedOrderTag, { backgroundColor: tokens.successBg }]}>
                  <Text style={[styles.verifiedOrderTagText, { color: tokens.successText }]}>
                    ✓ Verified Delivered Purchase
                  </Text>
                </View>
              </View>
            </View>

            {/* 1-5 Star Selector */}
            <Text style={[styles.starPromptLabel, { color: tokens.text }]}>Your Rating</Text>
            <View style={styles.starSelectorRow}>
              {[1, 2, 3, 4, 5].map((starVal) => {
                const active = starVal <= reviewRating;
                return (
                  <TouchableOpacity
                    key={starVal}
                    onPress={() => setReviewRating(starVal)}
                    activeOpacity={0.75}
                    style={styles.starTapBtn}
                    disabled={submittingReview}
                  >
                    <Text
                      style={[
                        styles.starChar,
                        active
                          ? styles.starCharActive
                          : [styles.starCharInactive, { color: tokens.border }],
                      ]}
                    >
                      ★
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <Text style={[styles.starScoreText, { color: tokens.subtext }]}>
                {reviewRating} / 5
              </Text>
            </View>

            {/* Review Comment */}
            <Text style={[styles.starPromptLabel, { color: tokens.text }]}>Your Experience</Text>
            <TextInput
              style={[
                styles.reviewTextInput,
                {
                  backgroundColor: tokens.inputBg,
                  borderColor: tokens.border,
                  color: tokens.text,
                },
              ]}
              placeholder="Share water quality, build finish, or delivery experience..."
              placeholderTextColor={tokens.textMuted}
              value={reviewComment}
              onChangeText={(text) => {
                dismissToast();
                setReviewComment(text);
              }}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              maxLength={500}
              editable={!submittingReview}
            />

            {/* Submit Button */}
            <TouchableOpacity
              style={[
                styles.submitReviewBtn,
                { backgroundColor: tokens.primaryBtn },
                submittingReview && styles.submitReviewBtnDisabled,
              ]}
              onPress={handleSubmitReview}
              disabled={submittingReview}
              activeOpacity={0.75}
            >
              {submittingReview ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitReviewBtnText}>Submit Verified Review</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
      <ToastBanner
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onDismiss={dismissToast}
      />

      <View
        style={[
          styles.header,
          { backgroundColor: tokens.card, borderBottomColor: tokens.border },
        ]}
      >
        <Text style={[styles.headerTitle, { color: tokens.text }]}>Order History</Text>
        <Text style={[styles.headerSubtitle, { color: tokens.subtext }]}>
          Real-time tracking of water purifiers &amp; bulk shipments
        </Text>
      </View>

      {!user ? (
        <View style={[styles.promptWrap, { backgroundColor: tokens.bg }]}>
          <View
            style={[
              styles.promptCard,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
          >
            <View style={[styles.promptIconCircle, { backgroundColor: tokens.infoBg }]}>
              <Text style={styles.promptIcon}>📦</Text>
            </View>
            <Text style={[styles.promptTitle, { color: tokens.text }]}>
              Sign in to view your orders
            </Text>
            <Text style={[styles.promptDescription, { color: tokens.subtext }]}>
              Track live delivery updates, payment receipts, and reorder water purifiers or spares anytime.
            </Text>
            <TouchableOpacity
              style={[styles.promptPrimaryBtn, { backgroundColor: tokens.primaryBtn }]}
              onPress={() => navigation.navigate('Login', { redirectTo: 'Orders' })}
              activeOpacity={0.75}
            >
              <Text style={styles.promptPrimaryBtnText}>Sign In / Register</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.promptSecondaryBtn,
                { backgroundColor: tokens.cardSubtle, borderColor: tokens.border },
              ]}
              onPress={() => navigation.navigate('CatalogTab')}
              activeOpacity={0.75}
            >
              <Text style={[styles.promptSecondaryBtnText, { color: tokens.subtext }]}>
                Browse Catalog
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : loading ? (
        <View style={[styles.centerContainer, { backgroundColor: tokens.bg }]}>
          <ActivityIndicator size="large" color={tokens.primary} />
          <Text style={[styles.loadingText, { color: tokens.subtext }]}>Loading Orders...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={[styles.emptyContainer, { backgroundColor: tokens.bg }]}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={[styles.emptyTitle, { color: tokens.text }]}>No orders placed yet</Text>
          <Text style={[styles.emptyDescription, { color: tokens.subtext }]}>
            You haven't placed any orders yet. Explore our water purifier catalog to make your first purchase.
          </Text>
          <TouchableOpacity
            style={[styles.browseButton, { backgroundColor: tokens.primaryBtn }]}
            onPress={() => navigation.navigate('CatalogTab')}
            activeOpacity={0.75}
          >
            <Text style={styles.browseButtonText}>Explore Catalog</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={keyExtractor}
          renderItem={renderOrderItem}
          contentContainerStyle={[
            styles.listContent,
            { flexGrow: 1, backgroundColor: tokens.bg },
          ]}
          style={{ flex: 1, backgroundColor: tokens.bg }}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={true}
        />
      )}

      {renderTrackingModal()}
      {renderRateReviewModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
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
  promptWrap: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    padding: 20,
  },
  promptCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  promptIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  promptIcon: {
    fontSize: 26,
  },
  promptTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  promptDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  promptPrimaryBtn: {
    width: '100%',
    height: 46,
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  promptPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  promptSecondaryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  promptSecondaryBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  orderCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeftCol: {
    flex: 1,
    marginRight: 10,
  },
  orderIdText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  orderDateText: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  itemsSection: {
    paddingVertical: 10,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemName: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '500',
    marginRight: 8,
  },
  itemQtyPrice: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  addressCol: {
    flex: 1,
    marginRight: 10,
  },
  addressLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
  addressText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  amountLabel: {
    fontSize: 10,
    color: colors.textMuted,
  },
  amountValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  txnRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  txnText: {
    flex: 1,
    fontSize: 10,
    color: colors.textMuted,
    fontFamily: 'monospace',
  },
  trackLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },

  // Inline Delivered Feedback Card Section
  cardFeedbackSection: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  cardFeedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  cardFeedbackTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  cardFeedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  cardFeedbackRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  cardFeedbackItemName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  rateBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  rateBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewedPill: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  reviewedPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },

  // Order Details & Live Tracking Modal
  modalSafeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  modalRefTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalRefLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  modalRefCode: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
  modalOrderFullId: {
    fontSize: 11,
    color: colors.textMuted,
    fontFamily: 'monospace',
  },
  modalSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 14,
  },

  // Cancelled Banner
  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 14,
  },
  cancelledTextCol: {
    flex: 1,
  },
  cancelledTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#B91C1C',
    marginBottom: 3,
  },
  cancelledDesc: {
    fontSize: 12,
    color: '#991B1B',
    lineHeight: 17,
  },

  // Visual Stepper Timeline
  timelineWrap: {
    paddingLeft: 2,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineNodeCol: {
    width: 38,
    alignItems: 'center',
  },
  timelineRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineConnector: {
    width: 2.5,
    height: 28,
    marginVertical: 3,
    borderRadius: 2,
  },
  timelineTextCol: {
    flex: 1,
    paddingLeft: 12,
    paddingTop: 4,
    paddingBottom: 18,
  },
  timelineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  timelineTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  timelineTitleCompleted: {
    color: colors.secondaryDark,
  },
  timelineTitleActive: {
    color: colors.primary,
  },
  currentPill: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  currentPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.primary,
  },
  doneLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondaryDark,
  },
  timelineSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  // Itemized Products inside Modal
  detailItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  detailItemRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  detailItemThumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  detailItemThumbFallback: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
  },
  detailItemInfo: {
    flex: 1,
  },
  detailItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 18,
  },
  detailItemMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  detailItemTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },

  // Address & Payment
  infoBlock: {
    marginBottom: 4,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 3,
  },
  infoValue: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 19,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  paymentIdMono: {
    fontSize: 11,
    color: colors.textSecondary,
    fontFamily: 'monospace',
  },
  totalPaidLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  totalPaidValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },

  // Modal Feedback Section
  modalFeedbackCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: 14,
  },
  modalFeedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  modalFeedbackIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalFeedbackTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modalFeedbackSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  modalFeedbackItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalFeedbackItemRowLast: {
    paddingBottom: 2,
  },
  feedbackThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  modalFeedbackItemName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  // Rate & Review Popup Modal
  reviewModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  reviewModalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 16,
  },
  reviewModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  reviewModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  reviewModalOrderRef: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    marginTop: 2,
  },
  reviewModalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewProductStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginBottom: 16,
  },
  reviewProductThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  reviewProductName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  verifiedOrderTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  verifiedOrderTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  starPromptLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  starSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  starTapBtn: {
    paddingVertical: 2,
    paddingRight: 4,
  },
  starChar: {
    fontSize: 28,
  },
  starCharActive: {
    color: '#F59E0B',
  },
  starCharInactive: {
    color: '#CBD5E1',
  },
  starScoreText: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  reviewTextInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textPrimary,
    minHeight: 92,
    marginBottom: 16,
  },
  submitReviewBtn: {
    backgroundColor: colors.primary,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitReviewBtnDisabled: {
    opacity: 0.7,
  },
  submitReviewBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: colors.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
    backgroundColor: colors.background,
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
  browseButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  browseButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default OrdersScreen;
