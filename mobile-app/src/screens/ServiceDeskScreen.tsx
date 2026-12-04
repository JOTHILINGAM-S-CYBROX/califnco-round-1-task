/**
 * ServiceDeskScreen - Real-World Water Purifier Service Desk
 * Supports auto-loading customer's delivered/active in-app Califnco purchases as well as
 * offline/external purifiers, live service ticket creation in `service_requests`,
 * SMS alerts, and real-time ticket status tracking (`Open`, `In Progress`, `Resolved`).
 */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNetwork, OFFLINE_ACTION_MESSAGE } from '../context/NetworkContext';
import { ToastBanner, ToastType } from '../components/ToastBanner';
import {
  Order,
  Product,
  PurchaseSource,
  ServiceIssueType,
  ServiceRequest,
  ServiceStatus,
} from '../types';
import { db } from '../services/firebase';
import { getProducts, getCachedProductsSync } from '../services/catalogService';
import { getSavedDeliveryAddress } from '../services/osmService';
import { sendServiceRequestSms } from '../services/notifications';

interface ServiceDeskScreenProps {
  navigation: any;
  route?: any;
}

interface PurchasedUnit {
  key: string;
  productId: string;
  name: string;
  imageUrl?: string;
  orderId: string;
  orderRef: string;
  orderStatus: string;
  deliveryAddress: string;
}

const ISSUE_TYPES: ServiceIssueType[] = [
  'Filter / RO Membrane Change',
  'Installation / Uninstallation',
  'No Water / Booster Pump Issue',
  'Water Leakage',
  'TDS & Taste Check',
  'Annual Maintenance (AMC)',
];

function buildQuickSlots(): string[] {
  const formatDay = (daysAhead: number, labelPrefix: string) => {
    const dt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    const dateText = dt.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });
    return `${labelPrefix} (${dateText})`;
  };

  const tomorrow = formatDay(1, 'Tomorrow');
  const dayAfter = formatDay(2, 'In 2 Days');

  return [
    `${tomorrow}, 10 AM - 1 PM`,
    `${tomorrow}, 2 PM - 5 PM`,
    `${dayAfter}, 10 AM - 1 PM`,
    `${dayAfter}, 2 PM - 5 PM`,
  ];
}

