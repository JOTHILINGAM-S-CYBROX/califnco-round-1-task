/**
 * ToastBanner - Floating Light-Mode Top Toast Notification
 * Anchored cleanly via absolute positioning + safe-area insets so it never shifts form layouts.
 * Exports controlled <ToastBanner /> plus <GlobalToastHost /> / showAppToast() for cross-screen toasts.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';

export type ToastType = 'error' | 'success' | 'info';

export interface ToastPayload {
  type?: ToastType;
  title: string;
  message: string;
  duration?: number;
}

export interface ToastBannerProps extends ToastPayload {
  visible: boolean;
  onDismiss: () => void;
}

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

const TOAST_VARIANTS: Record<
  ToastType,
  {
    borderColor: string;
    accentColor: string;
    badgeBg: string;
    iconName: keyof typeof Ionicons.glyphMap;
  }
> = {
  error: {
    borderColor: '#FECACA',
    accentColor: '#EF4444',
    badgeBg: '#FEF2F2',
    iconName: 'alert-circle',
  },
  success: {
    borderColor: '#BBF7D0',
    accentColor: '#10B981',
    badgeBg: '#ECFDF5',
    iconName: 'checkmark-circle',
  },
  info: {
    borderColor: '#BAE6FD',
    accentColor: '#0284C7',
    badgeBg: '#F0F9FF',
    iconName: 'information-circle',
  },
};

export const ToastBanner: React.FC<ToastBannerProps> = ({
  visible,
  type = 'info',
  title,
  message,
  duration = 3500,
  onDismiss,
}) => {
  const insets = useSafeAreaInsets();
  const { isDark, tokens } = useTheme();
  const [rendered, setRendered] = useState(visible);
  const translateY = useRef(new Animated.Value(-28)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearTimer();

    if (visible) {
      setRendered(true);
      translateY.setValue(-28);
      opacity.setValue(0);

      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();

      if (duration > 0) {
        timerRef.current = setTimeout(() => {
          onDismiss();
        }, duration);
      }
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -24,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 170,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      });
    }

    return clearTimer;
  }, [visible, title, message, type, duration, onDismiss, clearTimer, rendered, translateY, opacity]);

  if (!rendered) {
    return null;
  }

  const palette = TOAST_VARIANTS[type] || TOAST_VARIANTS.info;
  const themedBorder =
    type === 'error'
      ? tokens.dangerBorder
      : type === 'success'
        ? tokens.successBorder
        : tokens.infoBorder;
  const themedBadgeBg =
    type === 'error'
      ? tokens.dangerBg
      : type === 'success'
        ? tokens.successBg
        : tokens.infoBg;

  return (
    <Animated.View
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, 8) + 8,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onDismiss}
        style={[
          styles.card,
          {
            backgroundColor: tokens.card,
            borderColor: isDark ? themedBorder : palette.borderColor,
          },
        ]}
      >
        <View style={[styles.leftBar, { backgroundColor: palette.accentColor }]} />

        <View
          style={[
            styles.iconBadge,
            { backgroundColor: isDark ? themedBadgeBg : palette.badgeBg },
          ]}
        >
          <Ionicons name={palette.iconName} size={20} color={palette.accentColor} />
        </View>

        <View style={styles.textCol}>
          <Text style={[styles.title, { color: tokens.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.message, { color: tokens.subtext }]} numberOfLines={1}>
            {message}
          </Text>
        </View>

        <TouchableOpacity
          onPress={onDismiss}
          activeOpacity={0.75}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={[styles.closeBtn, { backgroundColor: tokens.cardSubtle }]}
          accessibilityLabel="Dismiss notification"
        >
          <Ionicons name="close" size={16} color={tokens.textMuted} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

// Lightweight event bridge for cross-screen toasts (e.g. Account Created during navigation)
type ToastListener = (payload: ToastPayload) => void;
const toastListeners = new Set<ToastListener>();

export function showAppToast(payload: ToastPayload): void {
  toastListeners.forEach((listener) => {
    try {
      listener(payload);
    } catch {
      // Ignore listener errors
    }
  });
}

export const GlobalToastHost: React.FC = () => {
  const [toast, setToast] = useState<(ToastPayload & { visible: boolean })>({
    visible: false,
    type: 'info',
    title: '',
    message: '',
  });

  useEffect(() => {
    const handler: ToastListener = (payload) => {
      setToast({
        visible: true,
        type: payload.type || 'info',
        title: payload.title,
        message: payload.message,
        duration: payload.duration,
      });
    };
    toastListeners.add(handler);
    return () => {
      toastListeners.delete(handler);
    };
  }, []);

  const handleDismiss = useCallback(() => {
    setToast((prev) => ({ ...prev, visible: false }));
  }, []);

  return (
    <ToastBanner
      visible={toast.visible}
      type={toast.type}
      title={toast.title}
      message={toast.message}
      duration={toast.duration}
      onDismiss={handleDismiss}
    />
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
    elevation: 6,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    paddingVertical: 11,
    paddingRight: 12,
    paddingLeft: 0,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  leftBar: {
    width: 4,
    alignSelf: 'stretch',
    marginRight: 12,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  textCol: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    marginBottom: 1,
  },
  message: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: DISPLAY_FONT,
    color: colors.textSecondary,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default ToastBanner;
