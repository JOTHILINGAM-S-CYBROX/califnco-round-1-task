/**
 * ProductDetailScreen - Tabbed Product Detail, Left Thumbnail Strip & Dual Sticky Bar
 * Light-mode #F8FAFC / #FFFFFF aesthetic with #0284C7 sky-blue brand palette.
 * Features vertical left image thumbnails, fullscreen pinch/double-tap zoom modal,
 * native image + califnco:// deep-link Share, read-only Reviews tab, and Add to Cart / Buy Now bar.
 */
import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Animated,
  PanResponder,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  Share,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import { colors } from '../theme/colors';
import { Product, ProductReview } from '../types';
import {
  getProductById,
  getProducts,
  getCachedProductById,
  getCachedProducts,
  getCachedProductsSync,
} from '../services/catalogService';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { ToastBanner, ToastType } from '../components/ToastBanner';

interface ProductDetailScreenProps {
  route: any;
  navigation: any;
}

interface FullscreenZoomModalProps {
  visible: boolean;
  images: string[];
  currentIndex: number;
  title: string;
  category?: string;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

const getTouchDistance = (
  t1: { pageX: number; pageY: number },
  t2: { pageX: number; pageY: number }
): number => {
  const dx = t1.pageX - t2.pageX;
  const dy = t1.pageY - t2.pageY;
  return Math.sqrt(dx * dx + dy * dy);
};

const FullscreenZoomModal: React.FC<FullscreenZoomModalProps> = ({
  visible,
  images,
  currentIndex,
  title,
  category,
  onChangeIndex,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { isDark, tokens } = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const translateXAnim = useRef(new Animated.Value(0)).current;
  const translateYAnim = useRef(new Animated.Value(0)).current;

  const scaleRef = useRef(1);
  const txRef = useRef(0);
  const tyRef = useRef(0);
  const isPinchingRef = useRef(false);
  const pinchStartDistRef = useRef(0);
  const pinchStartScaleRef = useRef(1);
  const panStartTxRef = useRef(0);
  const panStartTyRef = useRef(0);
  const lastTapRef = useRef(0);
  const movedRef = useRef(false);
  const canvasSizeRef = useRef({
    width: screenWidth,
    height: screenHeight * 0.72,
  });

  const [isZoomed, setIsZoomed] = useState(false);

  const clampTranslation = useCallback((tx: number, ty: number, scale: number) => {
    const { width, height } = canvasSizeRef.current;
    const maxTx = Math.max(0, ((scale - 1) * width) / 2);
    const maxTy = Math.max(0, ((scale - 1) * height) / 2);
    return {
      x: Math.max(-maxTx, Math.min(maxTx, tx)),
      y: Math.max(-maxTy, Math.min(maxTy, ty)),
    };
  }, []);

  const applyZoom = useCallback(
    (targetScale: number, animated = true) => {
      const clampedScale = Math.max(1, Math.min(3, targetScale));
      const nextPos =
        clampedScale <= 1.01
          ? { x: 0, y: 0 }
          : clampTranslation(txRef.current, tyRef.current, clampedScale);

      scaleRef.current = clampedScale;
      txRef.current = nextPos.x;
      tyRef.current = nextPos.y;
      setIsZoomed(clampedScale > 1.05);

      if (animated) {
        Animated.parallel([
          Animated.spring(scaleAnim, {
            toValue: clampedScale,
            useNativeDriver: true,
            friction: 7,
            tension: 80,
          }),
          Animated.spring(translateXAnim, {
            toValue: nextPos.x,
            useNativeDriver: true,
            friction: 7,
            tension: 80,
          }),
          Animated.spring(translateYAnim, {
            toValue: nextPos.y,
            useNativeDriver: true,
            friction: 7,
            tension: 80,
          }),
        ]).start();
      } else {
        scaleAnim.setValue(clampedScale);
        translateXAnim.setValue(nextPos.x);
        translateYAnim.setValue(nextPos.y);
      }
    },
    [clampTranslation, scaleAnim, translateXAnim, translateYAnim]
  );

  useEffect(() => {
    if (visible) {
      applyZoom(1, false);
      lastTapRef.current = 0;
    }
  }, [visible, currentIndex, applyZoom]);

  const toggleDoubleTapZoom = useCallback(() => {
    if (scaleRef.current > 1.15) {
      applyZoom(1, true);
    } else {
      txRef.current = 0;
      tyRef.current = 0;
      applyZoom(2.5, true);
    }
  }, [applyZoom]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        movedRef.current = false;
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          isPinchingRef.current = true;
          pinchStartDistRef.current = getTouchDistance(touches[0], touches[1]);
          pinchStartScaleRef.current = scaleRef.current;
        } else {
          isPinchingRef.current = false;
          panStartTxRef.current = txRef.current;
          panStartTyRef.current = tyRef.current;
        }
      },
      onPanResponderMove: (evt, gestureState) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          movedRef.current = true;
          const dist = getTouchDistance(touches[0], touches[1]);
          if (!isPinchingRef.current) {
            isPinchingRef.current = true;
            pinchStartDistRef.current = dist;
            pinchStartScaleRef.current = scaleRef.current;
            return;
          }
          if (pinchStartDistRef.current > 0) {
            const rawScale =
              pinchStartScaleRef.current * (dist / pinchStartDistRef.current);
            const nextScale = Math.max(1, Math.min(3, rawScale));
            scaleRef.current = nextScale;
            scaleAnim.setValue(nextScale);

            const clamped = clampTranslation(txRef.current, tyRef.current, nextScale);
            txRef.current = clamped.x;
            tyRef.current = clamped.y;
            translateXAnim.setValue(clamped.x);
            translateYAnim.setValue(clamped.y);
          }
          return;
        }