function getTicketTimeMs(createdAt: any): number {
  if (!createdAt) return 0;
  if (typeof createdAt?.toDate === 'function') {
    return createdAt.toDate().getTime();
  }
  const parsed = new Date(createdAt).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatOrderRef(orderId?: string): string {
  const cleaned = (orderId || '').trim();
  if (!cleaned) return 'CAL-ORDER';
  return `CAL-${cleaned.slice(-6).toUpperCase()}`;
}

export const ServiceDeskScreen: React.FC<ServiceDeskScreenProps> = ({ navigation, route }) => {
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

  const quickSlots = useMemo(() => buildQuickSlots(), []);

  const [activeTab, setActiveTab] = useState<'book' | 'history'>('book');

  // Purifier selection state
  const [purchaseSource, setPurchaseSource] = useState<PurchaseSource>('app_order');
  const [purchasedUnits, setPurchasedUnits] = useState<PurchasedUnit[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [selectedUnitKey, setSelectedUnitKey] = useState<string | null>(null);

  // Catalog dropdown modal for offline / Califnco model picking
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(
    () => getCachedProductsSync() || []
  );
  const [catalogPickerVisible, setCatalogPickerVisible] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [issuePickerVisible, setIssuePickerVisible] = useState(false);
  const [slotPickerVisible, setSlotPickerVisible] = useState(false);
  const [isCustomSlot, setIsCustomSlot] = useState(false);

  // Booking form fields
  const [productName, setProductName] = useState('');
  const [selectedCatalogProductId, setSelectedCatalogProductId] = useState<string | undefined>(
    undefined
  );
  const [selectedIssue, setSelectedIssue] = useState<ServiceIssueType>(ISSUE_TYPES[0]);
  const [preferredDate, setPreferredDate] = useState(quickSlots[0]);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // Tickets list & detail modal state
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<ServiceRequest | null>(null);
  const handledNotifRef = useRef<string | null>(null);

  const selectedUnit = useMemo(
    () => purchasedUnits.find((u) => u.key === selectedUnitKey) || null,
    [purchasedUnits, selectedUnitKey]
  );

  // Pre-fill phone & saved delivery address from user profile / AsyncStorage
  useEffect(() => {
    let active = true;
    if (user?.phone) {
      setPhone((prev) => (prev.trim() ? prev : user.phone));
    }
    getSavedDeliveryAddress().then((saved) => {
      if (active && saved?.text) {
        setAddress((prev) => (prev.trim() ? prev : saved.text));
      }
    });
    return () => {
      active = false;
    };
  }, [user?.phone]);

  // Load catalog models for "Other / Bought Offline" dropdown
  useEffect(() => {
    let active = true;
    getProducts().then((list) => {
      if (active && list.length > 0) {
        setCatalogProducts(list);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-load user's Delivered orders from Firestore
  useEffect(() => {
    if (!user) {
      setPurchasedUnits([]);
      setSelectedUnitKey(null);
      setOrdersLoading(false);
      return;
    }

    setOrdersLoading(true);
    const currentUserId = user.uid || (user as any).id;
    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', currentUserId)
    );

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const userOrders: Order[] = [];
        snapshot.forEach((docSnap) => {
          userOrders.push({ ...(docSnap.data() as Order), id: docSnap.id });
        });

        // Sort newest first
        userOrders.sort(
          (a, b) => getTicketTimeMs(b.createdAt) - getTicketTimeMs(a.createdAt)
        );

        const deliveredOrders = userOrders.filter(
          (order) => order.status === 'Delivered'
        );

        const unitMap = new Map<string, PurchasedUnit>();
        let latestOrderAddress = '';

        deliveredOrders.forEach((order) => {
          if (!latestOrderAddress && order.deliveryAddress?.text) {
            latestOrderAddress = order.deliveryAddress.text;
          }

          const orderId = order.id || '';
          const orderRef = formatOrderRef(orderId);
          (order.items || []).forEach((item) => {
            const uniqueKey = item.productId || item.name;
            if (!uniqueKey || unitMap.has(uniqueKey)) return;

            unitMap.set(uniqueKey, {
              key: uniqueKey,
              productId: item.productId || '',
              name: item.name,
              imageUrl: item.imageUrl,
              orderId,
              orderRef,
              orderStatus: order.status,
              deliveryAddress: order.deliveryAddress?.text || '',
            });
          });
        });

        if (!latestOrderAddress) {
          const fallbackOrder = userOrders.find(
            (o) => o.status !== 'Cancelled' && o.deliveryAddress?.text
          );
          if (fallbackOrder?.deliveryAddress?.text) {
            latestOrderAddress = fallbackOrder.deliveryAddress.text;
          }
        }

        const extractedUnits = Array.from(unitMap.values());
        setPurchasedUnits(extractedUnits);
        setOrdersLoading(false);

        if (latestOrderAddress) {
          setAddress((prev) => (prev.trim() ? prev : latestOrderAddress));
        }

        if (extractedUnits.length === 0) {
          setSelectedUnitKey(null);
        } else {
          setSelectedUnitKey((prevKey) => {
            if (prevKey && extractedUnits.some((u) => u.key === prevKey)) {
              return prevKey;
            }
            const first = extractedUnits[0];
            setProductName((curr) => (curr.trim() ? curr : first.name));
            if (first.deliveryAddress) {
              setAddress((curr) => (curr.trim() ? curr : first.deliveryAddress));
            }
            return first.key;
          });
        }
      },
      () => {
        setPurchasedUnits([]);
        setSelectedUnitKey(null);
        setOrdersLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Real-time listener for user's service tickets (`service_requests` & `serviceRequests`)
  useEffect(() => {
    if (!user) {
      setRequests([]);
      setSelectedTicket(null);
      setTicketsLoading(false);
      return;
    }

    setTicketsLoading(true);
    try {
      const currentUserId = user.uid || (user as any).id;
      const ticketsByCollection: Record<string, ServiceRequest[]> = {
        service_requests: [],
        serviceRequests: [],
      };

      const syncMergedTickets = () => {
        const seenIds = new Set<string>();
        const merged: ServiceRequest[] = [];
        [...ticketsByCollection.service_requests, ...ticketsByCollection.serviceRequests].forEach(
          (item) => {
            if (item.id && !seenIds.has(item.id)) {
              seenIds.add(item.id);
              merged.push(item);
            }
          }
        );
        merged.sort((a, b) => getTicketTimeMs(b.createdAt) - getTicketTimeMs(a.createdAt));
        setRequests(merged);
        setSelectedTicket((prev) =>
          prev?.id ? merged.find((t) => t.id === prev.id) || prev : prev
        );
        setTicketsLoading(false);
      };

      const unsubSnake = onSnapshot(
        query(collection(db, 'service_requests'), where('userId', '==', currentUserId)),
        (snapshot) => {
          const list: ServiceRequest[] = [];
          snapshot.forEach((docSnap) => {
            list.push({ ...(docSnap.data() as ServiceRequest), id: docSnap.id });
          });
          ticketsByCollection.service_requests = list;
          syncMergedTickets();
        },
        (err) => {
          console.warn('Service requests listener notice:', err.message);
          setTicketsLoading(false);
        }
      );

      const unsubCamel = onSnapshot(
        query(collection(db, 'serviceRequests'), where('userId', '==', currentUserId)),
        (snapshot) => {
          const list: ServiceRequest[] = [];
          snapshot.forEach((docSnap) => {
            list.push({ ...(docSnap.data() as ServiceRequest), id: docSnap.id });
          });
          ticketsByCollection.serviceRequests = list;
          syncMergedTickets();
        },
        () => {
          // Non-fatal if secondary collection has no matching records
        }
      );

      return () => {
        unsubSnake();
        unsubCamel();
      };
    } catch {
      setRequests([]);
      setTicketsLoading(false);
    }
  }, [user]);

  // Open My Tickets / ticket details directly when launched from a notification tap
  useEffect(() => {
    const ticketId: string | undefined = route?.params?.ticketId;
    const openTab: string | undefined = route?.params?.openTab;
    const notifTimestamp: number | undefined = route?.params?.notifTimestamp;

    if (openTab === 'history' || ticketId) {
      setActiveTab('history');
    }

    if (ticketId && requests.length > 0) {
      const notifKey = `${ticketId}:${notifTimestamp || ''}`;
      if (handledNotifRef.current !== notifKey) {
        const targetTicket = requests.find((t) => t.id === ticketId);
        if (targetTicket) {
          handledNotifRef.current = notifKey;
          setSelectedTicket(targetTicket);
        }
      }
    }
  }, [route?.params?.ticketId, route?.params?.openTab, route?.params?.notifTimestamp, requests]);

  const handleSelectPurchasedUnit = useCallback((unit: PurchasedUnit) => {
    setPurchaseSource('app_order');
    setSelectedUnitKey(unit.key);
    setProductName(unit.name);
    setSelectedCatalogProductId(unit.productId || undefined);
    if (unit.deliveryAddress) {
      setAddress(unit.deliveryAddress);
    }
  }, []);

  const handleSwitchSource = useCallback(
    (source: PurchaseSource) => {
      setPurchaseSource(source);
      if (source === 'app_order') {
        if (selectedUnit) {
          setProductName(selectedUnit.name);
          setSelectedCatalogProductId(selectedUnit.productId || undefined);
          if (selectedUnit.deliveryAddress) {
            setAddress(selectedUnit.deliveryAddress);
          }
        } else if (purchasedUnits.length > 0) {
          handleSelectPurchasedUnit(purchasedUnits[0]);
        }
      } else {
        setSelectedCatalogProductId(undefined);
        if (selectedUnit && productName === selectedUnit.name) {
          setProductName('');
        }
      }
    },
    [selectedUnit, purchasedUnits, productName, handleSelectPurchasedUnit]
  );

  const handleSelectCatalogModel = useCallback((item: Product) => {
    setProductName(item.name);
    setSelectedCatalogProductId(item.id);
    setCatalogPickerVisible(false);
    setCatalogSearch('');
  }, []);

  const filteredCatalogModels = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const sorted = [...catalogProducts].sort((a, b) => {
      const aScore = a.category === 'Purifiers' || a.category === 'Dispensers' ? 0 : 1;
      const bScore = b.category === 'Purifiers' || b.category === 'Dispensers' ? 0 : 1;
      return aScore - bScore;
    });
    if (!q) return sorted;
    return sorted.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [catalogProducts, catalogSearch]);

  const handleSubmitService = async () => {
    if (!user || submittingRef.current || submitting) return;

    const resolvedName =
      purchaseSource === 'app_order' && selectedUnit
        ? selectedUnit.name
        : productName.trim();

    if (!resolvedName) {
      showToast(
        'error',
        'Select Purifier',
        purchaseSource === 'app_order'
          ? 'Select a purchased purifier or switch to Offline.'
          : 'Choose a model or enter your purifier name.'
      );
      return;
    }

    if (!preferredDate.trim()) {
      showToast('error', 'Slot Required', 'Select or enter a preferred date & time slot.');
      return;
    }

    if (!phone.trim()) {
      showToast('error', 'Phone Required', 'Enter a contact phone number.');
      return;
    }

    if (!address.trim()) {
      showToast('error', 'Address Required', 'Enter the service visit address.');
      return;
    }

    if (!isOnline || !(await checkIsOnline())) {
      showToast('error', 'Offline', OFFLINE_ACTION_MESSAGE);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    const requestData: Omit<ServiceRequest, 'id'> = {
      userId: user.uid,
      userName: user.name || 'Customer',
      phone: phone.trim(),
      address: address.trim(),
      purchaseSource,
      ...(purchaseSource === 'app_order' && selectedUnit?.orderId
        ? { orderId: selectedUnit.orderId }
        : {}),
      ...(purchaseSource === 'app_order' && selectedUnit?.productId
        ? { productId: selectedUnit.productId }
        : selectedCatalogProductId
          ? { productId: selectedCatalogProductId }
          : {}),
      productName: resolvedName,
      issueType: selectedIssue,
      preferredDate: preferredDate.trim(),
      notes: notes.trim(),
      status: 'Open',
      createdAt: new Date().toISOString(),
    };

    try {
      const docRef = await addDoc(collection(db, 'service_requests'), {
        ...requestData,
        createdAtServer: serverTimestamp(),
      });

      const savedRequest: ServiceRequest = {
        ...requestData,
        id: docRef.id,
      };

      setRequests((prev) => {
        if (prev.some((r) => r.id === savedRequest.id)) {
          return prev;
        }
        return [savedRequest, ...prev];
      });

      if (savedRequest.phone) {
        sendServiceRequestSms(savedRequest).catch((e) =>
          console.warn('SMS dispatch note:', e?.message || e)
        );
      }

      if (purchaseSource === 'offline') {
        setProductName('');
        setSelectedCatalogProductId(undefined);
      }
      setNotes('');

      showToast(
        'success',
        'Service Ticket Booked',
        `Ticket #${formatOrderRef(docRef.id)} is now Open.`
      );
    } catch (err: any) {
      showToast(
        'error',
        'Booking Failed',
        err?.message || 'Unable to submit service request right now.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const getStatusBadge = useCallback(
    (status: ServiceStatus) => {
      switch (status) {
        case 'Resolved':
        case 'Completed':
          return {
            bg: tokens.successBg,
            text: tokens.successText,
            border: tokens.successBorder,
          };
        case 'In Progress':
          return {
            bg: tokens.warningBg,
            text: tokens.warningText,
            border: tokens.warningBorder,
          };
        case 'Scheduled':
          return {
            bg: tokens.purpleBg,
            text: tokens.purpleText,
            border: tokens.infoBorder,
          };
        case 'Cancelled':
          return {
            bg: tokens.dangerBg,
            text: tokens.dangerText,
            border: tokens.dangerBorder,
          };
        case 'Open':
        case 'Submitted':
        default:
          return {
            bg: tokens.infoBg,
            text: tokens.infoText,
            border: tokens.infoBorder,
          };
      }
    },
    [tokens]
  );

  const renderTicketCard = useCallback(
    (item: ServiceRequest) => {
      const badge = getStatusBadge(item.status);
      const shortId = item.id ? formatOrderRef(item.id) : 'SRV';
      return (
        <TouchableOpacity
          style={[
            styles.ticketCard,
            { backgroundColor: tokens.card, borderColor: tokens.border },
          ]}
          onPress={() => setSelectedTicket(item)}
          activeOpacity={0.8}
        >
          <View style={styles.ticketHeader}>
            <View style={styles.ticketTitleCol}>
              <View style={styles.ticketIdRow}>
                <Text style={[styles.ticketId, { color: tokens.primary }]}>#{shortId}</Text>
                {item.purchaseSource === 'app_order' && item.orderId && (
                  <View style={[styles.orderLinkPill, { backgroundColor: tokens.infoBg }]}>
                    <Text style={[styles.orderLinkPillText, { color: tokens.infoText }]}>
                      Order #{formatOrderRef(item.orderId)}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.ticketProduct, { color: tokens.text }]}>
                {item.productName}
              </Text>
            </View>
            <View
              style={[
                styles.ticketBadge,
                { backgroundColor: badge.bg, borderColor: badge.border },
              ]}
            >
              <Text style={[styles.ticketBadgeText, { color: badge.text }]}>
                {item.status.toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={[styles.ticketBody, { backgroundColor: tokens.bg }]}>
            <Text style={[styles.ticketIssueRow, { color: tokens.subtext }]}>
              Service:{' '}
              <Text style={[styles.ticketBold, { color: tokens.text }]}>{item.issueType}</Text>
            </Text>
            <Text style={[styles.ticketDateRow, { color: tokens.primary }]}>
              Slot: {item.preferredDate}
            </Text>
            {item.address ? (
              <Text style={[styles.ticketAddressRow, { color: tokens.textMuted }]} numberOfLines={2}>
                Address: {item.address}
              </Text>
            ) : null}
            {item.notes ? (
              <Text style={[styles.ticketNotes, { color: tokens.subtext }]}>
                Note: "{item.notes}"
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>
      );
    },
    [getStatusBadge, tokens]
  );

  const renderTicketListItem = useCallback(
    ({ item }: { item: ServiceRequest }) => renderTicketCard(item),
    [renderTicketCard]
  );

  const keyExtractor = useCallback(
    (item: ServiceRequest, index: number) => `${item.id || 'srv'}-${index}`,
    []
  );

  return (
    <View
      style={[
        styles.safeArea,
        { paddingTop: Math.max(insets.top, 16), backgroundColor: tokens.card },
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

      {/* Screen Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: tokens.card, borderBottomColor: tokens.border },
        ]}
      >
        <Text style={[styles.headerTitle, { color: tokens.text }]}>
          Water Purifier Service Desk
        </Text>
        <Text style={[styles.headerSubtitle, { color: tokens.subtext }]}>
          Certified doorstep maintenance, filter replacement &amp; repairs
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
              <Text style={styles.promptIcon}>🔧</Text>
            </View>
            <Text style={[styles.promptTitle, { color: tokens.text }]}>
              Sign in to book service
            </Text>
            <Text style={[styles.promptDescription, { color: tokens.subtext }]}>
              Schedule certified technician visits for your purchased Califnco units or any offline purifier and track live ticket updates.
            </Text>
            <TouchableOpacity
              style={[styles.promptPrimaryBtn, { backgroundColor: tokens.primaryBtn }]}
              onPress={() => navigation.navigate('Login', { redirectTo: 'Service' })}
              activeOpacity={0.75}
            >
              <Text style={styles.promptPrimaryBtnText}>Sign In / Register</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={[styles.bodyFlex, { backgroundColor: tokens.bg }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Tab Switcher */}
          <View
            style={[
              styles.tabSwitcher,
              { backgroundColor: tokens.cardSubtle, borderColor: tokens.border },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.switchTab,
                activeTab === 'book' && [
                  styles.switchTabActive,
                  { backgroundColor: tokens.card },
                ],
              ]}
              onPress={() => setActiveTab('book')}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.switchTabText,
                  { color: tokens.subtext },
                  activeTab === 'book' && { color: tokens.primary },
                ]}
              >
                🔧 Book Service
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.switchTab,
                activeTab === 'history' && [
                  styles.switchTabActive,
                  { backgroundColor: tokens.card },
                ],
              ]}
              onPress={() => setActiveTab('history')}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.switchTabText,
                  { color: tokens.subtext },
                  activeTab === 'history' && { color: tokens.primary },
                ]}
              >
                📋 My Tickets ({requests.length})
              </Text>
            </TouchableOpacity>
          </View>

          {activeTab === 'book' ? (
            <ScrollView
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View
                style={[
                  styles.card,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: tokens.text }]}>
                  Schedule Maintenance Visit
                </Text>
                <Text style={[styles.cardSubtitle, { color: tokens.subtext }]}>
                  Califnco certified technicians will service your machine using 100% genuine parts
                </Text>

                {/* Step 1: Select Your Purifier */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: tokens.text }]}>
                    Select Your Purifier
                  </Text>

                  <View
                    style={[
                      styles.sourceToggleRow,
                      { backgroundColor: tokens.bg, borderColor: tokens.border },
                    ]}
                  >
                    <TouchableOpacity
                      style={[
                        styles.sourceToggleBtn,
                        purchaseSource === 'app_order' && [
                          styles.sourceToggleBtnActive,
                          { backgroundColor: tokens.card },
                        ],
                      ]}
                      onPress={() => handleSwitchSource('app_order')}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.sourceToggleText,
                          { color: tokens.subtext },
                          purchaseSource === 'app_order' && { color: tokens.primary },
                        ]}
                      >
                        My Purchased ({purchasedUnits.length})
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.sourceToggleBtn,
                        purchaseSource === 'offline' && [
                          styles.sourceToggleBtnActive,
                          { backgroundColor: tokens.card },
                        ],
                      ]}
                      onPress={() => handleSwitchSource('offline')}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.sourceToggleText,
                          { color: tokens.subtext },
                          purchaseSource === 'offline' && { color: tokens.primary },
                        ]}
                      >
                        Other / Bought Offline
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {purchaseSource === 'app_order' ? (
                    ordersLoading ? (
                      <View
                        style={[
                          styles.inlineLoaderBox,
                          { backgroundColor: tokens.bg, borderColor: tokens.border },
                        ]}
                      >
                        <ActivityIndicator size="small" color={tokens.primary} />
                        <Text style={[styles.inlineLoaderText, { color: tokens.subtext }]}>
                          Loading your purchased units...
                        </Text>
                      </View>
                    ) : purchasedUnits.length === 0 ? (
                      <View
                        style={[
                          styles.emptyPurchasedBox,
                          { backgroundColor: tokens.bg, borderColor: tokens.border },
                        ]}
                      >
                        <Text style={[styles.emptyPurchasedText, { color: tokens.subtext }]}>
                          No delivered purifiers yet. Once your order status becomes Delivered, your purifier will appear here automatically for instant service booking—or switch to 'Other / Bought Offline' to service an existing unit.
                        </Text>
                        <TouchableOpacity
                          style={styles.switchOfflineBtn}
                          onPress={() => handleSwitchSource('offline')}
                          activeOpacity={0.75}
                        >
                          <Text style={[styles.switchOfflineBtnText, { color: tokens.primary }]}>
                            Switch to Other / Bought Offline →
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.purchasedList}>
                        {purchasedUnits.map((unit) => {
                          const isSelected = selectedUnitKey === unit.key;
                          return (
                            <TouchableOpacity
                              key={unit.key}
                              style={[
                                styles.purchasedCard,
                                {
                                  backgroundColor: isSelected ? tokens.infoBg : tokens.bg,
                                  borderColor: isSelected ? tokens.primary : tokens.border,
                                },
                              ]}
                              onPress={() => handleSelectPurchasedUnit(unit)}
                              activeOpacity={0.75}
                            >
                              {unit.imageUrl ? (
                                <Image
                                  source={{ uri: unit.imageUrl }}
                                  style={[
                                    styles.purchasedThumb,
                                    { backgroundColor: tokens.cardSubtle },
                                  ]}
                                  resizeMode="cover"
                                />
                              ) : (
                                <View
                                  style={[
                                    styles.purchasedThumb,
                                    styles.purchasedThumbFallback,
                                    { backgroundColor: tokens.infoBg },
                                  ]}
                                >
                                  <Ionicons name="water" size={18} color={tokens.primary} />
                                </View>
                              )}

                              <View style={styles.purchasedInfo}>
                                <Text
                                  style={[styles.purchasedName, { color: tokens.text }]}
                                  numberOfLines={2}
                                >
                                  {unit.name}
                                </Text>
                                <View style={styles.purchasedMetaRow}>
                                  <Text
                                    style={[styles.purchasedOrderRef, { color: tokens.textMuted }]}
                                  >
                                    #{unit.orderRef}
                                  </Text>
                                  <View
                                    style={[
                                      styles.purchasedStatusChip,
                                      { backgroundColor: tokens.successBg },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.purchasedStatusText,
                                        { color: tokens.successText },
                                      ]}
                                    >
                                      {unit.orderStatus}
                                    </Text>
                                  </View>
                                </View>
                              </View>

                              <View
                                style={[
                                  styles.radioOuter,
                                  { borderColor: isSelected ? tokens.primary : tokens.textMuted },
                                ]}
                              >
                                {isSelected && (
                                  <View
                                    style={[
                                      styles.radioInner,
                                      { backgroundColor: tokens.primary },
                                    ]}
                                  />
                                )}
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )
                  ) : (
                    <View>
                      <TouchableOpacity
                        style={[
                          styles.catalogDropdownBtn,
                          {
                            backgroundColor: tokens.infoBg,
                            borderColor: tokens.infoBorder,
                          },
                        ]}
                        onPress={() => setCatalogPickerVisible(true)}
                        activeOpacity={0.75}
                      >
                        <Ionicons name="list-outline" size={16} color={tokens.primary} />
                        <Text style={[styles.catalogDropdownText, { color: tokens.primary }]}>
                          Pick from Califnco Catalog Models
                        </Text>
                        <Ionicons name="chevron-down" size={16} color={tokens.primary} />
                      </TouchableOpacity>

                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: tokens.inputBg,
                            borderColor: tokens.border,
                            color: tokens.text,
                          },
                        ]}
                        placeholder="Or type any purifier brand & model name..."
                        placeholderTextColor={tokens.textMuted}
                        value={productName}
                        onChangeText={(text) => {
                          setProductName(text);
                          setSelectedCatalogProductId(undefined);
                        }}
                      />
                    </View>
                  )}
                </View>

                {/* Step 2: Issue Type Dropdown */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: tokens.text }]}>
                    Select Service / Issue Type
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.dropdownTrigger,
                      { backgroundColor: tokens.inputBg, borderColor: tokens.border },
                    ]}
                    onPress={() => setIssuePickerVisible(true)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.dropdownLeft}>
                      <Ionicons name="construct-outline" size={16} color={tokens.primary} />
                      <Text
                        style={[styles.dropdownValueText, { color: tokens.text }]}
                        numberOfLines={1}
                      >
                        {selectedIssue}
                      </Text>
                    </View>
                    <Ionicons name="chevron-down" size={18} color={tokens.subtext} />
                  </TouchableOpacity>
                </View>

                {/* Step 3: Preferred Appointment Slot Dropdown */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: tokens.text }]}>
                    Preferred Date &amp; Time Slot
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.dropdownTrigger,
                      { backgroundColor: tokens.inputBg, borderColor: tokens.border },
                    ]}
                    onPress={() => setSlotPickerVisible(true)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.dropdownLeft}>
                      <Ionicons name="calendar-outline" size={16} color={tokens.primary} />
                      <Text
                        style={[styles.dropdownValueText, { color: tokens.text }]}
                        numberOfLines={1}
                      >
                        {isCustomSlot ? 'Custom Date & Time' : preferredDate}
                      </Text>
                    </View>
                    <Ionicons name="chevron-down" size={18} color={tokens.subtext} />
                  </TouchableOpacity>

                  {isCustomSlot && (
                    <TextInput
                      style={[
                        styles.input,
                        styles.customSlotInput,
                        {
                          backgroundColor: tokens.inputBg,
                          borderColor: tokens.border,
                          color: tokens.text,
                        },
                      ]}
                      value={preferredDate}
                      onChangeText={setPreferredDate}
                      placeholder="Enter preferred date & time (e.g. 6 Dec, 11 AM - 2 PM)"
                      placeholderTextColor={tokens.textMuted}
                      autoFocus
                    />
                  )}
                </View>

                {/* Step 4: Contact Phone */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: tokens.text }]}>
                    Contact Phone Number
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: tokens.inputBg,
                        borderColor: tokens.border,
                        color: tokens.text,
                      },
                    ]}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="+91 XXXXX XXXXX"
                    placeholderTextColor={tokens.textMuted}
                    keyboardType="phone-pad"
                  />
                </View>

                {/* Step 5: Service Address */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: tokens.text }]}>
                    Service Visit Address
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      styles.textArea,
                      {
                        backgroundColor: tokens.inputBg,
                        borderColor: tokens.border,
                        color: tokens.text,
                      },
                    ]}
                    value={address}
                    onChangeText={setAddress}
                    placeholder="Flat / House No., Street, Area, Landmark, City & PIN..."
                    placeholderTextColor={tokens.textMuted}
                    multiline
                    numberOfLines={3}
                  />
                </View>

                {/* Notes */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: tokens.text }]}>
                    Additional Notes / Symptoms (Optional)
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      styles.textArea,
                      {
                        backgroundColor: tokens.inputBg,
                        borderColor: tokens.border,
                        color: tokens.text,
                      },
                    ]}
                    placeholder="Describe any unusual sounds, foul taste, or leak location..."
                    placeholderTextColor={tokens.textMuted}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                  />
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    { backgroundColor: tokens.primaryBtn },
                    submitting && styles.buttonDisabled,
                  ]}
                  onPress={handleSubmitService}
                  disabled={submitting}
                  activeOpacity={0.75}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.submitButtonText}>Confirm &amp; Book Service</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Live Submitted Service Tickets Immediately Below Form */}
              <View style={styles.inlineTicketsSection}>
                <View style={styles.inlineTicketsHeader}>
                  <Text style={[styles.inlineTicketsTitle, { color: tokens.text }]}>
                    Your Service Tickets ({requests.length})
                  </Text>
                  {requests.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setActiveTab('history')}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.viewAllLink, { color: tokens.primary }]}>
                        View All →
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                {ticketsLoading ? (
                  <View
                    style={[
                      styles.inlineLoaderBox,
                      { backgroundColor: tokens.card, borderColor: tokens.border },
                    ]}
                  >
                    <ActivityIndicator size="small" color={tokens.primary} />
                    <Text style={[styles.inlineLoaderText, { color: tokens.subtext }]}>
                      Loading service tickets...
                    </Text>
                  </View>
                ) : requests.length === 0 ? (
                  <View
                    style={[
                      styles.emptyTicketsInline,
                      { backgroundColor: tokens.card, borderColor: tokens.border },
                    ]}
                  >
                    <Text style={[styles.emptyTicketsInlineText, { color: tokens.subtext }]}>
                      No service tickets submitted yet. Book a visit above to get started.
                    </Text>
                  </View>
                ) : (
                  requests.slice(0, 3).map((ticket, index) => (
                    <React.Fragment key={ticket.id || `inline-srv-${index}`}>
                      {renderTicketCard(ticket)}
                    </React.Fragment>
                  ))
                )}
              </View>
            </ScrollView>
          ) : (
            <View style={styles.listContainer}>
              {ticketsLoading ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator color={tokens.primary} size="large" />
                  <Text style={[styles.loadingLabel, { color: tokens.subtext }]}>
                    Loading service tickets...
                  </Text>
                </View>
              ) : requests.length === 0 ? (
                <View style={styles.centerBox}>
                  <Text style={styles.emptyIcon}>🛠️</Text>
                  <Text style={[styles.emptyTitle, { color: tokens.text }]}>
                    No active service requests
                  </Text>
                  <Text style={[styles.emptyText, { color: tokens.subtext }]}>
                    Need a filter change or annual maintenance? Use the "Book Service" tab.
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={requests}
                  keyExtractor={keyExtractor}
                  renderItem={renderTicketListItem}
                  contentContainerStyle={styles.ticketsListContent}
                  initialNumToRender={8}
                  maxToRenderPerBatch={8}
                  windowSize={5}
                  removeClippedSubviews={true}
                />
              )}
            </View>
          )}
        </KeyboardAvoidingView>
      )}

      {/* Califnco Catalog Model Picker Modal */}
      <Modal
        visible={catalogPickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setCatalogPickerVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[
            styles.pickerOverlay,
            {
              paddingTop: Math.max(insets.top, 24),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View
            style={[
              styles.pickerCard,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
          >
            <View style={styles.pickerHeader}>
              <Text style={[styles.pickerTitle, { color: tokens.text }]}>
                Choose Califnco Model
              </Text>
              <TouchableOpacity
                onPress={() => setCatalogPickerVisible(false)}
                style={[styles.pickerCloseBtn, { backgroundColor: tokens.cardSubtle }]}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={18} color={tokens.subtext} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.pickerSearchBox,
                { backgroundColor: tokens.inputBg, borderColor: tokens.border },
              ]}
            >
              <Ionicons name="search-outline" size={16} color={tokens.textMuted} />
              <TextInput
                style={[styles.pickerSearchInput, { color: tokens.text }]}
                placeholder="Search model or category..."
                placeholderTextColor={tokens.textMuted}
                value={catalogSearch}
                onChangeText={setCatalogSearch}
              />
            </View>

            <FlatList
              data={filteredCatalogModels}
              keyExtractor={(item) => item.id}
              initialNumToRender={10}
              maxToRenderPerBatch={10}
              windowSize={5}
              removeClippedSubviews={true}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.pickerRow, { borderBottomColor: tokens.border }]}
                  onPress={() => handleSelectCatalogModel(item)}
                  activeOpacity={0.75}
                >
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={[styles.pickerThumb, { backgroundColor: tokens.cardSubtle }]}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.pickerThumb,
                        styles.purchasedThumbFallback,
                        { backgroundColor: tokens.infoBg },
                      ]}
                    >
                      <Ionicons name="water" size={16} color={tokens.primary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pickerItemName, { color: tokens.text }]} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={[styles.pickerItemCategory, { color: tokens.primary }]}>
                      {item.category}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={tokens.textMuted} />
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={[styles.pickerEmptyText, { color: tokens.textMuted }]}>
                  No matching models found.
                </Text>
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Service / Issue Type Dropdown Modal */}
      <Modal
        visible={issuePickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIssuePickerVisible(false)}
      >
        <View
          style={[
            styles.pickerOverlay,
            {
              paddingTop: Math.max(insets.top, 24),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View
            style={[
              styles.pickerCard,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
          >
            <View style={styles.pickerHeader}>
              <Text style={[styles.pickerTitle, { color: tokens.text }]}>
                Select Service / Issue Type
              </Text>
              <TouchableOpacity
                onPress={() => setIssuePickerVisible(false)}
                style={[styles.pickerCloseBtn, { backgroundColor: tokens.cardSubtle }]}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={18} color={tokens.subtext} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {ISSUE_TYPES.map((issue) => {
                const isSelected = selectedIssue === issue;
                return (
                  <TouchableOpacity
                    key={issue}
                    style={[
                      styles.dropdownOptionRow,
                      { borderBottomColor: tokens.border },
                      isSelected && { backgroundColor: tokens.infoBg },
                    ]}
                    onPress={() => {
                      setSelectedIssue(issue);
                      setIssuePickerVisible(false);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        { color: isSelected ? tokens.primary : tokens.text },
                      ]}
                    >
                      {issue}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={20} color={tokens.primary} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Preferred Date & Time Slot Dropdown Modal */}
      <Modal
        visible={slotPickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSlotPickerVisible(false)}
      >
        <View
          style={[
            styles.pickerOverlay,
            {
              paddingTop: Math.max(insets.top, 24),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View
            style={[
              styles.pickerCard,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
          >
            <View style={styles.pickerHeader}>
              <Text style={[styles.pickerTitle, { color: tokens.text }]}>
                Preferred Date &amp; Time Slot
              </Text>
              <TouchableOpacity
                onPress={() => setSlotPickerVisible(false)}
                style={[styles.pickerCloseBtn, { backgroundColor: tokens.cardSubtle }]}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={18} color={tokens.subtext} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {quickSlots.map((slot) => {
                const isSelected = !isCustomSlot && preferredDate === slot;
                return (
                  <TouchableOpacity
                    key={slot}
                    style={[
                      styles.dropdownOptionRow,
                      { borderBottomColor: tokens.border },
                      isSelected && { backgroundColor: tokens.infoBg },
                    ]}
                    onPress={() => {
                      setPreferredDate(slot);
                      setIsCustomSlot(false);
                      setSlotPickerVisible(false);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        { color: isSelected ? tokens.primary : tokens.text },
                      ]}
                    >
                      {slot}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={20} color={tokens.primary} />
                    )}
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[
                  styles.dropdownOptionRow,
                  { borderBottomColor: tokens.border },
                  isCustomSlot && { backgroundColor: tokens.infoBg },
                ]}
                onPress={() => {
                  setIsCustomSlot(true);
                  setSlotPickerVisible(false);
                }}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.dropdownOptionText,
                    { color: isCustomSlot ? tokens.primary : tokens.text },
                  ]}
                >
                  Custom Date &amp; Time...
                </Text>
                {isCustomSlot ? (
                  <Ionicons name="checkmark-circle" size={20} color={tokens.primary} />
                ) : (
                  <Ionicons name="create-outline" size={18} color={tokens.primary} />
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Service Ticket Details Modal */}
      <Modal
        visible={Boolean(selectedTicket)}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSelectedTicket(null)}
      >
        <View
          style={[
            styles.pickerOverlay,
            {
              paddingTop: Math.max(insets.top, 24),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          {selectedTicket && (() => {
            const detailBadge = getStatusBadge(selectedTicket.status);
            const shortId = selectedTicket.id ? formatOrderRef(selectedTicket.id) : 'SRV';
            return (
              <View
                style={[
                  styles.pickerCard,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <View style={styles.pickerHeader}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={[styles.ticketId, { color: tokens.primary }]}>#{shortId}</Text>
                    <Text style={[styles.pickerTitle, { color: tokens.text }]} numberOfLines={2}>
                      {selectedTicket.productName}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedTicket(null)}
                    style={[styles.pickerCloseBtn, { backgroundColor: tokens.cardSubtle }]}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="close" size={18} color={tokens.subtext} />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false}>
                  <View
                    style={[
                      styles.ticketBadge,
                      {
                        alignSelf: 'flex-start',
                        marginBottom: 14,
                        backgroundColor: detailBadge.bg,
                        borderColor: detailBadge.border,
                      },
                    ]}
                  >
                    <Text style={[styles.ticketBadgeText, { color: detailBadge.text }]}>
                      STATUS: {selectedTicket.status.toUpperCase()}
                    </Text>
                  </View>

                  <View style={[styles.ticketBody, { backgroundColor: tokens.bg, gap: 8 }]}>
                    <Text style={[styles.ticketIssueRow, { color: tokens.subtext }]}>
                      Service Issue:{' '}
                      <Text style={[styles.ticketBold, { color: tokens.text }]}>
                        {selectedTicket.issueType}
                      </Text>
                    </Text>
                    <Text style={[styles.ticketDateRow, { color: tokens.primary }]}>
                      Preferred Slot: {selectedTicket.preferredDate}
                    </Text>
                    <Text style={[styles.ticketIssueRow, { color: tokens.subtext }]}>
                      Contact Phone:{' '}
                      <Text style={[styles.ticketBold, { color: tokens.text }]}>
                        {selectedTicket.phone}
                      </Text>
                    </Text>
                    {selectedTicket.orderId ? (
                      <Text style={[styles.ticketIssueRow, { color: tokens.subtext }]}>
                        Linked Order:{' '}
                        <Text style={[styles.ticketBold, { color: tokens.text }]}>
                          #{formatOrderRef(selectedTicket.orderId)}
                        </Text>
                      </Text>
                    ) : null}
                    {selectedTicket.address ? (
                      <Text style={[styles.ticketAddressRow, { color: tokens.subtext }]}>
                        Visit Address: {selectedTicket.address}
                      </Text>
                    ) : null}
                    {selectedTicket.notes ? (
                      <Text style={[styles.ticketNotes, { color: tokens.subtext }]}>
                        Notes: "{selectedTicket.notes}"
                      </Text>
                    ) : null}
                  </View>
                </ScrollView>
              </View>
            );
          })()}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  bodyFlex: {
    flex: 1,
    backgroundColor: colors.background,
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
  },
  promptPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  tabSwitcher: {
    flexDirection: 'row',
    margin: 16,
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
  },
  switchTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  switchTabActive: {
    backgroundColor: colors.surface,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  switchTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  switchTabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  formContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 18,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },

  // Purchase Source Toggle & Purchased Units
  sourceToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
  },
  sourceToggleBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
  },
  sourceToggleBtnActive: {
    backgroundColor: colors.primary,
  },
  sourceToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  sourceToggleTextActive: {
    color: '#FFFFFF',
  },
  inlineLoaderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inlineLoaderText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  emptyPurchasedBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    alignItems: 'center',
  },
  emptyPurchasedText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  switchOfflineBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  switchOfflineBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  purchasedList: {
    gap: 8,
  },
  purchasedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
  },
  purchasedCardActive: {
    backgroundColor: '#F0F9FF',
    borderColor: colors.primary,
  },
  purchasedThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  purchasedThumbFallback: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
  },
  purchasedInfo: {
    flex: 1,
  },
  purchasedName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  purchasedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  purchasedOrderRef: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  purchasedStatusChip: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  purchasedStatusDelivered: {
    backgroundColor: '#D1FAE5',
  },
  purchasedStatusText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.primary,
  },
  purchasedStatusTextDelivered: {
    color: '#059669',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterActive: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.primary,
  },
  catalogDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 8,
  },
  catalogDropdownText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },

  input: {
    height: 46,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13,
    color: colors.textPrimary,
  },
  textArea: {
    height: 74,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  dropdownTrigger: {
    height: 48,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownValueText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  customSlotInput: {
    marginTop: 8,
  },
  dropdownOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  dropdownOptionRowActive: {
    backgroundColor: '#F0F9FF',
    borderBottomColor: '#BAE6FD',
  },
  dropdownOptionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  dropdownOptionTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  submitButton: {
    height: 48,
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  // Inline Tickets Below Form
  inlineTicketsSection: {
    marginTop: 20,
  },
  inlineTicketsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  inlineTicketsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  emptyTicketsInline: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    alignItems: 'center',
  },
  emptyTicketsInlineText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },

  // Ticket Cards
  listContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  ticketsListContent: {
    paddingBottom: 24,
  },
  ticketCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  ticketTitleCol: {
    flex: 1,
    marginRight: 8,
  },
  ticketIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  ticketId: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  orderLinkPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  orderLinkPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  ticketProduct: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 3,
  },
  ticketBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  ticketBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  ticketBody: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 3,
  },
  ticketIssueRow: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  ticketBold: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  ticketDateRow: {
    fontSize: 12,
    color: colors.textMuted,
  },
  ticketAddressRow: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  ticketNotes: {
    fontSize: 11,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginTop: 2,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  loadingLabel: {
    marginTop: 10,
    fontSize: 13,
    color: colors.textSecondary,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Catalog Picker Modal
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  pickerCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '80%',
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  pickerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
    marginBottom: 12,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerThumb: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  pickerItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  pickerItemCategory: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  pickerEmptyText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
  },
});

export default ServiceDeskScreen;
