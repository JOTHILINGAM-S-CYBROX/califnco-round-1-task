/**
 * OfflineBanner - Non-Intrusive Top Connectivity Status Banner
 * Renders Califnco's editorial slate (#263746) + gold (#C1A66B) + white banner
 * when the device is offline, and smoothly animates out once reconnected.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNetwork } from '../context/NetworkContext';

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

export const OfflineBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { isOffline } = useNetwork();
  const [rendered, setRendered] = useState(isOffline);
  const translateY = useRef(new Animated.Value(-32)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isOffline) {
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
          duration: 200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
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
          duration: 160,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      });
    }
  }, [isOffline, rendered, translateY, opacity]);

  if (!rendered) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, 8) + 4,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={styles.banner}>
        <View style={styles.iconWrap}>
          <Ionicons name="cloud-offline-outline" size={16} color="#C1A66B" />
        </View>
        <Text style={styles.text} numberOfLines={2}>
          You're offline — showing cached data. Live updates will resume when reconnected.
        </Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 998,
    elevation: 5,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#263746',
    borderWidth: 1,
    borderColor: '#374E61',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 5,
  },
  iconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(193, 166, 107, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  text: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: DISPLAY_FONT,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
});

export default OfflineBanner;