        if (!isPinchingRef.current) {
          if (Math.abs(gestureState.dx) > 6 || Math.abs(gestureState.dy) > 6) {
            movedRef.current = true;
          }
          if (scaleRef.current > 1.02) {
            const clamped = clampTranslation(
              panStartTxRef.current + gestureState.dx,
              panStartTyRef.current + gestureState.dy,
              scaleRef.current
            );
            txRef.current = clamped.x;
            tyRef.current = clamped.y;
            translateXAnim.setValue(clamped.x);
            translateYAnim.setValue(clamped.y);
          }
        }
      },
      onPanResponderRelease: () => {
        if (isPinchingRef.current) {
          isPinchingRef.current = false;
          if (scaleRef.current < 1.05) {
            applyZoom(1, true);
          } else {
            setIsZoomed(true);
          }
          return;
        }

        if (!movedRef.current) {
          const now = Date.now();
          if (now - lastTapRef.current < 300) {
            lastTapRef.current = 0;
            toggleDoubleTapZoom();
          } else {
            lastTapRef.current = now;
          }
        }
      },
      onPanResponderTerminate: () => {
        isPinchingRef.current = false;
      },
    })
  ).current;

  const handleCanvasLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      canvasSizeRef.current = { width, height };
    }
  };

  const handlePrev = () => {
    if (images.length <= 1) return;
    const prevIdx = (currentIndex - 1 + images.length) % images.length;
    onChangeIndex(prevIdx);
  };

  const handleNext = () => {
    if (images.length <= 1) return;
    const nextIdx = (currentIndex + 1) % images.length;
    onChangeIndex(nextIdx);
  };

  const activeUri = images[currentIndex] || images[0] || '';

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.zoomModalContainer,
          {
            backgroundColor: tokens.bg,
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />

        <View
          style={[
            styles.zoomHeaderBar,
            { backgroundColor: tokens.card, borderBottomColor: tokens.border },
          ]}
        >
          <View style={styles.zoomTitleWrap}>
            {!!category && (
              <View style={[styles.zoomCategoryChip, { backgroundColor: tokens.infoBg }]}>
                <Text style={[styles.zoomCategoryText, { color: tokens.primary }]}>
                  {category.toUpperCase()}
                </Text>
              </View>
            )}
            <Text style={[styles.zoomHeaderTitle, { color: tokens.text }]} numberOfLines={1}>
              {title}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.zoomCloseButton, { backgroundColor: tokens.cardSubtle }]}
            onPress={onClose}
            activeOpacity={0.75}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={[styles.zoomCloseIcon, { color: tokens.text }]}>✕</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.zoomStage} onLayout={handleCanvasLayout}>
          <Animated.View
            style={[
              styles.zoomImageWrapper,
              {
                transform: [
                  { translateX: translateXAnim },
                  { translateY: translateYAnim },
                  { scale: scaleAnim },
                ],
              },
            ]}
            {...panResponder.panHandlers}
          >
            {!!activeUri && (
              <Image
                source={{ uri: activeUri }}
                style={{
                  width: screenWidth - 24,
                  height: screenHeight * 0.66,
                }}
                resizeMode="contain"
              />
            )}
          </Animated.View>

          {images.length > 1 && (
            <>
              <TouchableOpacity
                style={[styles.modalArrowButton, styles.modalArrowLeft]}
                onPress={handlePrev}
                activeOpacity={0.75}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Previous product image"
              >
                <Text style={styles.modalArrowText}>‹</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalArrowButton, styles.modalArrowRight]}
                onPress={handleNext}
                activeOpacity={0.75}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Next product image"
              >
                <Text style={styles.modalArrowText}>›</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View
          style={[
            styles.zoomFooterBar,
            { backgroundColor: tokens.card, borderTopColor: tokens.border },
          ]}
        >
          <View style={styles.zoomFooterTopRow}>
            <View style={[styles.zoomCounterPill, { backgroundColor: tokens.cardSubtle }]}>
              <Text style={[styles.zoomCounterText, { color: tokens.text }]}>
                {images.length > 0 ? `${currentIndex + 1} / ${images.length}` : '1 / 1'}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.zoomTogglePill,
                { backgroundColor: tokens.infoBg, borderColor: tokens.infoBorder },
                isZoomed && { backgroundColor: tokens.primaryBtn, borderColor: tokens.primaryBtn },
              ]}
              onPress={toggleDoubleTapZoom}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.zoomToggleText,
                  { color: isZoomed ? '#FFFFFF' : tokens.primary },
                ]}
              >
                {isZoomed ? 'Reset 1x' : 'Zoom 2.5x'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.zoomFooterHint, { color: tokens.textMuted }]}>
            Pinch or double-tap image to zoom • Drag to pan
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const getReviewTimeMs = (createdAt: any): number => {
  if (!createdAt) return 0;
  if (typeof createdAt?.toDate === 'function') {
    return createdAt.toDate().getTime();
  }
  const parsed = new Date(createdAt).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const formatReviewDate = (createdAt: any): string => {
  const ms = getReviewTimeMs(createdAt);
  if (!ms) return 'Recent';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

interface SimilarProductCardProps {
  item: Product;
  isApprovedDealer: boolean;
  onPress: (productId: string) => void;
}

const SimilarProductCard = memo<SimilarProductCardProps>(
  ({ item, isApprovedDealer, onPress }) => {
    const { tokens } = useTheme();
    const hasRating = typeof item.rating === 'number' && item.rating > 0;
    const price = isApprovedDealer ? item.wholesalePrice : item.retailPrice;
    return (
      <TouchableOpacity
        style={[
          styles.similarCard,
          { backgroundColor: tokens.card, borderColor: tokens.border },
        ]}
        onPress={() => onPress(item.id)}
        activeOpacity={0.75}
      >
        <Image
          source={{ uri: item.imageUrl }}
          style={[styles.similarImage, { backgroundColor: tokens.cardSubtle }]}
          resizeMode="cover"
        />
        <View style={styles.similarBody}>
          <Text style={[styles.similarCategory, { color: tokens.primary }]} numberOfLines={1}>
            {item.category}
          </Text>
          <Text style={[styles.similarName, { color: tokens.text }]} numberOfLines={2}>
            {item.name}
          </Text>
          <View style={styles.similarFooter}>
            <Text style={[styles.similarPrice, { color: tokens.primary }]}>
              {'₹' + Number(price || 0).toLocaleString('en-IN')}
            </Text>
            <Text style={[styles.similarRating, { color: tokens.subtext }]}>
              ★ {hasRating ? Number(item.rating).toFixed(1) : 'New'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }
);

export const ProductDetailScreen: React.FC<ProductDetailScreenProps> = ({
  route,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { isDark, tokens } = useTheme();
  const productId: string | undefined =
    route?.params?.productId ?? route?.params?.product?.id;
  const { user, setPendingCheckout } = useAuth();
  const { items, totalItems, addToCart } = useCart();

  const mainScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const isSharingRef = useRef(false);

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoomVisible, setZoomVisible] = useState(false);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isSharing, setIsSharing] = useState(false);
  const [activeContentTab, setActiveContentTab] = useState<'about' | 'reviews'>('about');

  // Verified-buyer reviews state (read-only)
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [showAllReviews, setShowAllReviews] = useState(false);

  // Similar products state
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);

  // Floating toast state
  const [toast, setToast] = useState<{
    visible: boolean;
    type: ToastType;
    title: string;
    message: string;
  }>({ visible: false, type: 'success', title: '', message: '' });

  const isApprovedDealer = Boolean(user?.role === 'dealer' && user?.isApproved);

  const showToast = useCallback((type: ToastType, title: string, message: string) => {
    setToast({ visible: true, type, title, message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  useEffect(() => {
    let isMounted = true;

    const applyProductState = (data: Product | undefined, allProducts: Product[]) => {
      if (!isMounted) return;
      if (data) {
        setProduct(data);
        const others = allProducts.filter((p) => p.id !== data.id);
        const sameCategory = others.filter((p) => p.category === data.category);
        const otherCategories = others.filter((p) => p.category !== data.category);
        setSimilarProducts([...sameCategory, ...otherCategories].slice(0, 12));
      } else {
        setProduct(null);
        setSimilarProducts([]);
      }
    };

    const loadProductAndRelated = async () => {
      if (!productId) {
        setProduct(null);
        setSimilarProducts([]);
        setLoading(false);
        return;
      }

      setSelectedImageIdx(0);
      setZoomVisible(false);
      setShowAllReviews(false);
      setActiveContentTab('about');
      mainScrollRef.current?.scrollTo({ y: 0, animated: false });
      carouselRef.current?.scrollTo({ x: 0, animated: false });

      const syncList = getCachedProductsSync();
      const syncItem = syncList?.find((p) => p.id === productId);
      if (syncItem && syncList) {
        applyProductState(syncItem, syncList);
        setLoading(false);
      } else {
        const [cachedItem, cachedList] = await Promise.all([
          getCachedProductById(productId),
          getCachedProducts(),
        ]);
        if (!isMounted) return;
        if (cachedItem) {
          applyProductState(cachedItem, cachedList);
          setLoading(false);
        } else {
          setLoading(true);
        }
      }

      const liveDocPromise = getProductById(productId);
      const allProductsPromise = getProducts();

      const liveData = await liveDocPromise;
      if (!isMounted) return;
      if (liveData) {
        setProduct(liveData);
        setLoading(false);
      }

      const allProducts = await allProductsPromise;
      if (!isMounted) return;
      applyProductState(liveData, allProducts);
      setLoading(false);
    };

    loadProductAndRelated();

    return () => {
      isMounted = false;
    };
  }, [productId]);

  useEffect(() => {
    let isMounted = true;

    const fetchReviews = async () => {
      if (!productId) {
        if (isMounted) {
          setReviews([]);
          setReviewsLoading(false);
        }
        return;
      }
      setReviewsLoading(true);
      try {
        const reviewsQuery = query(
          collection(db, 'reviews'),
          where('productId', '==', productId)
        );
        const snapshot = await getDocs(reviewsQuery);
        if (!isMounted) return;

        const fetched: ProductReview[] = [];
        snapshot.forEach((docSnap) => {
          fetched.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<ProductReview, 'id'>),
          });
        });

        fetched.sort(
          (a, b) => getReviewTimeMs(b.createdAt) - getReviewTimeMs(a.createdAt)
        );
        setReviews(fetched);
      } catch {
        if (isMounted) setReviews([]);
      } finally {
        if (isMounted) setReviewsLoading(false);
      }
    };

    fetchReviews();

    return () => {
      isMounted = false;
    };
  }, [productId]);

  const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

  const handleAddToCart = () => {
    if (!product) return;
    const result = addToCart(product, 1);
    if (!result.ok) {
      if (result.reason === 'out_of_stock') {
        showToast('error', 'Out of Stock', 'This product is currently out of stock.');
      } else {
        showToast(
          'error',
          'Stock Limit Reached',
          `Only ${result.availableStock} unit(s) available.`
        );
      }
      return;
    }

    showToast('success', 'Added to Cart', `${product.name} added to your cart.`);
  };

  const handleBuyNow = () => {
    if (!product) return;
    const available = Math.max(0, Number(product.stock ?? 0));
    if (available <= 0) {
      showToast('error', 'Out of Stock', 'This product is currently out of stock.');
      return;
    }

    const existingQty = items.find((i) => i.product.id === product.id)?.quantity ?? 0;
    if (existingQty === 0) {
      const result = addToCart(product, 1);
      if (!result.ok) {
        showToast('error', 'Unable to Add', 'Could not add this item for checkout.');
        return;
      }
    }

    if (!user) {
      setPendingCheckout(true);
      navigation.navigate('Login', { redirectTo: 'Checkout' });
      return;
    }

    navigation.navigate('Checkout');
  };

  const handleSelectImage = (index: number) => {
    setSelectedImageIdx(index);
    carouselRef.current?.scrollTo({
      x: index * screenWidth,
      animated: true,
    });
  };

  const handleCarouselMomentumEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    if (screenWidth <= 0) return;
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIdx = Math.round(offsetX / screenWidth);
    if (nextIdx >= 0 && nextIdx < galleryImages.length) {
      setSelectedImageIdx(nextIdx);
    }
  };

  const handleZoomIndexChange = (nextIndex: number) => {
    setSelectedImageIdx(nextIndex);
    carouselRef.current?.scrollTo({
      x: nextIndex * screenWidth,
      animated: false,
    });
  };

  const handleOpenSimilarProduct = useCallback(
    (targetProductId: string) => {
      if (typeof navigation.push === 'function') {
        navigation.push('ProductDetail', { productId: targetProductId });
      } else {
        navigation.navigate('ProductDetail', { productId: targetProductId });
      }
    },
    [navigation]
  );

  const handleShareProduct = useCallback(async () => {
    if (!product || isSharingRef.current) return;
    isSharingRef.current = true;
    setIsSharing(true);

    const deepLink = Linking.createURL(`product/${product.id}`);
    const schemeDeepLink = `califnco://product/${product.id}`;
    const activePrice = isApprovedDealer ? product.wholesalePrice : product.retailPrice;
    const priceLabel = isApprovedDealer ? 'Wholesale Price' : 'Price';
    const specEntries = product.specifications
      ? Object.entries(product.specifications).slice(0, 2)
      : [];
    const specsHighlight =
      specEntries.length > 0
        ? `Highlights: ${specEntries.map(([k, v]) => `${k}: ${v}`).join(' • ')}\n`
        : '';
    const linkBlock =
      deepLink === schemeDeepLink
        ? deepLink
        : `${schemeDeepLink}\n${deepLink}`;

    const shareMessage =
      `Check out ${product.name} on Califnco Water Purifiers!\n` +
      `Category: ${product.category} | ${priceLabel}: ₹${Number(activePrice || 0).toLocaleString('en-IN')}\n` +
      specsHighlight +
      `Open in app: ${linkBlock}`;

    const primaryImage =
      (Array.isArray(product.images) && product.images[0]) ||
      product.imageUrl ||
      (product as Product & { image?: string }).image ||
      '';

    try {
      await Clipboard.setStringAsync(shareMessage).catch(() => {});

      if (primaryImage && (await Sharing.isAvailableAsync())) {
        try {
          const safeFileId = product.id.replace(/[^a-zA-Z0-9_-]/g, '_');
          const destFile = new File(Paths.cache, `califnco-${safeFileId}.jpg`);
          const downloaded = await File.downloadFileAsync(primaryImage, destFile, {
            idempotent: true,
          });
          await Sharing.shareAsync(downloaded.uri, {
            mimeType: 'image/jpeg',
            dialogTitle: `Share ${product.name}`,
          });
          return;
        } catch {
          // Fall back cleanly to text + deep-link share
        }
      }

      await Share.share(
        {
          title: product.name,
          message: shareMessage,
          url: deepLink,
        },
        { dialogTitle: `Share ${product.name}` }
      );
    } catch {
      // Ignore dismissal cleanly
    } finally {
      isSharingRef.current = false;
      setIsSharing(false);
    }
  }, [product, isApprovedDealer]);

  const similarKeyExtractor = useCallback((item: Product) => item.id, []);

  const renderSimilarItem = useCallback(
    ({ item }: { item: Product }) => (
      <SimilarProductCard
        item={item}
        isApprovedDealer={isApprovedDealer}
        onPress={handleOpenSimilarProduct}
      />
    ),
    [isApprovedDealer, handleOpenSimilarProduct]
  );

  if (loading) {
    return (
      <View
        style={[
          styles.safeArea,
          { paddingTop: Math.max(insets.top, 14), backgroundColor: tokens.bg },
        ]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={[styles.centerContainer, { backgroundColor: tokens.bg }]}>
          <ActivityIndicator color={tokens.primary} size="large" />
          <Text style={[styles.loadingText, { color: tokens.subtext }]}>
            Loading Product Details...
          </Text>
        </View>
      </View>
    );
  }

  if (!product) {
    return (
      <View
        style={[
          styles.safeArea,
          { paddingTop: Math.max(insets.top, 14), backgroundColor: tokens.bg },
        ]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View
          style={[
            styles.navBar,
            { backgroundColor: tokens.card, borderBottomColor: tokens.border },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.iconCircleBtn,
              { backgroundColor: tokens.bg, borderColor: tokens.border },
            ]}
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('CatalogList');
              }
            }}
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-back" size={22} color={tokens.text} />
          </TouchableOpacity>
          <Text style={[styles.navTitle, { color: tokens.text }]}>Product Unavailable</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={[styles.centerContainer, { backgroundColor: tokens.bg }]}>
          <Text style={[styles.loadingText, { color: tokens.subtext }]}>
            This product is no longer available.
          </Text>
        </View>
      </View>
    );
  }

  const galleryImages =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : product.imageUrl
        ? [product.imageUrl]
        : [];
  const safeImageIdx = Math.min(
    selectedImageIdx,
    Math.max(0, galleryImages.length - 1)
  );

  const availableStock = Math.max(0, Number(product.stock ?? 0));
  const isOutOfStock = availableStock <= 0;
  const inCartQty = items.find((i) => i.product.id === product.id)?.quantity ?? 0;
  const atStockLimit = !isOutOfStock && inCartQty >= availableStock;

  const displayedRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length
        ).toFixed(1)
      : typeof product.rating === 'number' && product.rating > 0
        ? product.rating.toFixed(1)
        : null;

  const reviewCountDisplay =
    reviews.length > 0 ? reviews.length : Number(product.reviewCount ?? 0);

  const activePrice = isApprovedDealer ? product.wholesalePrice : product.retailPrice;
  const skuValue = (product as Product & { sku?: string }).sku || product.id;

  const specRows: Array<{ key: string; val: string }> = [
    { key: 'Category', val: product.category },
    { key: 'SKU', val: skuValue },
    { key: 'Warranty', val: '1 Year Califnco Warranty' },
    ...(isApprovedDealer
      ? [
          { key: 'Wholesale Rate', val: formatINR(product.wholesalePrice) },
          { key: 'Min Bulk Qty', val: `${product.minBulkQty} Units` },
        ]
      : []),
    ...Object.entries(product.specifications || {}).map(([key, val]) => ({
      key,
      val: String(val),
    })),
  ];

  return (
    <View
      style={[
        styles.safeArea,
        { paddingTop: Math.max(insets.top, 14), backgroundColor: tokens.card },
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

      {/* Top Navigation Bar */}
      <View
        style={[
          styles.navBar,
          { backgroundColor: tokens.card, borderBottomColor: tokens.border },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.iconCircleBtn,
            { backgroundColor: tokens.bg, borderColor: tokens.border },
          ]}
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('CatalogList');
            }
          }}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color={tokens.text} />
        </TouchableOpacity>

        <View style={styles.navRightGroup}>
          <TouchableOpacity
            style={[
              styles.iconCircleBtn,
              { backgroundColor: tokens.bg, borderColor: tokens.border },
            ]}
            onPress={handleShareProduct}
            disabled={isSharing}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={`Share ${product.name}`}
          >
            {isSharing ? (
              <ActivityIndicator size="small" color={tokens.primary} />
            ) : (
              <Ionicons name="share-social-outline" size={19} color={tokens.primary} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.iconCircleBtn,
              { backgroundColor: tokens.bg, borderColor: tokens.border },
            ]}
            onPress={() => navigation.navigate('Cart')}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Open Cart"
          >
            <Ionicons name="bag-outline" size={20} color={tokens.text} />
            {totalItems > 0 && (
              <View
                style={[
                  styles.navCartBadge,
                  { backgroundColor: tokens.primaryBtn, borderColor: tokens.card },
                ]}
              >
                <Text style={styles.navCartBadgeText}>
                  {totalItems > 99 ? '99+' : totalItems}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        ref={mainScrollRef}
        contentContainerStyle={[styles.scrollContent, { backgroundColor: tokens.bg }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Image + Vertical Left Thumbnail Strip */}
        <View style={[styles.imageStage, { backgroundColor: tokens.cardSubtle }]}>
          <ScrollView
            ref={carouselRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleCarouselMomentumEnd}
            scrollEventThrottle={16}
          >
            {galleryImages.map((imgUrl, idx) => (
              <TouchableOpacity
                key={`${imgUrl}-${idx}`}
                activeOpacity={0.95}
                onPress={() => setZoomVisible(true)}
                style={{ width: screenWidth, height: 300 }}
              >
                <Image
                  source={{ uri: imgUrl }}
                  style={styles.heroImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Vertical Left Angle Thumbnails Overlay */}
          {galleryImages.length > 0 && (
            <View style={styles.leftThumbColumn}>
              {galleryImages.slice(0, 4).map((imgUrl, idx) => (
                <TouchableOpacity
                  key={`${imgUrl}-left-thumb-${idx}`}
                  onPress={() => handleSelectImage(idx)}
                  activeOpacity={0.75}
                  style={[
                    styles.leftThumbBox,
                    { backgroundColor: tokens.card, borderColor: tokens.border },
                    idx === safeImageIdx && { borderColor: tokens.primary },
                  ]}
                >
                  <Image
                    source={{ uri: imgUrl }}
                    style={styles.leftThumbImg}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Subtle Zoom Trigger Pill */}
          <TouchableOpacity
            style={[
              styles.zoomPillBtn,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
            onPress={() => setZoomVisible(true)}
            activeOpacity={0.75}
          >
            <Ionicons name="expand-outline" size={14} color={tokens.primary} />
            <Text style={[styles.zoomPillText, { color: tokens.primary }]}>Zoom</Text>
          </TouchableOpacity>
        </View>

        {/* Details Container */}
        <View
          style={[
            styles.detailsBody,
            { backgroundColor: tokens.card, borderColor: tokens.border },
          ]}
        >
          {/* Category Tag + Role Tag */}
          <View style={styles.tagRow}>
            <View style={[styles.categoryTag, { backgroundColor: tokens.infoBg }]}>
              <Text style={[styles.categoryTagText, { color: tokens.primary }]}>
                {product.category}
              </Text>
            </View>
            {isApprovedDealer && (
              <View style={[styles.wholesaleTag, { backgroundColor: tokens.infoBg }]}>
                <Text style={[styles.wholesaleTagText, { color: tokens.infoText }]}>
                  WHOLESALE B2B
                </Text>
              </View>
            )}
          </View>

          {/* Product Title */}
          <Text style={[styles.productTitle, { color: tokens.text }]}>{product.name}</Text>

          {/* Single-Line Compact Metrics Row */}
          <View style={styles.metricsRow}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={[styles.metricsText, { color: tokens.subtext }]}>
              <Text style={[styles.metricsBold, { color: tokens.text }]}>
                {displayedRating ?? 'New'}
              </Text>{' '}
              Ratings
              {'  •  '}
              <Text style={[styles.metricsBold, { color: tokens.text }]}>
                {reviewCountDisplay}
              </Text>{' '}
              {reviewCountDisplay === 1 ? 'Review' : 'Reviews'}
              {'  •  '}
              <Text
                style={{
                  color: isOutOfStock ? tokens.dangerText : tokens.primary,
                  fontWeight: '700',
                }}
              >
                {isOutOfStock ? 'Out of Stock' : `${availableStock} In Stock`}
              </Text>
            </Text>
          </View>

          {/* Segmented Content Tabs: About Item | Reviews */}
          <View
            style={[
              styles.tabsBar,
              { backgroundColor: tokens.card, borderColor: tokens.border },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeContentTab === 'about' && {
                  backgroundColor: isDark ? tokens.cardSubtle : tokens.infoBg,
                  borderWidth: 1,
                  borderColor: tokens.primary,
                },
              ]}
              onPress={() => setActiveContentTab('about')}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: tokens.subtext },
                  activeContentTab === 'about' && {
                    color: tokens.primary,
                    fontWeight: '700',
                  },
                ]}
              >
                About Item
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeContentTab === 'reviews' && {
                  backgroundColor: isDark ? tokens.cardSubtle : tokens.infoBg,
                  borderWidth: 1,
                  borderColor: tokens.primary,
                },
              ]}
              onPress={() => setActiveContentTab('reviews')}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: tokens.subtext },
                  activeContentTab === 'reviews' && {
                    color: tokens.primary,
                    fontWeight: '700',
                  },
                ]}
              >
                Reviews ({reviews.length})
              </Text>
            </TouchableOpacity>
          </View>

          {activeContentTab === 'about' ? (
            <View style={styles.tabContent}>
              {/* 2-Column Key-Value Specifications Grid */}
              <Text style={[styles.sectionHeading, { color: tokens.text }]}>
                Specifications &amp; Details
              </Text>
              <View
                style={[
                  styles.specsGrid,
                  { backgroundColor: tokens.bg, borderColor: tokens.border },
                ]}
              >
                {specRows.map((row, idx) => (
                  <View
                    key={`${row.key}-${idx}`}
                    style={[
                      styles.specGridCell,
                      { borderBottomColor: tokens.border },
                      idx % 2 === 0 && [
                        styles.specGridCellLeft,
                        { borderRightColor: tokens.border },
                      ],
                    ]}
                  >
                    <Text
                      style={[styles.specKeyLabel, { color: tokens.textMuted }]}
                      numberOfLines={1}
                    >
                      {row.key}
                    </Text>
                    <Text style={[styles.specValText, { color: tokens.text }]} numberOfLines={2}>
                      {row.val}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Product Description */}
              <Text style={[styles.sectionHeading, { color: tokens.text }]}>
                Product Overview
              </Text>
              <Text style={[styles.descriptionText, { color: tokens.subtext }]}>
                {product.description}
              </Text>

              {/* Quality Assurance Strip */}
              <View
                style={[
                  styles.qualityStrip,
                  { backgroundColor: tokens.infoBg, borderColor: tokens.infoBorder },
                ]}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={tokens.primary} />
                <Text style={[styles.qualityStripText, { color: tokens.infoText }]}>
                  100% Genuine Certified Food-Grade Components • Tested for TDS &amp; Pressure Durability
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.tabContent}>
              <View style={styles.reviewsSummaryHeader}>
                <Text style={[styles.sectionHeading, { color: tokens.text }]}>
                  Verified Buyer Reviews
                </Text>
                <View style={[styles.reviewsRatingPill, { backgroundColor: tokens.warningBg }]}>
                  <Ionicons name="star" size={13} color="#F59E0B" />
                  <Text style={[styles.reviewsRatingPillText, { color: tokens.warningText }]}>
                    {reviews.length > 0 && displayedRating
                      ? `${displayedRating} (${reviews.length})`
                      : 'No ratings yet'}
                  </Text>
                </View>
              </View>

              {reviewsLoading ? (
                <View style={styles.reviewsLoaderWrap}>
                  <ActivityIndicator size="small" color={tokens.primary} />
                </View>
              ) : reviews.length === 0 ? (
                <View
                  style={[
                    styles.emptyReviewsBox,
                    { backgroundColor: tokens.bg, borderColor: tokens.border },
                  ]}
                >
                  <Text style={[styles.emptyReviewsText, { color: tokens.textMuted }]}>
                    No customer reviews yet.
                  </Text>
                </View>
              ) : (
                <View style={styles.reviewsList}>
                  {(showAllReviews ? reviews : reviews.slice(0, 2)).map((rev, index) => (
                    <View
                      key={rev.id || `${rev.userId}-${index}`}
                      style={[
                        styles.reviewCard,
                        { backgroundColor: tokens.bg, borderColor: tokens.border },
                      ]}
                    >
                      <View style={styles.reviewCardTop}>
                        <View style={styles.reviewerInfo}>
                          <Text
                            style={[styles.reviewerName, { color: tokens.text }]}
                            numberOfLines={1}
                          >
                            {rev.userName || 'Verified Buyer'}
                          </Text>
                          {rev.verifiedPurchase !== false && (
                            <View
                              style={[styles.verifiedBadge, { backgroundColor: tokens.infoBg }]}
                            >
                              <Text
                                style={[styles.verifiedBadgeText, { color: tokens.infoText }]}
                              >
                                ✓ Verified
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.reviewDateText, { color: tokens.textMuted }]}>
                          {formatReviewDate(rev.createdAt)}
                        </Text>
                      </View>

                      <View style={styles.reviewStarsRow}>
                        {[1, 2, 3, 4, 5].map((starIdx) => (
                          <Text
                            key={starIdx}
                            style={[
                              styles.reviewStarChar,
                              starIdx <= rev.rating
                                ? styles.starActive
                                : { color: tokens.border },
                            ]}
                          >
                            ★
                          </Text>
                        ))}
                      </View>

                      <Text style={[styles.reviewCommentText, { color: tokens.subtext }]}>
                        {rev.comment}
                      </Text>
                    </View>
                  ))}

                  {reviews.length > 2 && (
                    <TouchableOpacity
                      style={[
                        styles.moreReviewsButton,
                        { backgroundColor: tokens.infoBg, borderColor: tokens.infoBorder },
                      ]}
                      onPress={() => setShowAllReviews((prev) => !prev)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.moreReviewsButtonText, { color: tokens.primary }]}>
                        {showAllReviews
                          ? 'Show Fewer Reviews'
                          : `More Reviews (${reviews.length - 2} more)`}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          )}
        </View>

        {/* You May Also Like Horizontal Carousel */}
        {activeContentTab === 'about' && similarProducts.length > 0 && (
          <View style={[styles.similarSection, { backgroundColor: tokens.bg }]}>
            <View style={styles.similarHeader}>
              <Text style={[styles.similarTitle, { color: tokens.text }]}>
                You May Also Like
              </Text>
              <Text style={[styles.similarSubtitle, { color: tokens.subtext }]}>
                Swipe to explore
              </Text>
            </View>

            <FlatList
              data={similarProducts}
              keyExtractor={similarKeyExtractor}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.similarListContent}
              ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
              initialNumToRender={8}
              maxToRenderPerBatch={8}
              windowSize={5}
              removeClippedSubviews={true}
              renderItem={renderSimilarItem}
            />
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Dual-Action Bar */}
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
        <View style={styles.bottomPriceCol}>
          <Text style={[styles.bottomPriceLabel, { color: tokens.textMuted }]}>
            Total Price
          </Text>
          <Text style={[styles.bottomPriceValue, { color: tokens.text }]}>
            {formatINR(activePrice)}
          </Text>
          {isApprovedDealer && product.retailPrice > product.wholesalePrice && (
            <Text style={[styles.bottomRetailStrike, { color: tokens.textMuted }]}>
              {formatINR(product.retailPrice)}
            </Text>
          )}
        </View>

        <View style={styles.dualBtnGroup}>
          <TouchableOpacity
            style={[
              styles.addCartBtn,
              { backgroundColor: tokens.infoBg, borderColor: tokens.primary },
              (isOutOfStock || atStockLimit) && {
                borderColor: tokens.border,
                backgroundColor: tokens.cardSubtle,
              },
            ]}
            onPress={handleAddToCart}
            disabled={isOutOfStock || atStockLimit}
            activeOpacity={0.75}
          >
            <Ionicons
              name="cart-outline"
              size={17}
              color={isOutOfStock || atStockLimit ? tokens.textMuted : tokens.primary}
            />
            <Text
              style={[
                styles.addCartBtnText,
                { color: tokens.primary },
                (isOutOfStock || atStockLimit) && { color: tokens.textMuted },
              ]}
              numberOfLines={1}
            >
              {isOutOfStock ? 'Unavailable' : atStockLimit ? 'Max Added' : 'Add to Cart'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.buyNowBtn,
              { backgroundColor: tokens.primaryBtn },
              isOutOfStock && { backgroundColor: tokens.cardSubtle },
            ]}
            onPress={handleBuyNow}
            disabled={isOutOfStock}
            activeOpacity={0.75}
          >
            <Text style={styles.buyNowBtnText} numberOfLines={1}>
              {isOutOfStock ? 'Out of Stock' : 'Buy Now'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <FullscreenZoomModal
        visible={zoomVisible}
        images={galleryImages}
        currentIndex={safeImageIdx}
        title={product.name}
        category={product.category}
        onChangeIndex={handleZoomIndexChange}
        onClose={() => setZoomVisible(false)}
      />
    </View>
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
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  navRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
  },
  navCartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: colors.primary,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  navCartBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },

  scrollContent: {
    paddingBottom: 110,
    backgroundColor: colors.background,
  },
  imageStage: {
    width: '100%',
    height: 300,
    backgroundColor: '#F8FAFC',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  leftThumbColumn: {
    position: 'absolute',
    left: 12,
    top: 14,
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    padding: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  leftThumbBox: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  leftThumbBoxActive: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  leftThumbImg: {
    width: '100%',
    height: '100%',
  },
  zoomPillBtn: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  zoomPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },

  detailsBody: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -12,
    padding: 20,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  categoryTag: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.4,
  },
  wholesaleTag: {
    backgroundColor: '#BAE6FD',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  wholesaleTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primaryHover,
  },
  productTitle: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    lineHeight: 27,
    marginBottom: 8,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  metricsText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  metricsBold: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  inStockText: {
    fontWeight: '700',
    color: colors.primary,
  },
  outStockText: {
    fontWeight: '700',
    color: '#B91C1C',
  },

  // Segmented Tabs
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9,
  },
  tabBtnActive: {
    backgroundColor: colors.surface,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: DISPLAY_FONT,
    color: colors.textSecondary,
  },
  tabBtnTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  tabContent: {
    paddingTop: 2,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    marginBottom: 10,
  },

  // 2-Column Specs Grid
  specsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    overflow: 'hidden',
    marginBottom: 18,
  },
  specGridCell: {
    width: '50%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  specGridCellLeft: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  specKeyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  specValText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  descriptionText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 21,
    marginBottom: 16,
  },
  qualityStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    padding: 12,
  },
  qualityStripText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: colors.primaryHover,
    lineHeight: 16,
  },

  // Reviews Tab
  reviewsSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  reviewsRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  reviewsRatingPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  reviewsLoaderWrap: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyReviewsBox: {
    paddingVertical: 18,
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyReviewsText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  reviewsList: {
    gap: 10,
  },
  reviewCard: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
  },
  reviewCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },
  reviewerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  verifiedBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  verifiedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  reviewDateText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  reviewStarsRow: {
    flexDirection: 'row',
    marginBottom: 6,
    gap: 2,
  },
  reviewStarChar: {
    fontSize: 13,
  },
  starActive: {
    color: '#F59E0B',
  },
  starInactive: {
    color: '#CBD5E1',
  },
  reviewCommentText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  moreReviewsButton: {
    marginTop: 4,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreReviewsButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },

  // Similar Products Carousel
  similarSection: {
    paddingTop: 20,
    paddingBottom: 12,
    backgroundColor: colors.background,
  },
  similarHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  similarTitle: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
  },
  similarSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  similarListContent: {
    paddingHorizontal: 16,
  },
  similarCard: {
    width: 142,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  similarImage: {
    width: '100%',
    height: 102,
    backgroundColor: '#F1F5F9',
  },
  similarBody: {
    padding: 9,
  },
  similarCategory: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  similarName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 16,
    minHeight: 32,
    marginBottom: 6,
  },
  similarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  similarPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  similarRating: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },

  // Sticky Bottom Dual-Action Bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  bottomPriceCol: {
    minWidth: 88,
  },
  bottomPriceLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
  bottomPriceValue: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
  },
  bottomRetailStrike: {
    fontSize: 11,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  dualBtnGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addCartBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  addCartBtnText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.primary,
  },
  dualBtnDisabledOutline: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  dualBtnTextDisabled: {
    color: colors.textMuted,
  },
  buyNowBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  buyNowBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  buyNowBtnText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: '#FFFFFF',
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

  // Fullscreen Zoom Modal
  zoomModalContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  zoomHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  zoomTitleWrap: {
    flex: 1,
    marginRight: 12,
  },
  zoomCategoryChip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  zoomCategoryText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  zoomHeaderTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  zoomCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomCloseIcon: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  zoomStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.background,
  },
  zoomImageWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalArrowButton: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 4,
    zIndex: 20,
  },
  modalArrowLeft: {
    left: 12,
  },
  modalArrowRight: {
    right: 12,
  },
  modalArrowText: {
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '700',
    color: colors.primary,
  },
  zoomFooterBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  zoomFooterTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  zoomCounterPill: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  zoomCounterText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  zoomTogglePill: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  zoomTogglePillActive: {
    backgroundColor: colors.primary,
  },
  zoomToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  zoomToggleTextActive: {
    color: '#FFFFFF',
  },
  zoomFooterHint: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
});

export default ProductDetailScreen;
