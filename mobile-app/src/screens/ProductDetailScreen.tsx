/**
 * ProductDetailScreen - Detailed Water Purifier Specifications & Inspection
 * Swipeable image carousel, interactive fullscreen zoom modal, technical specs,
 * verified-buyer reviews, and horizontal similar products row.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  TextInput,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { colors } from '../theme/colors';
import { Product, ProductReview } from '../types';
import { getProductById, getProducts } from '../services/catalogService';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useModal } from '../context/ModalContext';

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

  // Reset zoom whenever modal opens or user navigates to another image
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
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <StatusBar style="dark" />

        {/* Clean Light Header */}
        <View style={styles.zoomHeaderBar}>
          <View style={styles.zoomTitleWrap}>
            {!!category && (
              <View style={styles.zoomCategoryChip}>
                <Text style={styles.zoomCategoryText}>{category.toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.zoomHeaderTitle} numberOfLines={1}>
              {title}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.zoomCloseButton}
            onPress={onClose}
            activeOpacity={0.75}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.zoomCloseIcon}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Interactive Zoom Stage */}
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

          {/* Left / Right Navigation Arrows */}
          {images.length > 1 && (
            <>
              <TouchableOpacity
                style={[styles.modalArrowButton, styles.modalArrowLeft]}
                onPress={handlePrev}
                activeOpacity={0.8}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Previous product image"
              >
                <Text style={styles.modalArrowText}>‹</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalArrowButton, styles.modalArrowRight]}
                onPress={handleNext}
                activeOpacity={0.8}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Next product image"
              >
                <Text style={styles.modalArrowText}>›</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Footer Controls: Image Counter Pill + Zoom Toggle + Hint */}
        <View style={styles.zoomFooterBar}>
          <View style={styles.zoomFooterTopRow}>
            <View style={styles.zoomCounterPill}>
              <Text style={styles.zoomCounterText}>
                {images.length > 0 ? `${currentIndex + 1} / ${images.length}` : '1 / 1'}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.zoomTogglePill,
                isZoomed && styles.zoomTogglePillActive,
              ]}
              onPress={toggleDoubleTapZoom}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.zoomToggleText,
                  isZoomed && styles.zoomToggleTextActive,
                ]}
              >
                {isZoomed ? 'Reset 1x' : 'Zoom 2.5x'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.zoomFooterHint}>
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

