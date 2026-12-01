/**
 * CatalogScreen - 55+ Item Water Purifier & Spares Catalog
 * Category tabs, search filtering, and dual-role pricing view.
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { Product, ProductCategory } from '../types';
import { ProductCard } from '../components/ProductCard';
import { getProducts, defaultProducts } from '../services/catalogService';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useModal } from '../context/ModalContext';

interface CatalogScreenProps {
  navigation: any;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Purifiers',
  'Dispensers',
  'Pumps',
  'Filters',
  'Spares',
];

export const CatalogScreen: React.FC<CatalogScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showCartAlert, showWarning } = useModal();
  // Initialize immediately with default 55 items so catalog is instant
  const [products, setProducts] = useState<Product[]>(defaultProducts);
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;

  const loadCatalog = async () => {
    try {
      const data = await getProducts(selectedCategory, searchQuery);
      setProducts(data);
    } catch (err) {
      console.warn('Error loading catalog:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();

    // Live real-time Firestore synchronization
    const unsubscribe = onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        if (!snapshot.empty) {
          const liveList: Product[] = [];
          snapshot.forEach((doc) => {
            liveList.push({ id: doc.id, ...doc.data() } as Product);
          });

          let filtered = liveList;
          if (selectedCategory !== 'All') {
            filtered = filtered.filter((p) => p.category === selectedCategory);
          }
          if (searchQuery.trim().length > 0) {
            const q = searchQuery.toLowerCase().trim();
            filtered = filtered.filter(
              (p) =>
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q)
            );
          }
          setProducts(filtered);
        }
      },
      (err) => {
        console.warn('Live products onSnapshot note:', err.message);
      }
    );

    return () => unsubscribe();
  }, [selectedCategory, searchQuery]);

  const handleAddToCart = (product: Product) => {
    const result = addToCart(product);
    if (!result.ok) {
      if (result.reason === 'out_of_stock') {
        showWarning('Out of Stock', `${product.name} is currently out of stock.`);
      } else {
        showWarning(
          'Stock Limit Reached',
          `Only ${result.availableStock} unit(s) of ${product.name} available in stock.`
        );
      }
      return;
    }

    showCartAlert(product.name, () => {
      navigation.navigate('Cart');
    });
  };

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar style="dark" />

      {/* Top App Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.headerBrand}>CALIFNCO</Text>
          <Text style={styles.headerUserGreeting}>
            {user ? `Hello, ${user.name}` : 'Water Purification Solutions'}
          </Text>
        </View>

        {/* Role Badge Indicator */}
        <View
          style={[
            styles.userRolePill,
            isApprovedDealer ? styles.dealerRolePill : styles.customerRolePill,
          ]}
        >
          <Text
            style={[
              styles.userRolePillText,
              isApprovedDealer ? styles.dealerRolePillText : styles.customerRolePillText,
            ]}
          >
            {isApprovedDealer ? '✓ WHOLESALE PRICING' : 'RETAIL PRICING'}
          </Text>
        </View>
      </View>

      {/* Search Input Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search purifiers, membranes, pumps, filters..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={styles.clearSearchIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Horizontal Category Tabs */}
      <View style={styles.categoryScrollWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryTabsContainer}
        >
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryTab,
                  isActive && styles.categoryTabActive,
                ]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.categoryTabText,
                    isActive && styles.categoryTabTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Product Count & Active Filter Meta */}
      <View style={styles.metaInfoRow}>
        <Text style={styles.productCountText}>
          Showing {products.length} Products
        </Text>
        {selectedCategory !== 'All' && (
          <Text style={styles.activeFilterTag}>Category: {selectedCategory}</Text>
        )}
      </View>

      {/* Product Grid / List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading 55+ Catalog...</Text>
        </View>
      ) : products.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={styles.emptyTitle}>No matching products found</Text>
          <Text style={styles.emptySubtitle}>Try adjusting your search query or category filter</Text>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              onPress={() => navigation.navigate('ProductDetail', { productId: item.id })}
              onAddToCart={handleAddToCart}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBrand: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary, // #0284C7
    letterSpacing: 1.5,
  },
  headerUserGreeting: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  userRolePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  customerRolePill: {
    backgroundColor: '#E0F2FE', // sky-100
  },
  dealerRolePill: {
    backgroundColor: '#D1FAE5', // emerald-100
  },
  userRolePillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  customerRolePillText: {
    color: colors.primary,
  },
  dealerRolePillText: {
    color: colors.secondaryDark,
  },
  searchSection: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: colors.surface,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  clearSearchIcon: {
    fontSize: 14,
    color: colors.textMuted,
    padding: 4,
  },
  categoryScrollWrapper: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 12,
  },
  categoryTabsContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F1F5F9', // slate-100
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryTabActive: {
    backgroundColor: colors.primary, // sky-600 #0284C7
    borderColor: colors.primary,
  },
  categoryTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  metaInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  productCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  activeFilterTag: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

export default CatalogScreen;
