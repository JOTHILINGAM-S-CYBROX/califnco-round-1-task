/**
 * CheckoutScreen - Order Review, Interactive OpenStreetMap Pin Picker & Online Payment
 * Saves deliveryAddress ({ text, lat, lng }) and order details to Firestore.
 */
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';

const OsmMapWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useNetwork, OFFLINE_ACTION_MESSAGE } from '../context/NetworkContext';
import { DeliveryAddress, Order } from '../types';
import {
  getEmptyAddress,
  getSavedDeliveryAddress,
  saveDeliveryAddress,
  searchOsmAddress,
  reverseGeocodeOsm,
} from '../services/osmService';
import { getStripePublishableKey, PaymentOptions } from '../services/razorpayService';
import { sendOrderConfirmationEmail, sendOrderSmsAlert } from '../services/notifications';
import { collection, doc, getDoc, increment, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';
import { AddressPickerModal } from '../components/AddressPickerModal';
import { RazorpayCheckoutModal } from '../components/RazorpayCheckoutModal';
import { ToastBanner, ToastType } from '../components/ToastBanner';

interface CheckoutScreenProps {
  navigation: any;
}

function buildLeafletMapHtml(initialLat: number, initialLng: number): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map { width: 100%; height: 100%; background: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .leaflet-control-attribution { font-size: 9px !important; background: rgba(255,255,255,0.85) !important; color: #64748B !important; }
    .custom-pin {
      width: 30px;
      height: 30px;
      border-radius: 50% 50% 50% 0;
      background: #0284C7;
      border: 3px solid #FFFFFF;
      transform: rotate(-45deg);
      box-shadow: 0 3px 10px rgba(2, 132, 199, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .custom-pin::after {
      content: '';
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #FFFFFF;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      var initialLat = ${Number(initialLat) || 13.0588};
      var initialLng = ${Number(initialLng) || 80.2544};
      var map = L.map('map', {
        zoomControl: true,
        attributionControl: true
      }).setView([initialLat, initialLng], 15);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      var pinIcon = L.divIcon({
        className: '',
        html: '<div class="custom-pin"></div>',
        iconSize: [30, 30],
        iconAnchor: [15, 30]
      });

      var marker = L.marker([initialLat, initialLng], {
        draggable: true,
        icon: pinIcon
      }).addTo(map);

      function post(payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      }

      marker.on('dragend', function () {
        var pos = marker.getLatLng();
        map.panTo(pos);
        post({ type: 'PIN_MOVED', lat: pos.lat, lng: pos.lng });
      });

      map.on('click', function (e) {
        marker.setLatLng(e.latlng);
        map.panTo(e.latlng);
        post({ type: 'PIN_MOVED', lat: e.latlng.lat, lng: e.latlng.lng });
      });

      window.setPin = function (lat, lng, zoom) {
        var nextZoom = typeof zoom === 'number' ? zoom : Math.max(map.getZoom(), 15);
        marker.setLatLng([lat, lng]);
        map.setView([lat, lng], nextZoom, { animate: true });
      };

      function handleIncomingMessage(event) {
        try {
          var payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (payload && payload.type === 'SET_PIN' && typeof payload.lat === 'number' && typeof payload.lng === 'number') {
            window.setPin(payload.lat, payload.lng, payload.zoom || 16);
          }
        } catch (e) {}
      }

      window.addEventListener('message', handleIncomingMessage);
      document.addEventListener('message', handleIncomingMessage);
    })();
  </script>
</body>
</html>`;
}

export const CheckoutScreen: React.FC<CheckoutScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, setPendingCheckout } = useAuth();
  const { items, totalAmount, totalSavings, clearCart } = useCart();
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

  const initialEmpty = useMemo(() => getEmptyAddress(), []);
  const [address, setAddress] = useState<DeliveryAddress>(initialEmpty);
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [razorpayVisible, setRazorpayVisible] = useState(false);
  const [razorpayKey, setRazorpayKey] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState<Order | null>(null);
  const payLockRef = useRef(false);
  const finalizeLockRef = useRef(false);

  // Interactive Map, GPS, & Inline Search State
  const webViewRef = useRef<WebView>(null);
  const mapHtml = useMemo(
    () => buildLeafletMapHtml(initialEmpty.lat, initialEmpty.lng),
    [initialEmpty.lat, initialEmpty.lng]
  );
  const [isMapInteracting, setIsMapInteracting] = useState(false);
  const [isResolvingPin, setIsResolvingPin] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DeliveryAddress[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const syncMapPin = useCallback((lat: number, lng: number, zoom = 16) => {
    const safeLat = Number(lat);
    const safeLng = Number(lng);
    webViewRef.current?.postMessage(
      JSON.stringify({ type: 'SET_PIN', lat: safeLat, lng: safeLng, zoom })
    );
    webViewRef.current?.injectJavaScript(
      `if (window.setPin) { window.setPin(${safeLat}, ${safeLng}, ${zoom}); } true;`
    );
  }, []);

  // Hydrate previously confirmed delivery address from AsyncStorage if present
  useEffect(() => {
    let active = true;
    getSavedDeliveryAddress().then((saved) => {
      if (active && saved) {
        setAddress(saved);
        syncMapPin(saved.lat, saved.lng, 16);
      }
    });
    return () => {
      active = false;
    };
  }, [syncMapPin]);

  // Debounced inline OpenStreetMap address autocomplete
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchOsmAddress(trimmed);
        if (!cancelled) {
          setSearchResults(results);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const resolveAndSetPinAddress = useCallback(async (lat: number, lng: number) => {
    setAddress((prev) => ({ ...prev, lat, lng }));
    setIsResolvingPin(true);
    try {
      const resolved = await reverseGeocodeOsm(lat, lng);
      setAddress(resolved);
      saveDeliveryAddress(resolved);
    } finally {
      setIsResolvingPin(false);
    }
  }, []);

  const handleSelectAddressResult = useCallback(
    (selected: DeliveryAddress) => {
      setAddress(selected);
      saveDeliveryAddress(selected);
      setSearchQuery('');
      setSearchResults([]);
      syncMapPin(selected.lat, selected.lng, 16);
    },
    [syncMapPin]
  );

  const handleUseCurrentLocation = useCallback(async () => {
    setIsLocatingGps(true);
    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        if (Platform.OS === 'android') {
          try {
            await Location.enableNetworkProviderAsync();
          } catch (err: any) {
            const msg = String(err?.message || '').toLowerCase();
            if (!msg.includes('cancel') && !msg.includes('denied')) {
              Alert.alert(
                'Enable Location Services',
                'Turn on device location in Settings to automatically pin your delivery address.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Open Settings', onPress: () => Linking.openSettings() },
                ]
              );
            }
            return;
          }
        } else {
          Alert.alert(
            'Enable Location Services',
            'Turn on Location Services in Settings to automatically pin your delivery address.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }
      }

      let { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (!canAskAgain) {
          Alert.alert(
            'Location Permission Required',
            'Allow location access in app Settings so we can center the delivery pin on your location.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }

        const retry = await Location.requestForegroundPermissionsAsync();
        status = retry.status;
        if (status !== 'granted') {
          if (!retry.canAskAgain) {
            Alert.alert(
              'Location Permission Required',
              'Allow location access in app Settings so we can center the delivery pin on your location.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Open Settings', onPress: () => Linking.openSettings() },
              ]
            );
          }
          return;
        }
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = position.coords;
      syncMapPin(latitude, longitude, 16);
      await resolveAndSetPinAddress(latitude, longitude);
    } catch {
      Alert.alert(
        'Location Unavailable',
        'Unable to read your current GPS location. Open Settings to check permissions or move the map pin manually.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]
      );
    } finally {
      setIsLocatingGps(false);
    }
  }, [resolveAndSetPinAddress, syncMapPin]);

  const handleMapMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (
          data?.type === 'PIN_MOVED' &&
          typeof data.lat === 'number' &&
          typeof data.lng === 'number'
        ) {
          await resolveAndSetPinAddress(data.lat, data.lng);
        }
      } catch {
        // ignore malformed bridge messages
      }
    },
    [resolveAndSetPinAddress]
  );

  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  const paymentOptions: PaymentOptions = {
    amount: totalAmount,
    description: `Califnco Water Purifier Order (${items.length} items)`,
    customerName: user?.name || 'Customer',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
  };

  const finalizeOrderAfterPayment = async (paymentId: string) => {
    if (finalizeLockRef.current || orderPlaced) return;
    if (!isOnline || !(await checkIsOnline())) {
      setRazorpayVisible(false);
      payLockRef.current = false;
      showToast('error', 'Offline', OFFLINE_ACTION_MESSAGE);
      return;
    }
    finalizeLockRef.current = true;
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

      saveDeliveryAddress(address);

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
      showToast(
        'success',
        'Order Placed',
        `Order #${orderId.slice(-6).toUpperCase()} confirmed.`
      );
    } catch (err: any) {
      finalizeLockRef.current = false;
      payLockRef.current = false;
      showToast(
        'error',
        'Order Save Error',
        err?.message || `Saving order failed (Payment ID: ${paymentId}).`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayNow = async () => {
    if (payLockRef.current || isProcessing || razorpayVisible || orderPlaced) {
      return;
    }

    if (!user) {
      setPendingCheckout(true);
      navigation.navigate('Login', { redirectTo: 'Checkout' });
      return;
    }

    if (items.length === 0) {
      showToast('error', 'Empty Cart', 'Add items to your cart before checking out.');
      return;
    }

    if (!address.text.trim()) {
      showToast(
        'error',
        'Delivery Address Required',
        'Search an address, tap the map, or use GPS.'
      );
      return;
    }

    const keyId = getStripePublishableKey();
    if (!keyId) {
      showToast('error', 'Payment Unavailable', 'Payment gateway is currently unavailable.');
      return;
    }

    if (!isOnline || !(await checkIsOnline())) {
      showToast('error', 'Offline', OFFLINE_ACTION_MESSAGE);
      return;
    }

    payLockRef.current = true;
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
          payLockRef.current = false;
          showToast(
            'error',
            'Out of Stock',
            `${cartItem.product.name} is currently out of stock.`
          );
          return;
        }
        if (cartItem.quantity > liveStock) {
          payLockRef.current = false;
          showToast(
            'error',
            'Insufficient Stock',
            `Only ${liveStock} unit(s) of ${cartItem.product.name} available.`
          );
          return;
        }
      }

      setRazorpayKey(keyId);
      setRazorpayVisible(true);
    } catch (err: any) {
      payLockRef.current = false;
      showToast(
        'error',
        'Stock Check Failed',
        err?.message || 'Unable to verify product availability.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // Order Success Screen View
  if (orderPlaced) {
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
        <View style={styles.successContainer}>
          <View style={styles.successIconBadge}>
            <Text style={styles.successCheckmark}>✓</Text>
          </View>

          <Text style={[styles.successTitle, { color: tokens.text }]}>
            Order Placed Successfully!
          </Text>
          <Text style={[styles.successSubtitle, { color: tokens.subtext }]}>
            Order ID:{' '}
            <Text style={[styles.orderIdHighlight, { color: tokens.primary }]}>
              #{orderPlaced.id}
            </Text>
          </Text>

          <View
            style={[
              styles.successReceiptCard,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
          >
            <View style={styles.receiptRow}>
              <Text style={[styles.receiptLabel, { color: tokens.subtext }]}>Transaction ID</Text>
              <Text style={[styles.receiptValue, { color: tokens.text }]}>
                {orderPlaced.paymentId}
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={[styles.receiptLabel, { color: tokens.subtext }]}>Payment Method</Text>
              <Text style={[styles.receiptValue, { color: tokens.text }]}>
                Online Payment (UPI / Card)
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={[styles.receiptLabel, { color: tokens.subtext }]}>Total Paid</Text>
              <Text style={[styles.receiptTotal, { color: tokens.primary }]}>
                {formatINR(orderPlaced.totalAmount)}
              </Text>
            </View>

            <View style={[styles.receiptDivider, { backgroundColor: tokens.border }]} />

            <Text style={[styles.receiptLabel, { color: tokens.subtext }]}>
              Delivery Destination
            </Text>
            <Text style={[styles.receiptAddressText, { color: tokens.text }]} numberOfLines={2}>
              {orderPlaced.deliveryAddress.text}
            </Text>
          </View>

          <View
            style={[
              styles.alertNotifBox,
              { backgroundColor: tokens.infoBg, borderColor: tokens.infoBorder },
            ]}
          >
            <Text style={[styles.alertNotifTitle, { color: tokens.infoText }]}>
              Order Confirmation Sent
            </Text>
            <Text style={[styles.alertNotifText, { color: tokens.subtext }]}>
              • Order receipt emailed to {user?.email || 'your email'}
            </Text>
            <Text style={[styles.alertNotifText, { color: tokens.subtext }]}>
              • Order update SMS sent to {user?.phone || 'your registered phone'}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.ordersButton, { backgroundColor: tokens.primaryBtn }]}
            onPress={() => navigation.navigate('MainTabs', { screen: 'Orders' })}
            activeOpacity={0.75}
          >
            <Text style={styles.ordersButtonText}>View in Order History</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.continueShoppingBtn,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
            onPress={() => navigation.navigate('MainTabs', { screen: 'CatalogTab' })}
            activeOpacity={0.75}
          >
            <Text style={[styles.continueShoppingBtnText, { color: tokens.subtext }]}>
              Return to Catalog
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[
        styles.safeArea,
        { paddingTop: Math.max(insets.top, 16), backgroundColor: tokens.card },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ToastBanner
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onDismiss={dismissToast}
      />

      {/* Navigation Header */}
      <View
        style={[
          styles.navBar,
          { backgroundColor: tokens.card, borderBottomColor: tokens.border },
        ]}
      >
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: tokens.cardSubtle }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
        >
          <Text style={[styles.backButtonText, { color: tokens.primary }]}>← Back to Cart</Text>
        </TouchableOpacity>
        <Text style={[styles.navTitle, { color: tokens.text }]}>Secure Checkout</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { backgroundColor: tokens.bg }]}
        style={{ backgroundColor: tokens.bg }}
        scrollEnabled={!isMapInteracting}
        keyboardShouldPersistTaps="handled"
      >
        {/* Interactive Delivery Address & Map Section */}
        <View
          style={[
            styles.cardSection,
            { backgroundColor: tokens.card, borderColor: tokens.border },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleGroup}>
              <Ionicons name="location-outline" size={18} color={tokens.primary} />
              <Text style={[styles.sectionTitle, { color: tokens.text }]}>Delivery Address</Text>
            </View>
            <TouchableOpacity
              onPress={() => setAddressModalVisible(true)}
              style={[styles.changeAddressBtn, { backgroundColor: tokens.infoBg }]}
              activeOpacity={0.75}
            >
              <Text style={[styles.changeAddressBtnText, { color: tokens.primary }]}>
                Full Search
              </Text>
            </TouchableOpacity>
          </View>

          {/* Inline OpenStreetMap Address Search Autocomplete */}
          <View
            style={[
              styles.searchInputRow,
              { backgroundColor: tokens.inputBg, borderColor: tokens.border },
            ]}
          >
            <Ionicons name="search-outline" size={16} color={tokens.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: tokens.text }]}
              placeholder="Search street, area, landmark, or PIN code..."
              placeholderTextColor={tokens.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {isSearching ? (
              <ActivityIndicator size="small" color={tokens.primary} />
            ) : searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={16} color={tokens.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Inline Autocomplete Suggestions */}
          {searchResults.length > 0 && (
            <View
              style={[
                styles.autocompleteDropdown,
                { backgroundColor: tokens.card, borderColor: tokens.border },
              ]}
            >
              {searchResults.map((item, idx) => (
                <TouchableOpacity
                  key={`${item.lat}-${item.lng}-${idx}`}
                  style={[
                    styles.autocompleteRow,
                    { borderBottomColor: tokens.border },
                    idx === searchResults.length - 1 && styles.autocompleteRowLast,
                  ]}
                  onPress={() => handleSelectAddressResult(item)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="location"
                    size={15}
                    color={tokens.primary}
                    style={{ marginTop: 2 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.autocompleteText, { color: tokens.text }]}
                      numberOfLines={2}
                    >
                      {item.text}
                    </Text>
                    <Text style={[styles.autocompleteCoords, { color: tokens.textMuted }]}>
                      {item.lat.toFixed(4)}°, {item.lng.toFixed(4)}°
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Use My Current GPS Location Button */}
          <TouchableOpacity
            style={[
              styles.gpsButton,
              { backgroundColor: tokens.infoBg, borderColor: tokens.infoBorder },
            ]}
            onPress={handleUseCurrentLocation}
            disabled={isLocatingGps}
            activeOpacity={0.8}
          >
            {isLocatingGps ? (
              <ActivityIndicator size="small" color={tokens.primary} />
            ) : (
              <Ionicons name="navigate-outline" size={15} color={tokens.primary} />
            )}
            <Text style={[styles.gpsButtonText, { color: tokens.primary }]}>
              {isLocatingGps ? 'Detecting GPS Location...' : 'Use My Current Location'}
            </Text>
          </TouchableOpacity>

          {/* Interactive OpenStreetMap Pin-Drop Card */}
          <View
            style={[styles.mapContainer, { borderColor: tokens.border }]}
            onTouchStart={() => setIsMapInteracting(true)}
            onTouchEnd={() => setIsMapInteracting(false)}
            onTouchCancel={() => setIsMapInteracting(false)}
          >
            <OsmMapWebView
              ref={webViewRef}
              source={{ html: mapHtml }}
              style={styles.mapWebView}
              onMessage={handleMapMessage}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              nestedScrollEnabled={true}
              scrollEnabled={false}
            />
            <View pointerEvents="none" style={styles.mapHintPill}>
              <Text style={styles.mapHintText}>Tap map or drag pin to adjust</Text>
            </View>
          </View>

          {/* Confirmed Address Readout */}
          <View
            style={[
              styles.addressDisplayCard,
              { backgroundColor: tokens.bg, borderColor: tokens.border },
            ]}
          >
            <View style={styles.addressTopRow}>
              <Text style={[styles.addressName, { color: tokens.text }]}>
                {user?.name || 'Delivery Recipient'}
              </Text>
              {isResolvingPin && (
                <View style={styles.resolvingBadge}>
                  <ActivityIndicator size="small" color={tokens.primary} />
                  <Text style={[styles.resolvingText, { color: tokens.primary }]}>
                    Resolving address...
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.addressText, { color: tokens.subtext }]}>
              {address.text.trim()
                ? address.text
                : 'No delivery address selected yet. Search above, tap the map, or use GPS.'}
            </Text>

            {address.text.trim().length > 0 && (
              <View style={styles.osmBadgeRow}>
                <View style={[styles.osmBadge, { backgroundColor: tokens.infoBg }]}>
                  <Text style={[styles.osmBadgeText, { color: tokens.infoText }]}>
                    Pinned Coordinates: {address.lat.toFixed(4)}°, {address.lng.toFixed(4)}°
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Order Summary Section */}
        <View
          style={[
            styles.cardSection,
            { backgroundColor: tokens.card, borderColor: tokens.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: tokens.text }]}>
            Items in Order ({items.length})
          </Text>

          {items.map((item) => (
            <View
              key={item.product.id}
              style={[styles.orderItemRow, { borderBottomColor: tokens.border }]}
            >
              <View style={styles.itemTitleCol}>
                <Text style={[styles.itemName, { color: tokens.text }]} numberOfLines={1}>
                  {item.product.name}
                </Text>
                <Text style={[styles.itemSubtext, { color: tokens.subtext }]}>
                  Qty: {item.quantity} × {formatINR(item.unitPrice)}
                </Text>
              </View>
              <Text style={[styles.itemPrice, { color: tokens.text }]}>
                {formatINR(item.totalPrice)}
              </Text>
            </View>
          ))}

          {totalSavings > 0 && (
            <View style={styles.savingsRow}>
              <Text style={[styles.savingsLabel, { color: tokens.successText }]}>
                Wholesale Bulk Savings
              </Text>
              <Text style={[styles.savingsValue, { color: tokens.successText }]}>
                −{formatINR(totalSavings)}
              </Text>
            </View>
          )}

          <View style={[styles.totalRow, { borderTopColor: tokens.border }]}>
            <Text style={[styles.totalLabel, { color: tokens.text }]}>Total Payable</Text>
            <Text style={[styles.totalValue, { color: tokens.primary }]}>
              {formatINR(totalAmount)}
            </Text>
          </View>
        </View>

        {/* Payment Method Section */}
        <View
          style={[
            styles.cardSection,
            { backgroundColor: tokens.card, borderColor: tokens.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: tokens.text }]}>Payment Gateway</Text>

          <View
            style={[
              styles.paymentMethodCard,
              { backgroundColor: tokens.bg, borderColor: tokens.border },
            ]}
          >
            <View style={[styles.radioSelected, { borderColor: tokens.primary }]}>
              <View style={[styles.radioInner, { backgroundColor: tokens.primary }]} />
            </View>
            <View style={styles.paymentInfo}>
              <Text style={[styles.paymentTitle, { color: tokens.text }]}>Online Payment</Text>
              <Text style={[styles.paymentSubtitle, { color: tokens.subtext }]}>
                Supports UPI, Credit/Debit Cards, NetBanking, and Wallets
              </Text>
            </View>
            <View style={[styles.testBadge, { backgroundColor: tokens.successBg }]}>
              <Text style={[styles.testBadgeText, { color: tokens.successText }]}>SECURE</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Pay Button */}
      <View
        style={[
          styles.bottomBar,
          {
            paddingBottom: Math.max(insets.bottom, 14),
            backgroundColor: tokens.card,
            borderTopColor: tokens.border,
          },
        ]}
      >
        <View style={styles.bottomTotalCol}>
          <Text style={[styles.bottomTotalLabel, { color: tokens.textMuted }]}>
            Total Amount
          </Text>
          <Text style={[styles.bottomTotalValue, { color: tokens.text }]}>
            {formatINR(totalAmount)}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.payButton,
            { backgroundColor: tokens.primaryBtn },
            isProcessing && styles.buttonDisabled,
          ]}
          onPress={handlePayNow}
          disabled={isProcessing}
          activeOpacity={0.75}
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
        onSelectAddress={handleSelectAddressResult}
        onClose={() => setAddressModalVisible(false)}
      />

      {/* Checkout Payment Modal */}
      <RazorpayCheckoutModal
        visible={razorpayVisible}
        keyId={razorpayKey}
        options={paymentOptions}
        onSuccess={finalizeOrderAfterPayment}
        onError={(msg) => {
          payLockRef.current = false;
          setRazorpayVisible(false);
          showToast('error', 'Payment Failed', msg);
        }}
        onCancel={() => {
          payLockRef.current = false;
          setRazorpayVisible(false);
          showToast('info', 'Payment Cancelled', 'No order has been placed.');
        }}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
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
    backgroundColor: '#F8FAFC',
  },
  cardSection: {
    backgroundColor: colors.surface,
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
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  changeAddressBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: '#E0F2FE',
    borderRadius: 8,
  },
  changeAddressBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  autocompleteDropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    marginBottom: 10,
    overflow: 'hidden',
  },
  autocompleteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  autocompleteRowLast: {
    borderBottomWidth: 0,
  },
  autocompleteText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 17,
  },
  autocompleteCoords: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  gpsButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  mapContainer: {
    height: 210,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginBottom: 12,
    position: 'relative',
  },
  mapWebView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  mapHintPill: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  mapHintText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  addressDisplayCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  addressName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  resolvingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  resolvingText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.primary,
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
    color: colors.primary,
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
    backgroundColor: colors.secondary,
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
