/**
 * CatalogScreen - 3-Stage E-Commerce Storefront Home + 2-Column Catalog Grid
 * Light-mode #F8FAFC / #FFFFFF aesthetic with #0284C7 sky-blue brand palette.
 * Sticky Search & Cart header, compact Hero/Role banner, icon category filter row,
 * Best-Selling Systems horizontal carousel, and 60fps 2-column FlatList product grid.
 */
import React, { useState, useEffect, useMemo, useCallback, useRef, memo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { Product, ProductCategory } from '../types';
import {
  getCachedProducts,
  getCachedProductsSync,
  subscribeToProducts,
} from '../services/catalogService';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useNetwork } from '../context/NetworkContext';
import { ToastBanner, ToastType } from '../components/ToastBanner';
import { HeroBannerCarousel } from '../components/HeroBannerCarousel';

interface CatalogScreenProps {
  navigation: any;
}

interface CategoryOption {
  key: 'All' | ProductCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const CATEGORIES: CategoryOption[] = [
  { key: 'All', label: 'All', icon: 'grid-outline' },
  { key: 'Purifiers', label: 'Purifiers', icon: 'water-outline' },
  { key: 'Dispensers', label: 'Dispensers', icon: 'snow-outline' },
  { key: 'Pumps', label: 'Pumps', icon: 'speedometer-outline' },
  { key: 'Filters', label: 'Filters', icon: 'funnel-outline' },
  { key: 'Spares', label: 'Spares', icon: 'construct-outline' },
];

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

const formatINR = (val: number) => '₹' + Number(val || 0).toLocaleString('en-IN');

interface GridCardProps {
  product: Product;
  cardWidth: number;
  isApprovedDealer: boolean;
  onPress: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

const CatalogGridCard = memo<GridCardProps>(
  ({ product, cardWidth, isApprovedDealer, onPress, onAddToCart }) => {
    const { tokens } = useTheme();
    const availableStock = Math.max(0, Number(product.stock ?? 0));
    const isOutOfStock = availableStock <= 0;
    const hasRating = typeof product.rating === 'number' && product.rating > 0;
    const reviewCount = Number(product.reviewCount ?? 0);
    const activePrice = isApprovedDealer ? product.wholesalePrice : product.retailPrice;

    return (
      <TouchableOpacity
        style={[
          styles.gridCard,
          { width: cardWidth, backgroundColor: tokens.card, borderColor: tokens.border },
        ]}
        onPress={() => onPress(product)}
        activeOpacity={0.75}
      >
        <View style={[styles.gridImageBox, { backgroundColor: tokens.cardSubtle }]}>
          <Image
            source={{ uri: product.imageUrl }}
            style={styles.gridImage}
            resizeMode="cover"
          />
          {isOutOfStock && (
            <View style={styles.outStockOverlay}>
              <Text style={styles.outStockOverlayText}>Out of Stock</Text>
            </View>
          )}
        </View>

        <View style={styles.gridBody}>
          <View style={styles.gridTagRow}>
            <Text
              style={[
                styles.gridCategoryLabel,
                { color: tokens.primary, backgroundColor: tokens.infoBg },
              ]}
              numberOfLines={1}
            >
              {product.category}
            </Text>
            {isApprovedDealer && (
              <Text
                style={[
                  styles.wholesaleMiniTag,
                  { color: tokens.successText, backgroundColor: tokens.successBg },
                ]}
              >
                B2B
              </Text>
            )}
          </View>

          <Text style={[styles.gridTitle, { color: tokens.text }]} numberOfLines={2}>
            {product.name}
          </Text>

          <View style={styles.gridRatingRow}>
            <Ionicons name="star" size={12} color="#F59E0B" />
            <Text style={[styles.gridRatingText, { color: tokens.subtext }]}>
              {hasRating ? Number(product.rating).toFixed(1) : 'New'}
              {reviewCount > 0 ? ` (${reviewCount})` : ''}
            </Text>
          </View>

          <View style={styles.gridFooterRow}>
            <View style={styles.gridPriceCol}>
              <Text style={[styles.gridPrice, { color: tokens.text }]}>
                {formatINR(activePrice)}
              </Text>
              {isApprovedDealer && product.retailPrice > product.wholesalePrice && (
                <Text style={[styles.gridStrikethrough, { color: tokens.textMuted }]}>
                  {formatINR(product.retailPrice)}
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.gridAddBtn,
                { backgroundColor: tokens.primaryBtn },
                isOutOfStock && [styles.gridAddBtnDisabled, { backgroundColor: tokens.cardSubtle }],
              ]}
              onPress={() => onAddToCart(product)}
              disabled={isOutOfStock}
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel={`Add ${product.name} to cart`}
            >
              <Ionicons
                name="cart-outline"
                size={15}
                color={isOutOfStock ? tokens.textMuted : '#FFFFFF'}
              />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  }
);

interface BestSellerCardProps {
  product: Product;
  isApprovedDealer: boolean;
  onPress: (product: Product) => void;
}

const BestSellerCard = memo<BestSellerCardProps>(
  ({ product, isApprovedDealer, onPress }) => {
    const { tokens } = useTheme();
    const hasRating = typeof product.rating === 'number' && product.rating > 0;
    const reviewCount = Number(product.reviewCount ?? 0);
    const activePrice = isApprovedDealer ? product.wholesalePrice : product.retailPrice;

    return (
      <TouchableOpacity
        style={[
          styles.featuredCard,
          { backgroundColor: tokens.card, borderColor: tokens.border },
        ]}
        onPress={() => onPress(product)}
        activeOpacity={0.75}
      >
        <Image
          source={{ uri: product.imageUrl }}
          style={[styles.featuredImage, { backgroundColor: tokens.cardSubtle }]}
          resizeMode="cover"
        />
        <View style={styles.featuredBody}>
          <Text
            style={[styles.featuredCategory, { color: tokens.primary }]}
            numberOfLines={1}
          >
            {product.category}
          </Text>
          <Text style={[styles.featuredTitle, { color: tokens.text }]} numberOfLines={2}>
            {product.name}
          </Text>
          <View style={styles.featuredMetaRow}>
            <Text style={[styles.featuredPrice, { color: tokens.primary }]}>
              {formatINR(activePrice)}
            </Text>
            <Text style={[styles.featuredRating, { color: tokens.subtext }]}>
              ★ {hasRating ? Number(product.rating).toFixed(1) : 'New'}
              {reviewCount > 0 ? ` (${reviewCount})` : ''}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }
);

export const CatalogScreen: React.FC<CatalogScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { user } = useAuth();
  const { addToCart, totalItems } = useCart();
  const { isDark, tokens } = useTheme();
  const { isOnline } = useNetwork();

  const initialSync = getCachedProductsSync();
  const [allProducts, setAllProducts] = useState<Product[]>(initialSync ?? []);
  const [loading, setLoading] = useState<boolean>(
    !initialSync || initialSync.length === 0
  );
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMoreFeatured, setShowMoreFeatured] = useState(false);

  const [toast, setToast] = useState<{
    visible: boolean;
    type: ToastType;
    title: string;
    message: string;
  }>({ visible: false, type: 'success', title: '', message: '' });

  const gridListRef = useRef<FlatList<Product> | null>(null);
  const isApprovedDealer = Boolean(user?.role === 'dealer' && user?.isApproved);

  const gridCardWidth = useMemo(() => {
    const horizontalPadding = 32; // 16 left + 16 right
    const columnGap = 12;
    return Math.floor((screenWidth - horizontalPadding - columnGap) / 2);
  }, [screenWidth]);

  const showToast = useCallback((type: ToastType, title: string, message: string) => {
    setToast({ visible: true, type, title, message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  useEffect(() => {
    let active = true;

    if (!getCachedProductsSync()) {
      getCachedProducts().then((cached) => {
        if (!active) return;
        if (cached.length > 0) {
          setAllProducts(cached);
          setLoading(false);
        } else if (!isOnline) {
          setLoading(false);
        }
      });
    } else if (!isOnline) {
      setLoading(false);
    }

    const unsubscribe = subscribeToProducts(
      (liveList) => {
        if (!active) return;
        setAllProducts(liveList);
        setLoading(false);
      },
      (err) => {
        console.warn('Live products listener note:', err.message);
        if (active) setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isOnline]);

  const bestSellingProducts = useMemo(() => {
    if (allProducts.length === 0) return [];
    const sorted = [...allProducts].sort((a, b) => {
      const aSys = a.category === 'Purifiers' || a.category === 'Dispensers' ? 1 : 0;
      const bSys = b.category === 'Purifiers' || b.category === 'Dispensers' ? 1 : 0;
      if (aSys !== bSys) return bSys - aSys;
      const ratingDiff = Number(b.rating ?? 0) - Number(a.rating ?? 0);
      if (ratingDiff !== 0) return ratingDiff;
      return Number(b.reviewCount ?? 0) - Number(a.reviewCount ?? 0);
    });
    return sorted.slice(0, showMoreFeatured ? 12 : 6);
  }, [allProducts, showMoreFeatured]);

  const filteredProducts = useMemo(() => {
    let list = allProducts;
    if (selectedCategory !== 'All') {
      list = list.filter((p) => p.category === selectedCategory);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q.length > 0) {
      list = list.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [allProducts, selectedCategory, searchQuery]);

  const handleOpenProduct = useCallback(
    (product: Product) => {
      navigation.navigate('ProductDetail', { productId: product.id });
    },
    [navigation]
  );

  const handleAddToCart = useCallback(
    (product: Product) => {
      const result = addToCart(product, 1);
      if (!result.ok) {
        if (result.reason === 'out_of_stock') {
          showToast('error', 'Out of Stock', `${product.name} is currently out of stock.`);
        } else {
          showToast(
            'error',
            'Stock Limit Reached',
            `Only ${result.availableStock} unit(s) available.`
          );
        }
        return;
      }

      showToast('success', 'Added to Cart', `${product.name} added to your bag.`);
    },
    [addToCart, showToast]
  );

  const handleExploreAll = useCallback(() => {
    setSelectedCategory('All');
    setSearchQuery('');
    gridListRef.current?.scrollToOffset({ offset: 260, animated: true });
  }, []);

  const handleSelectCategoryFromBanner = useCallback(
    (category: 'All' | ProductCategory) => {
      setSelectedCategory(category);
      setSearchQuery('');
      gridListRef.current?.scrollToOffset({ offset: 240, animated: true });
    },
    []
  );

  const handleOpenServiceFromBanner = useCallback(() => {
    navigation.navigate('Service');
  }, [navigation]);

  const gridKeyExtractor = useCallback((item: Product) => item.id, []);
  const featuredKeyExtractor = useCallback((item: Product) => `feat-${item.id}`, []);

  const renderGridItem = useCallback(
    ({ item }: { item: Product }) => (
      <CatalogGridCard
        product={item}
        cardWidth={gridCardWidth}
        isApprovedDealer={isApprovedDealer}
        onPress={handleOpenProduct}
        onAddToCart={handleAddToCart}
      />
    ),
    [gridCardWidth, isApprovedDealer, handleOpenProduct, handleAddToCart]
  );

  const renderFeaturedItem = useCallback(
    ({ item }: { item: Product }) => (
      <BestSellerCard
        product={item}
        isApprovedDealer={isApprovedDealer}
        onPress={handleOpenProduct}
      />
    ),
    [isApprovedDealer, handleOpenProduct]
  );

  const renderCategoryItem = useCallback(
    ({ item }: { item: CategoryOption }) => {
      const isActive = selectedCategory === item.key;
      return (
        <TouchableOpacity
          style={[
            styles.categoryChip,
            { backgroundColor: tokens.card, borderColor: tokens.border },
            isActive && { backgroundColor: tokens.infoBg, borderColor: tokens.primary },
          ]}
          onPress={() => setSelectedCategory(item.key)}
          activeOpacity={0.75}
        >
          <View
            style={[
              styles.categoryIconBox,
              { backgroundColor: tokens.infoBg },
              isActive && { backgroundColor: tokens.primaryBtn },
            ]}
          >
            <Ionicons
              name={item.icon}
              size={18}
              color={isActive ? '#FFFFFF' : tokens.primary}
            />
          </View>
          <Text
            style={[
              styles.categoryLabel,
              { color: tokens.subtext },
              isActive && [styles.categoryLabelActive, { color: tokens.primary }],
            ]}
            numberOfLines={1}
          >
            {item.label}
          </Text>
        </TouchableOpacity>
      );
    },
    [selectedCategory, tokens]
  );

  const showStorefrontSections =
    searchQuery.trim().length === 0 && selectedCategory === 'All';

  const listHeaderComponent = useMemo(
    () => (
      <View style={styles.headerSections}>
        {/* Auto-Scrolling Hero Banner Carousel */}
        <HeroBannerCarousel
          onSelectCategory={handleSelectCategoryFromBanner}
          onExploreOffers={handleExploreAll}
          onOpenService={handleOpenServiceFromBanner}
        />

        {/* Icon Category Quick-Filter Row */}
        <View style={styles.categoriesWrap}>
          <FlatList
            data={CATEGORIES}
            keyExtractor={(item) => item.key}
            renderItem={renderCategoryItem}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesContent}
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            windowSize={5}
            removeClippedSubviews={true}
          />
        </View>

        {/* Featured Section: Best-Selling Systems */}
        {showStorefrontSections && bestSellingProducts.length > 0 && (
          <View style={styles.featuredSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: tokens.text }]}>
                Best-Selling Systems
              </Text>
              <TouchableOpacity
                onPress={() => setShowMoreFeatured((prev) => !prev)}
                activeOpacity={0.75}
              >
                <Text style={[styles.seeMoreText, { color: tokens.primary }]}>
                  {showMoreFeatured ? 'Show less' : 'See more'}
                </Text>
              </TouchableOpacity>
            </View>

            <FlatList
              data={bestSellingProducts}
              keyExtractor={featuredKeyExtractor}
              renderItem={renderFeaturedItem}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.featuredListContent}
              ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
              initialNumToRender={8}
              maxToRenderPerBatch={8}
              windowSize={5}
              removeClippedSubviews={true}
            />
          </View>
        )}

        {/* Catalog Grid Section Header */}
        <View style={styles.gridHeaderRow}>
          <Text style={[styles.sectionTitle, { color: tokens.text }]}>
            {selectedCategory === 'All' ? 'All Products' : selectedCategory}
          </Text>
          <Text style={[styles.countMetaText, { color: tokens.subtext }]}>
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'item' : 'items'}
          </Text>
        </View>
      </View>
    ),
    [
      handleSelectCategoryFromBanner,
      handleExploreAll,
      handleOpenServiceFromBanner,
      renderCategoryItem,
      showStorefrontSections,
      bestSellingProducts,
      showMoreFeatured,
      featuredKeyExtractor,
      renderFeaturedItem,
      selectedCategory,
      filteredProducts.length,
      tokens,
    ]
  );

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

      {/* Sticky Top Search & Cart Header */}
      <View
        style={[
          styles.stickyHeader,
          { backgroundColor: tokens.card, borderBottomColor: tokens.border },
        ]}
      >
        <View
          style={[
            styles.searchBox,
            { backgroundColor: tokens.inputBg, borderColor: tokens.border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={tokens.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: tokens.text }]}
            placeholder="Search purifiers, RO filters, pumps..."
            placeholderTextColor={tokens.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={18} color={tokens.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.cartHeaderBtn,
            { backgroundColor: tokens.inputBg, borderColor: tokens.border },
          ]}
          onPress={() => navigation.navigate('Cart')}
          activeOpacity={0.75}
          accessibilityLabel="Open shopping cart"
        >
          <Ionicons name="bag-outline" size={22} color={tokens.text} />
          {totalItems > 0 && (
            <View
              style={[
                styles.cartBadge,
                { backgroundColor: tokens.primaryBtn, borderColor: tokens.card },
              ]}
            >
              <Text style={styles.cartBadgeText}>
                {totalItems > 99 ? '99+' : totalItems}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Main 2-Column Catalog Grid */}
      {loading && allProducts.length === 0 ? (
        <View style={[styles.centerContainer, { backgroundColor: tokens.bg }]}>
          <ActivityIndicator color={tokens.primary} size="large" />
          <Text style={[styles.loadingText, { color: tokens.subtext }]}>Loading Catalog...</Text>
        </View>
      ) : (
        <FlatList
          ref={gridListRef}
          data={filteredProducts}
          keyExtractor={gridKeyExtractor}
          renderItem={renderGridItem}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          ListHeaderComponent={listHeaderComponent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="cube-outline" size={42} color={tokens.textMuted} />
              <Text style={[styles.emptyTitle, { color: tokens.text }]}>
                {allProducts.length === 0
                  ? 'No products available yet'
                  : 'No matching products found'}
              </Text>
              <Text style={[styles.emptySubtitle, { color: tokens.textMuted }]}>
                {allProducts.length === 0
                  ? 'Products will appear here as soon as they are published.'
                  : 'Try adjusting your search query or category filter.'}
              </Text>
            </View>
          }
          contentContainerStyle={[styles.gridContent, { backgroundColor: tokens.bg }]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={true}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  stickyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchBox: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  cartHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  headerSections: {
    paddingTop: 14,
  },

  // Icon Category Row
  categoriesWrap: {
    marginBottom: 16,
  },
  categoriesContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  categoryChip: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minWidth: 74,
  },
  categoryChipActive: {
    backgroundColor: '#F0F9FF',
    borderColor: colors.primary,
  },
  categoryIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  categoryIconBoxActive: {
    backgroundColor: colors.primary,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: DISPLAY_FONT,
    color: colors.textSecondary,
  },
  categoryLabelActive: {
    color: colors.primary,
    fontWeight: '700',
  },

  // Best-Selling Systems Horizontal Row
  featuredSection: {
    marginBottom: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
  },
  seeMoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  featuredListContent: {
    paddingHorizontal: 16,
  },
  featuredCard: {
    width: 158,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  featuredImage: {
    width: '100%',
    height: 112,
    backgroundColor: '#F1F5F9',
  },
  featuredBody: {
    padding: 10,
  },
  featuredCategory: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  featuredTitle: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    lineHeight: 16,
    minHeight: 32,
    marginBottom: 6,
  },
  featuredMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featuredPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  featuredRating: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },

  // 2-Column Catalog Grid
  gridHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  countMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  gridContent: {
    backgroundColor: colors.background,
    paddingBottom: 24,
  },
  gridRow: {
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  gridCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  gridImageBox: {
    width: '100%',
    height: 132,
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  outStockOverlay: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  outStockOverlayText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  gridBody: {
    padding: 10,
  },
  gridTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  gridCategoryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  wholesaleMiniTag: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.primaryHover,
    backgroundColor: '#BAE6FD',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  gridTitle: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    lineHeight: 18,
    minHeight: 36,
    marginBottom: 5,
  },
  gridRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  gridRatingText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  gridFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  gridPriceCol: {
    flex: 1,
  },
  gridPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  gridStrikethrough: {
    fontSize: 11,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  gridAddBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridAddBtnDisabled: {
    backgroundColor: '#E2E8F0',
  },

  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 10,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

export default CatalogScreen;
