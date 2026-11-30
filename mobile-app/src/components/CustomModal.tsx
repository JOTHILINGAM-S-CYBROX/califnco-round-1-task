/**
 * CustomModal - Reusable High-End Notification & Confirmation Modal
 * Replaces native Alert.alert with clean, modern SaaS design.
 * Strict clean light theme: pure white card, sky-blue / emerald accents, slate typography.
 */
import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TouchableWithoutFeedback,
  Dimensions,
} from 'react-native';
import { colors } from '../theme/colors';

export type ModalType = 'success' | 'info' | 'warning' | 'danger' | 'cart';

export interface CustomModalProps {
  visible: boolean;
  type?: ModalType;
  title: string;
  message: string;
  primaryText?: string;
  onPrimaryPress?: () => void;
  secondaryText?: string;
  onSecondaryPress?: () => void;
  onClose: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const CustomModal: React.FC<CustomModalProps> = ({
  visible,
  type = 'info',
  title,
  message,
  primaryText = 'OK',
  onPrimaryPress,
  secondaryText,
  onSecondaryPress,
  onClose,
}) => {
  const getBadgeStyle = () => {
    switch (type) {
      case 'success':
        return {
          bg: '#ECFDF5',
          border: '#A7F3D0',
          color: '#059669',
          icon: '✓',
        };
      case 'cart':
        return {
          bg: '#E0F2FE',
          border: '#BAE6FD',
          color: '#0284C7',
          icon: '🛍️',
        };
      case 'warning':
        return {
          bg: '#FEF3C7',
          border: '#FDE68A',
          color: '#D97706',
          icon: '⚠️',
        };
      case 'danger':
        return {
          bg: '#FEE2E2',
          border: '#FECACA',
          color: '#DC2626',
          icon: '✕',
        };
      case 'info':
      default:
        return {
          bg: '#E0F2FE',
          border: '#BAE6FD',
          color: '#0284C7',
          icon: 'ℹ️',
        };
    }
  };

  const badge = getBadgeStyle();

  const handlePrimary = () => {
    if (onPrimaryPress) {
      onPrimaryPress();
    } else {
      onClose();
    }
  };

  const handleSecondary = () => {
    if (onSecondaryPress) {
      onSecondaryPress();
    } else {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.card}>
              {/* Badge Icon */}
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: badge.bg, borderColor: badge.border },
                ]}
              >
                <Text style={[styles.iconText, { color: badge.color }]}>
                  {badge.icon}
                </Text>
              </View>

              {/* Title */}
              <Text style={styles.title}>{title}</Text>

              {/* Message */}
              <Text style={styles.message}>{message}</Text>

              {/* Action Buttons */}
              <View
                style={[
                  styles.buttonRow,
                  secondaryText ? styles.buttonRowSplit : styles.buttonRowSingle,
                ]}
              >
                {secondaryText && (
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={handleSecondary}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.secondaryButtonText}>{secondaryText}</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    type === 'danger' && styles.primaryButtonDanger,
                    type === 'success' && styles.primaryButtonSuccess,
                  ]}
                  onPress={handlePrimary}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryButtonText}>{primaryText}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)', // Clean translucent dark slate backdrop
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: Math.min(SCREEN_WIDTH - 48, 380),
    backgroundColor: colors.surface, // Pure white #FFFFFF
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 20,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconText: {
    fontSize: 26,
    fontWeight: '700',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary, // #0F172A
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary, // #475569
    textAlign: 'center',
    marginBottom: 22,
    paddingHorizontal: 8,
  },
  buttonRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  buttonRowSingle: {
    justifyContent: 'center',
  },
  buttonRowSplit: {
    justifyContent: 'space-between',
  },
  primaryButton: {
    flex: 1,
    backgroundColor: colors.primary, // sky-600 #0284C7
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryButtonSuccess: {
    backgroundColor: colors.secondary, // emerald-500 #10B981
    shadowColor: colors.secondary,
  },
  primaryButtonDanger: {
    backgroundColor: colors.danger, // rose-500 #EF4444
    shadowColor: colors.danger,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#F1F5F9', // slate-100
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  secondaryButtonText: {
    color: colors.textSecondary, // slate-600 #475569
    fontSize: 14,
    fontWeight: '600',
  },
});

export default CustomModal;
