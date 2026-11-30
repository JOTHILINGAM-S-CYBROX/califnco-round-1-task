/**
 * ImageZoomModal - High-Performance Pinch-to-Zoom Lightbox Modal
 * Clean light mode styling with full gesture zoom support.
 */
import React from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

interface ImageZoomModalProps {
  visible: boolean;
  imageUrl: string;
  title: string;
  category?: string;
  onClose: () => void;
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export const ImageZoomModal: React.FC<ImageZoomModalProps> = ({
  visible,
  imageUrl,
  title,
  category,
  onClose,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.modalOverlay, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
        <StatusBar barStyle="light-content" backgroundColor="#0F172A" />

        {/* Top Header Bar */}
        <View style={styles.headerBar}>
          <View style={styles.titleContainer}>
            {category && (
              <View style={styles.categoryChip}>
                <Text style={styles.categoryText}>{category.toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.headerTitle} numberOfLines={1}>
              {title}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.closeIcon}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Zoomable Image Container */}
        <ScrollView
          style={styles.zoomContainer}
          contentContainerStyle={styles.zoomContent}
          maximumZoomScale={3.5}
          minimumZoomScale={1.0}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          bouncesZoom={true}
          centerContent={true}
        >
          <Image
            source={{ uri: imageUrl }}
            style={styles.zoomImage}
            resizeMode="contain"
          />
        </ScrollView>

        {/* Bottom Hint Footer */}
        <View style={styles.footerBar}>
          <Text style={styles.footerHint}>
            🔍 Pinch with two fingers to zoom in & inspect details
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.94)', // Deep slate translucent backdrop
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  titleContainer: {
    flex: 1,
    marginRight: 14,
  },
  categoryChip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary, // sky-600
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 4,
  },
  categoryText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeIcon: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  zoomContainer: {
    flex: 1,
  },
  zoomContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomImage: {
    width: screenWidth,
    height: screenHeight * 0.72,
  },
  footerBar: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
  },
  footerHint: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '500',
  },
});

export default ImageZoomModal;