export const ProductDetailScreen: React.FC<ProductDetailScreenProps> = ({
  route,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { productId } = route.params;
  const { user } = useAuth();
  const { items, addToCart } = useCart();
  const { showCartAlert, showWarning, showSuccess, showError } = useModal();

  const mainScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoomVisible, setZoomVisible] = useState(false);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);

  // Verified-buyer reviews state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [hasPurchased, setHasPurchased] = useState(false);
  const [checkingPurchase, setCheckingPurchase] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Similar products state
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;

  useEffect(() => {
    let isMounted = true;

    const loadProductAndRelated = async () => {
      setLoading(true);
      setSelectedImageIdx(0);
      setZoomVisible(false);
      mainScrollRef.current?.scrollTo({ y: 0, animated: false });
      carouselRef.current?.scrollTo({ x: 0, animated: false });

      const [data, allProducts] = await Promise.all([
        getProductById(productId),
        getProducts(),
      ]);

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
      setLoading(false);
    };

    loadProductAndRelated();

    return () => {
      isMounted = false;
    };
  }, [productId]);

  // Fetch reviews for this product
  useEffect(() => {
    let isMounted = true;

    const fetchReviews = async () => {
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
      } catch (err) {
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

  // Verify whether logged-in user has purchased this product (non-cancelled order)
  useEffect(() => {
    let isMounted = true;

    const checkUserPurchase = async () => {
      if (!user?.uid) {
        setHasPurchased(false);
        setCheckingPurchase(false);
        return;
      }

      setCheckingPurchase(true);
      try {
        const ordersQuery = query(
          collection(db, 'orders'),
          where('userId', '==', user.uid)
        );
        const ordersSnap = await getDocs(ordersQuery);
        if (!isMounted) return;

        let purchased = false;
        ordersSnap.forEach((orderDoc) => {
          const orderData = orderDoc.data();
          const status = String(orderData?.status || '').toLowerCase();
          if (status === 'cancelled') return;

          const orderItems = Array.isArray(orderData?.items) ? orderData.items : [];
          if (orderItems.some((item: any) => item?.productId === productId)) {
            purchased = true;
          }
        });

        setHasPurchased(purchased);
      } catch (err) {
        if (isMounted) setHasPurchased(false);
      } finally {
        if (isMounted) setCheckingPurchase(false);
      }
    };

    checkUserPurchase();

    return () => {
      isMounted = false;
    };
  }, [productId, user?.uid]);

  const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

  const handleAddToCart = () => {
    if (!product) return;
    const result = addToCart(product);
    if (!result.ok) {
      if (result.reason === 'out_of_stock') {
        showWarning('Out of Stock', 'This product is currently out of stock.');
      } else {
        showWarning(
          'Stock Limit Reached',
          `Only ${result.availableStock} unit(s) available in stock.`
        );
      }
      return;
    }

    showCartAlert(product.name, () => {
      navigation.navigate('Cart');
    });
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

  const handleSubmitReview = async () => {
    if (!product || !user?.uid || !hasPurchased) return;

    const trimmedComment = reviewComment.trim();
    if (!trimmedComment) {
      showWarning('Comment Required', 'Please write a brief review before submitting.');
      return;
    }

    setSubmittingReview(true);
    try {
      const nowIso = new Date().toISOString();
      const reviewPayload: Omit<ProductReview, 'id'> = {
        productId: product.id,
        userId: user.uid,
        userName: user.name?.trim() || 'Verified Buyer',
        rating: reviewRating,
        comment: trimmedComment,
        verifiedPurchase: true,
        createdAt: nowIso,
      };

      const createdRef = await addDoc(collection(db, 'reviews'), reviewPayload);
      const updatedReviews: ProductReview[] = [
        { id: createdRef.id, ...reviewPayload },
        ...reviews,
      ];
      setReviews(updatedReviews);

      const avgRating = Number(
        (
          updatedReviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) /
          updatedReviews.length
        ).toFixed(1)
      );

      setProduct((prev) => (prev ? { ...prev, rating: avgRating } : prev));

      try {
        await updateDoc(doc(db, 'products', product.id), { rating: avgRating });
      } catch (err) {
        // Ignore if product document is not yet persisted in catalog collection
      }

      setReviewComment('');
      setReviewRating(5);
      showSuccess('Review Submitted', 'Thank you for sharing your verified review.');
    } catch (err) {
      showError('Submission Failed', 'Unable to save your review right now. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleOpenSimilarProduct = (targetProductId: string) => {
    if (typeof navigation.push === 'function') {
      navigation.push('ProductDetail', { productId: targetProductId });
    } else {
      navigation.navigate('ProductDetail', { productId: targetProductId });
    }
  };

  if (loading || !product) {
    return (
      <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading Product Details...</Text>
        </View>
      </View>
    );
  }

  const discountPercent = Math.round(
    ((product.retailPrice - product.wholesalePrice) / product.retailPrice) * 100
  );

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
      : product.rating || '4.8';

  return (
    <KeyboardAvoidingView
      style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />

      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>
          {product.category}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        ref={mainScrollRef}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Swipeable Hero Image Carousel (No Left/Right Arrow Buttons) */}
        <View style={styles.imageContainer}>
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
                style={{ width: screenWidth, height: 280 }}
              >
                <Image
                  source={{ uri: imgUrl }}
                  style={styles.heroImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </ScrollView>

          {galleryImages.length > 1 && (
            <View style={styles.carouselCounterPill}>
              <Text style={styles.carouselCounterText}>
                {safeImageIdx + 1} / {galleryImages.length}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.zoomButton}
            onPress={() => setZoomVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.zoomButtonText}>🔍 Tap to Zoom & Inspect</Text>
          </TouchableOpacity>
        </View>

        {/* Multi-image Thumbnail Strip (when 2+ images exist) */}
        {galleryImages.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbStrip}
          >
            {galleryImages.map((imgUrl, idx) => (
              <TouchableOpacity
                key={`${imgUrl}-thumb-${idx}`}
                onPress={() => handleSelectImage(idx)}
                activeOpacity={0.8}
                style={[
                  styles.thumbBox,
                  idx === safeImageIdx && styles.thumbBoxActive,
                ]}
              >
                <Image
                  source={{ uri: imgUrl }}
                  style={styles.thumbImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Product Details Section */}
        <View style={styles.detailsCard}>
          {/* Category, Stock & Rating */}
          <View style={styles.badgeRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{product.category}</Text>
            </View>
            <View style={styles.badgeRightGroup}>
              <View
                style={[
                  styles.stockPill,
                  isOutOfStock
                    ? styles.stockPillOut
                    : availableStock <= 5
                      ? styles.stockPillLow
                      : styles.stockPillIn,
                ]}
              >
                <Text
                  style={[
                    styles.stockPillText,
                    isOutOfStock
                      ? styles.stockPillTextOut
                      : availableStock <= 5
                        ? styles.stockPillTextLow
                        : styles.stockPillTextIn,
                  ]}
                >
                  {isOutOfStock
                    ? 'Out of Stock'
                    : availableStock <= 5
                      ? `Only ${availableStock} left`
                      : `In Stock (${availableStock})`}
                </Text>
              </View>
              <View style={styles.ratingBadge}>
                <Text style={styles.starText}>★ {displayedRating}</Text>
              </View>
            </View>
          </View>

          {/* Product Name */}
          <Text style={styles.title}>{product.name}</Text>

          {/* Pricing Box */}
          <View style={styles.pricingBox}>
            {isApprovedDealer ? (
              <View>
                <View style={styles.wholesaleHeader}>
                  <Text style={styles.wholesaleTitle}>WHOLESALE B2B RATE</Text>
                  <Text style={styles.discountBadge}>Save {discountPercent}%</Text>
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.wholesalePriceText}>
                    {formatINR(product.wholesalePrice)}
                  </Text>
                  <Text style={styles.strikethroughText}>
                    {formatINR(product.retailPrice)}
                  </Text>
                </View>

                <View style={styles.bulkThresholdBox}>
                  <Text style={styles.bulkThresholdText}>
                    📦 Minimum Bulk Order:{' '}
                    <Text style={styles.boldText}>{product.minBulkQty} Units</Text>
                  </Text>
                  <Text style={styles.bulkSubtext}>
                    Wholesale pricing will automatically apply in cart once quantity meets
                    the threshold.
                  </Text>
                </View>
              </View>
            ) : (
              <View>
                <Text style={styles.retailLabel}>Retail Price</Text>
                <Text style={styles.retailPriceText}>
                  {formatINR(product.retailPrice)}
                </Text>
                <Text style={styles.taxInclusiveText}>
                  Inclusive of all taxes & free shipping
                </Text>
              </View>
            )}
          </View>

          {/* Description */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Product Overview</Text>
            <Text style={styles.descriptionText}>{product.description}</Text>
          </View>

          {/* Technical Specifications */}
          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Technical Specifications</Text>
              <View style={styles.specTable}>
                {Object.entries(product.specifications).map(([key, val], idx) => (
                  <View
                    key={key}
                    style={[
                      styles.specRow,
                      idx % 2 === 0 ? styles.specRowEven : styles.specRowOdd,
                    ]}
                  >
                    <Text style={styles.specKey}>{key}</Text>
                    <Text style={styles.specVal}>{val}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Warranty & Genuine Certification */}
          <View style={styles.warrantyBox}>
            <Text style={styles.warrantyTitle}>🛡️ Califnco Quality Assured</Text>
            <Text style={styles.warrantyText}>
              100% Genuine Certified Food-Grade Components. Tested for rigorous TDS
              reduction & high-pressure durability.
            </Text>
          </View>

          {/* Customer Reviews Section */}
          <View style={styles.reviewsSection}>
            <View style={styles.reviewsHeaderRow}>
              <Text style={styles.sectionTitle}>Customer Reviews</Text>
              <View style={styles.reviewsSummaryPill}>
                <Text style={styles.reviewsSummaryText}>
                  ★ {displayedRating} ({reviews.length}{' '}
                  {reviews.length === 1 ? 'review' : 'reviews'})
                </Text>
              </View>
            </View>

            {/* Verified-Buyer Review Form OR Subtle Notice */}
            {checkingPurchase ? (
              <View style={styles.reviewNoticeBox}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : hasPurchased ? (
              <View style={styles.writeReviewCard}>
                <Text style={styles.writeReviewTitle}>Write a Review</Text>

                {/* 1-5 Star Selector */}
                <View style={styles.starSelectorRow}>
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const active = starValue <= reviewRating;
                    return (
                      <TouchableOpacity
                        key={starValue}
                        onPress={() => setReviewRating(starValue)}
                        activeOpacity={0.75}
                        style={styles.starTapButton}
                      >
                        <Text
                          style={[
                            styles.starSelectorIcon,
                            active
                              ? styles.starSelectorActive
                              : styles.starSelectorInactive,
                          ]}
                        >
                          ★
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <Text style={styles.starSelectedLabel}>{reviewRating} / 5</Text>
                </View>

                <TextInput
                  style={styles.reviewInput}
                  placeholder="Share how this product performs for your water setup..."
                  placeholderTextColor={colors.textMuted}
                  value={reviewComment}
                  onChangeText={setReviewComment}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  maxLength={500}
                />

                <TouchableOpacity
                  style={[
                    styles.submitReviewButton,
                    submittingReview && styles.submitReviewButtonDisabled,
                  ]}
                  onPress={handleSubmitReview}
                  disabled={submittingReview}
                  activeOpacity={0.85}
                >
                  {submittingReview ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitReviewText}>Submit Review</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.reviewNoticeBox}>
                <Text style={styles.reviewNoticeText}>
                  Only verified buyers of this product can submit a review.
                </Text>
              </View>
            )}

            {/* Existing Reviews List */}
            {reviewsLoading ? (
              <View style={styles.reviewsLoaderWrap}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : reviews.length === 0 ? (
              <View style={styles.emptyReviewsBox}>
                <Text style={styles.emptyReviewsText}>
                  No customer reviews yet.
                </Text>
              </View>
            ) : (
              <View style={styles.reviewsList}>
                {reviews.map((rev, index) => (
                  <View
                    key={rev.id || `${rev.userId}-${index}`}
                    style={styles.reviewCard}
                  >
                    <View style={styles.reviewCardTop}>
                      <View style={styles.reviewerInfo}>
                        <Text style={styles.reviewerName} numberOfLines={1}>
                          {rev.userName || 'Verified Buyer'}
                        </Text>
                        {rev.verifiedPurchase !== false && (
                          <View style={styles.verifiedBadge}>
                            <Text style={styles.verifiedBadgeText}>
                              ✓ Verified Purchase
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.reviewDateText}>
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
                              ? styles.starSelectorActive
                              : styles.starSelectorInactive,
                          ]}
                        >
                          ★
                        </Text>
                      ))}
                    </View>

                    <Text style={styles.reviewCommentText}>{rev.comment}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* You May Also Like Horizontal Row (10+ products, >2 visible at once) */}
        {similarProducts.length > 0 && (
          <View style={styles.similarSection}>
            <View style={styles.similarHeader}>
              <Text style={styles.similarTitle}>You May Also Like</Text>
              <Text style={styles.similarSubtitle}>Swipe to explore</Text>
            </View>

            <FlatList
              data={similarProducts}
              keyExtractor={(item) => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.similarListContent}
              ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.similarCard}
                  onPress={() => handleOpenSimilarProduct(item.id)}
                  activeOpacity={0.85}
                >
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.similarImage}
                    resizeMode="cover"
                  />
                  <View style={styles.similarBody}>
                    <Text style={styles.similarCategory} numberOfLines={1}>
                      {item.category}
                    </Text>
                    <Text style={styles.similarName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <View style={styles.similarFooter}>
                      <Text
                        style={[
                          styles.similarPrice,
                          isApprovedDealer && styles.similarPriceDealer,
                        ]}
                      >
                        {formatINR(
                          isApprovedDealer ? item.wholesalePrice : item.retailPrice
                        )}
                      </Text>
                      <Text style={styles.similarRating}>★ {item.rating || 4.8}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </ScrollView>

      {/* Bottom Sticky Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={styles.bottomPriceCol}>
          <Text style={styles.bottomPriceLabel}>Total Price</Text>
          <Text style={styles.bottomPriceValue}>
            {formatINR(isApprovedDealer ? product.wholesalePrice : product.retailPrice)}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.actionButton,
            isOutOfStock || atStockLimit
              ? styles.actionButtonDisabled
              : isApprovedDealer
                ? styles.actionButtonDealer
                : styles.actionButtonCustomer,
          ]}
          onPress={handleAddToCart}
          disabled={isOutOfStock || atStockLimit}
          activeOpacity={0.85}
        >
          <Text style={styles.actionButtonText}>
            {isOutOfStock
              ? 'Out of Stock'
              : atStockLimit
                ? 'Max Stock in Cart'
                : isApprovedDealer
                  ? 'Add to Bulk Cart'
                  : 'Add to Cart'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Interactive Fullscreen Zoom Modal with Pinch, Double-Tap, Pan & Arrows */}
      <FullscreenZoomModal
        visible={zoomVisible}
        images={galleryImages}
        currentIndex={safeImageIdx}
        title={product.name}
        category={product.category}
        onChangeIndex={handleZoomIndexChange}
        onClose={() => setZoomVisible(false)}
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
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scrollContent: {
    paddingBottom: 112,
    backgroundColor: colors.background,
  },
  imageContainer: {
    width: '100%',
    height: 280,
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  carouselCounterPill: {
    position: 'absolute',
    bottom: 28,
    left: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  carouselCounterText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  zoomButton: {
    position: 'absolute',
    bottom: 28,
    right: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  zoomButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  thumbStrip: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 10,
    backgroundColor: '#F8FAFC',
  },
  thumbBox: {
    width: 60,
    height: 60,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  thumbBoxActive: {
    borderColor: colors.primary,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  detailsCard: {
    padding: 20,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  ratingBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  starText: {
    color: '#B45309',
    fontSize: 12,
    fontWeight: '700',
  },
  badgeRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stockPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stockPillIn: {
    backgroundColor: '#D1FAE5',
  },
  stockPillLow: {
    backgroundColor: '#FEF3C7',
  },
  stockPillOut: {
    backgroundColor: '#FEE2E2',
  },
  stockPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  stockPillTextIn: {
    color: '#059669',
  },
  stockPillTextLow: {
    color: '#B45309',
  },
  stockPillTextOut: {
    color: '#B91C1C',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 28,
    marginBottom: 16,
  },
  pricingBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  retailLabel: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
    marginBottom: 2,
  },
  retailPriceText: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
  },
  taxInclusiveText: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  wholesaleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  wholesaleTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.secondaryDark,
    letterSpacing: 0.5,
  },
  discountBadge: {
    backgroundColor: '#D1FAE5',
    color: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: '800',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginBottom: 8,
  },
  wholesalePriceText: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.secondaryDark,
  },
  strikethroughText: {
    fontSize: 15,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  bulkThresholdBox: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bulkThresholdText: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  boldText: {
    fontWeight: '700',
    color: colors.secondaryDark,
  },
  bulkSubtext: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  specTable: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  specRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  specRowEven: {
    backgroundColor: '#FFFFFF',
  },
  specRowOdd: {
    backgroundColor: '#F8FAFC',
  },
  specKey: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  specVal: {
    flex: 1.2,
    fontSize: 12,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  warrantyBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 14,
    marginTop: 6,
  },
  warrantyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
    marginBottom: 4,
  },
  warrantyText: {
    fontSize: 11,
    color: '#15803D',
    lineHeight: 16,
  },

  // Customer Reviews
  reviewsSection: {
    marginTop: 24,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  reviewsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  reviewsSummaryPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  reviewsSummaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  writeReviewCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 14,
  },
  writeReviewTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  starSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 4,
  },
  starTapButton: {
    paddingRight: 4,
    paddingVertical: 2,
  },
  starSelectorIcon: {
    fontSize: 24,
  },
  starSelectorActive: {
    color: '#F59E0B',
  },
  starSelectorInactive: {
    color: '#CBD5E1',
  },
  starSelectedLabel: {
    marginLeft: 8,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  reviewInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textPrimary,
    minHeight: 80,
    marginBottom: 10,
  },
  submitReviewButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitReviewButtonDisabled: {
    opacity: 0.7,
  },
  submitReviewText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  reviewNoticeBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  reviewNoticeText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  reviewsLoaderWrap: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyReviewsBox: {
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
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
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  verifiedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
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
  reviewCommentText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },

  // Similar Products Horizontal Carousel
  similarSection: {
    paddingTop: 22,
    paddingBottom: 12,
    backgroundColor: colors.background,
  },
  similarHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  similarTitle: {
    fontSize: 16,
    fontWeight: '800',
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
    width: 138,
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
  similarPriceDealer: {
    color: colors.secondaryDark,
  },
  similarRating: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B45309',
  },

  // Bottom Sticky Action Bar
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
  bottomPriceCol: {
    flex: 1,
  },
  bottomPriceLabel: {
    fontSize: 11,
    color: colors.textMuted,
  },
  bottomPriceValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  actionButton: {
    flex: 1.3,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonCustomer: {
    backgroundColor: colors.primary,
  },
  actionButtonDealer: {
    backgroundColor: colors.secondary,
  },
  actionButtonDisabled: {
    backgroundColor: '#CBD5E1',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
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

  // Fullscreen Zoom Modal (Clean Light Theme)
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
