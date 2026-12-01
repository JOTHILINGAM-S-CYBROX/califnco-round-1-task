/**
 * ProductDetailScreen - Detailed Water Purifier Specifications & Inspection
 * Lightbox modal trigger, specifications table, and role pricing calculator.
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { Product } from '../types';
import { getProductById } from '../services/catalogService';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useModal } from '../context/ModalContext';
import { ImageZoomModal } from '../components/ImageZoomModal';

interface ProductDetailScreenProps {
  route: any;
  navigation: any;
}

export const ProductDetailScreen: React.FC<ProductDetailScreenProps> = ({
  route,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { productId } = route.params;
  const { user } = useAuth();
  const { items, addToCart } = useCart();
  const { showCartAlert, showWarning } = useModal();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoomVisible, setZoomVisible] = useState(false);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      const data = await getProductById(productId);
      if (data) {
        setProduct(data);
        setSelectedImageIdx(0);
      }
      setLoading(false);
    };
    fetchProduct();
  }, [productId]);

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
  const activeImageUrl = galleryImages[selectedImageIdx] || product.imageUrl;

  const availableStock = Math.max(0, Number(product.stock ?? 0));
  const isOutOfStock = availableStock <= 0;
  const inCartQty = items.find((i) => i.product.id === product.id)?.quantity ?? 0;
  const atStockLimit = !isOutOfStock && inCartQty >= availableStock;

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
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

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Large Product Image with Lightbox Trigger */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: activeImageUrl }}
            style={styles.heroImage}
            resizeMode="cover"
          />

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
                key={`${imgUrl}-${idx}`}
                onPress={() => setSelectedImageIdx(idx)}
                activeOpacity={0.8}
                style={[
                  styles.thumbBox,
                  idx === selectedImageIdx && styles.thumbBoxActive,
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
                <Text style={styles.starText}>★ {product.rating || '4.8'}</Text>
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
                    📦 Minimum Bulk Order: <Text style={styles.boldText}>{product.minBulkQty} Units</Text>
                  </Text>
                  <Text style={styles.bulkSubtext}>
                    Wholesale pricing will automatically apply in cart once quantity meets the threshold.
                  </Text>
                </View>
              </View>
            ) : (
              <View>
                <Text style={styles.retailLabel}>Retail Price</Text>
                <Text style={styles.retailPriceText}>
                  {formatINR(product.retailPrice)}
                </Text>
                <Text style={styles.taxInclusiveText}>Inclusive of all taxes & free shipping</Text>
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
              100% Genuine Certified Food-Grade Components. Tested for rigorous TDS reduction & high-pressure durability.
            </Text>
          </View>
        </View>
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

      {/* Lightbox Modal */}
      <ImageZoomModal
        visible={zoomVisible}
        imageUrl={activeImageUrl}
        title={product.name}
        category={product.category}
        onClose={() => setZoomVisible(false)}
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
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scrollContent: {
    paddingBottom: 100,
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
  zoomButton: {
    position: 'absolute',
    bottom: 14,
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
    color: colors.primary, // sky-600 #0284C7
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
    color: colors.secondaryDark, // emerald-600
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
    backgroundColor: colors.primary, // sky-600 #0284C7
  },
  actionButtonDealer: {
    backgroundColor: colors.secondary, // emerald-500 #10B981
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
});

export default ProductDetailScreen;
