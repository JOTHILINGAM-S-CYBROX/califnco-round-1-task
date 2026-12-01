/**
 * ProductCard Component - Dual Role Pricing (Retail vs Wholesale) & Image Zoom Trigger
 * Strict light theme (pure white card, slate-50 background, sky-blue / emerald accents)
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { colors } from '../theme/colors';
import { Product } from '../types';
import { useAuth } from '../context/AuthContext';
import { ImageZoomModal } from './ImageZoomModal';

interface ProductCardProps {
  product: Product;
  onPress?: () => void;
  onAddToCart?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
  onAddToCart,
}) => {
  const { user } = useAuth();
  const [zoomVisible, setZoomVisible] = useState(false);

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;

  // Format currency
  const formatINR = (val: number) => {
    return '₹' + val.toLocaleString('en-IN');
  };

  const discountPercent = Math.round(
    ((product.retailPrice - product.wholesalePrice) / product.retailPrice) * 100
  );
  const availableStock = Math.max(0, Number(product.stock ?? 0));
  const isOutOfStock = availableStock <= 0;

  return (
    <>
      <TouchableOpacity
        style={styles.card}
        onPress={onPress}
        activeOpacity={0.85}
      >
        {/* Thumbnail Image Container with Zoom Trigger */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: product.imageUrl }}
            style={styles.image}
            resizeMode="cover"
          />

          {/* Category Chip */}
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{product.category}</Text>
          </View>

          {/* Tap-to-Zoom Button Overlay */}
          <TouchableOpacity
            style={styles.zoomButton}
            onPress={() => setZoomVisible(true)}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.zoomButtonText}>🔍 Zoom</Text>
          </TouchableOpacity>
        </View>

        {/* Content Section */}
        <View style={styles.content}>
          {/* Rating & Stock */}
          <View style={styles.metaRow}>
            <View style={styles.ratingBadge}>
              <Text style={styles.starIcon}>★</Text>
              <Text style={styles.ratingText}>{product.rating || '4.8'}</Text>
            </View>
            <Text style={[styles.stockText, isOutOfStock && styles.outOfStockText]}>
              {isOutOfStock ? 'Out of Stock' : `In Stock (${availableStock})`}
            </Text>
          </View>

          {/* Product Title */}
          <Text style={styles.title} numberOfLines={2}>
            {product.name}
          </Text>

          {/* Description Snippet */}
          <Text style={styles.description} numberOfLines={2}>
            {product.description}
          </Text>

          {/* Price & Role Badge Section */}
          <View style={styles.priceContainer}>
            {isApprovedDealer ? (
              // Wholesale Dealer View
              <View>
                <View style={styles.wholesaleBadgeRow}>
                  <View style={styles.dealerChip}>
                    <Text style={styles.dealerChipText}>WHOLESALE B2B</Text>
                  </View>
                  <Text style={styles.savingsTag}>Save {discountPercent}%</Text>
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.wholesalePriceText}>
                    {formatINR(product.wholesalePrice)}
                  </Text>
                  <Text style={styles.strikethroughPrice}>
                    {formatINR(product.retailPrice)}
                  </Text>
                </View>

                <View style={styles.bulkMinRow}>
                  <Text style={styles.bulkMinText}>
                    Min Bulk Qty: <Text style={styles.bulkMinBold}>{product.minBulkQty} units</Text>
                  </Text>
                </View>
              </View>
            ) : (
              // Retail Customer View
              <View>
                <Text style={styles.retailLabel}>Retail Price</Text>
                <Text style={styles.retailPriceText}>
                  {formatINR(product.retailPrice)}
                </Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <TouchableOpacity
            style={[
              styles.addButton,
              isOutOfStock
                ? styles.disabledButton
                : isApprovedDealer
                ? styles.dealerButton
                : styles.customerButton,
            ]}
            onPress={() => onAddToCart && onAddToCart(product)}
            disabled={isOutOfStock}
            activeOpacity={0.8}
          >
            <Text style={styles.addButtonText}>
              {isOutOfStock
                ? 'Out of Stock'
                : isApprovedDealer
                ? 'Add to Bulk Cart'
                : 'Add to Cart'}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      {/* Lightbox Modal */}
      <ImageZoomModal
        visible={zoomVisible}
        imageUrl={product.imageUrl}
        title={product.name}
        category={product.category}
        onClose={() => setZoomVisible(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, // pure white #FFFFFF
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border, // slate-200 #E2E8F0
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    height: 190,
    backgroundColor: '#F1F5F9', // slate-100
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  categoryBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  zoomButton: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  zoomButtonText: {
    color: colors.primary, // sky-600 #0284C7
    fontSize: 11,
    fontWeight: '700',
  },
  content: {
    padding: 16,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  starIcon: {
    color: '#D97706',
    fontSize: 11,
    marginRight: 3,
  },
  ratingText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '700',
  },
  stockText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  outOfStockText: {
    color: '#B91C1C',
    fontWeight: '700',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary, // slate-900
    lineHeight: 22,
    marginBottom: 6,
  },
  description: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  priceContainer: {
    backgroundColor: '#F8FAFC', // slate-50
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    marginBottom: 14,
  },
  retailLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
    marginBottom: 2,
  },
  retailPriceText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary, // sky-600 #0284C7
  },
  wholesaleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  dealerChip: {
    backgroundColor: '#D1FAE5', // emerald-100
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dealerChipText: {
    color: colors.secondaryDark, // emerald-600
    fontSize: 9,
    fontWeight: '800',
  },
  savingsTag: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '700',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  wholesalePriceText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.secondaryDark, // emerald-600 #059669
  },
  strikethroughPrice: {
    fontSize: 13,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  bulkMinRow: {
    marginTop: 4,
  },
  bulkMinText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  bulkMinBold: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  addButton: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerButton: {
    backgroundColor: colors.primary, // sky-blue #0284C7
  },
  dealerButton: {
    backgroundColor: colors.secondary, // emerald-500 #10B981
  },
  disabledButton: {
    backgroundColor: '#CBD5E1',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default ProductCard;
