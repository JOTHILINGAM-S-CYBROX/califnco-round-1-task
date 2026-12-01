/**
 * AddressPickerModal - OpenStreetMap Nominatim Geocoding Location Search
 * Strict light theme (slate-50 backdrop, pure white card, sky-blue accents)
 */
import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { DeliveryAddress } from '../types';
import { searchOsmAddress, getDefaultAddress } from '../services/osmService';

interface AddressPickerModalProps {
  visible: boolean;
  initialAddress?: DeliveryAddress;
  onSelectAddress: (address: DeliveryAddress) => void;
  onClose: () => void;
}

export const AddressPickerModal: React.FC<AddressPickerModalProps> = ({
  visible,
  initialAddress,
  onSelectAddress,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DeliveryAddress[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<DeliveryAddress>(
    initialAddress || getDefaultAddress()
  );

  useEffect(() => {
    if (initialAddress) {
      setSelected(initialAddress);
    }
  }, [initialAddress]);

  // Debounced search
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      const res = await searchOsmAddress(query);
      setResults(res);
      setLoading(false);
    }, 450);

    return () => clearTimeout(timer);
  }, [query]);

  const handleConfirm = () => {
    onSelectAddress(selected);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { paddingBottom: Math.max(insets.bottom, 12), paddingTop: Math.max(insets.top, 20) }]}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Select Delivery Location</Text>
              <Text style={styles.headerSubtitle}>
                Search area, landmark, street, or PIN code
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Search Box */}
          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>📍</Text>
            <TextInput
              style={styles.input}
              placeholder="Search area, landmark, street, city..."
              placeholderTextColor={colors.textMuted}
              value={query}
              onChangeText={setQuery}
              autoFocus
            />
            {loading && <ActivityIndicator size="small" color={colors.primary} />}
          </View>

          {/* Selected Address Highlight */}
          <View style={styles.selectedContainer}>
            <Text style={styles.selectedLabel}>SELECTED LOCATION:</Text>
            <Text style={styles.selectedText} numberOfLines={2}>
              {selected.text}
            </Text>
            <View style={styles.coordsBadge}>
              <Text style={styles.coordsText}>
                🌐 Lat: {selected.lat.toFixed(4)}, Lng: {selected.lng.toFixed(4)}
              </Text>
            </View>
          </View>

          {/* Results List */}
          <FlatList
            data={results}
            keyExtractor={(_, index) => index.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.resultItem,
                  selected.text === item.text && styles.resultItemActive,
                ]}
                onPress={() => setSelected(item)}
                activeOpacity={0.7}
              >
                <Text style={styles.pinIcon}>📌</Text>
                <View style={styles.itemTextContainer}>
                  <Text style={styles.resultText} numberOfLines={2}>
                    {item.text}
                  </Text>
                  <Text style={styles.resultCoords}>
                    {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              !loading && query.length >= 2 ? (
                <Text style={styles.emptyText}>No matching locations found.</Text>
              ) : undefined
            }
            contentContainerStyle={styles.listContent}
          />

          {/* Footer Action */}
          <TouchableOpacity
            style={styles.confirmButton}
            onPress={handleConfirm}
            activeOpacity={0.8}
          >
            <Text style={styles.confirmButtonText}>Confirm Delivery Address</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface, // pure white #FFFFFF
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 14,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  selectedContainer: {
    backgroundColor: '#F0F9FF', // sky-50
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: 12,
  },
  selectedLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  selectedText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 18,
  },
  coordsBadge: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  coordsText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  listContent: {
    paddingBottom: 10,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    borderRadius: 8,
  },
  resultItemActive: {
    backgroundColor: '#F8FAFC',
  },
  pinIcon: {
    fontSize: 14,
    marginRight: 10,
    marginTop: 2,
  },
  itemTextContainer: {
    flex: 1,
  },
  resultText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  resultCoords: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 3,
  },
  emptyText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginVertical: 14,
  },
  confirmButton: {
    backgroundColor: colors.primary, // sky-600 #0284C7
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default AddressPickerModal;
