/**
 * OrdersScreen - Real-Time Customer & Dealer Order History
 * Subscribes to Firestore /orders with onSnapshot for live status updates.
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { Order, OrderStatus } from '../types';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';

interface OrdersScreenProps {
  navigation: any;
}

export const OrdersScreen: React.FC<OrdersScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }

    try {
      const currentUserId = user.uid || (user as any).id;
      const q = query(collection(db, 'orders'), where('userId', '==', currentUserId));

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: Order[] = [];
          const seenIds = new Set<string>();

          snapshot.forEach((doc) => {
            const data = doc.data() as Order;
            const orderId = doc.id || data.id;
            if (!seenIds.has(orderId)) {
              seenIds.add(orderId);
              list.push({ ...data, id: orderId });
            }
          });
          // Sort newest first
          list.sort((a, b) => {
            const timeA = new Date(a.createdAt || 0).getTime();
            const timeB = new Date(b.createdAt || 0).getTime();
            return timeB - timeA;
          });
          setOrders(list);
          setLoading(false);
        },
        (err) => {
          console.warn('Orders onSnapshot error, using mock fallback:', err.message);
          setLoading(false);
        }
      );

      return () => unsubscribe();
    } catch (err) {
      setLoading(false);
    }
  }, [user]);

  const getStatusBadgeStyle = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return { bg: '#D1FAE5', text: '#059669', border: '#A7F3D0' };
      case 'Shipped':
        return { bg: '#E0E7FF', text: '#4338CA', border: '#C7D2FE' };
      case 'Processing':
        return { bg: '#E0F2FE', text: '#0284C7', border: '#BAE6FD' };
      case 'Cancelled':
        return { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' };
      case 'Pending':
      default:
        return { bg: '#FEF3C7', text: '#D97706', border: '#FDE68A' };
    }
  };

  const renderOrderItem = ({ item }: { item: Order }) => {
    const badge = getStatusBadgeStyle(item.status);
    const dateFormatted = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
      : 'Recent';

    return (
      <View style={styles.orderCard}>
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.orderIdText}>Order #{item.id || 'N/A'}</Text>
            <Text style={styles.orderDateText}>{dateFormatted}</Text>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
            <Text style={[styles.statusText, { color: badge.text }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Line Items List */}
        <View style={styles.itemsSection}>
          {item.items.map((prod, idx) => (
            <View key={idx} style={styles.itemRow}>
              <Text style={styles.itemName} numberOfLines={1}>
                • {prod.name}
              </Text>
              <Text style={styles.itemQtyPrice}>
                {prod.quantity} × {formatINR(prod.price)}
              </Text>
            </View>
          ))}
        </View>

        {/* Card Footer Details */}
        <View style={styles.cardFooter}>
          <View style={styles.addressCol}>
            <Text style={styles.addressLabel}>Destination:</Text>
            <Text style={styles.addressText} numberOfLines={1}>
              {item.deliveryAddress?.text || 'Standard address'}
            </Text>
          </View>

          <View style={styles.amountCol}>
            <Text style={styles.amountLabel}>Total Paid</Text>
            <Text style={styles.amountValue}>{formatINR(item.totalAmount)}</Text>
          </View>
        </View>

        {/* Transaction ID */}
        <View style={styles.txnRow}>
          <Text style={styles.txnText}>Payment ID: {item.paymentId || 'pay_test_verified'}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} translucent={true} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Order History</Text>
        <Text style={styles.headerSubtitle}>
          Real-time tracking of water purifiers & bulk shipments
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Syncing Orders...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={styles.emptyTitle}>No Orders Yet</Text>
          <Text style={styles.emptyDescription}>
            You haven't placed any orders. Browse our 55+ water purifier catalog to make your first purchase!
          </Text>
          <TouchableOpacity
            style={styles.browseButton}
            onPress={() => navigation.navigate('CatalogTab')}
            activeOpacity={0.8}
          >
            <Text style={styles.browseButtonText}>Explore Catalog</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item, index) => `${item.id || 'ord'}-${index}`}
          renderItem={renderOrderItem}
          contentContainerStyle={styles.listContent}
        />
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
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  orderCard: {
    backgroundColor: colors.surface, // pure white #FFFFFF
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
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  txnText: {
    fontSize: 10,
    color: colors.textMuted,
    fontFamily: 'monospace',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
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
