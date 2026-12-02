/**
 * CustomTabBar - Minimal expanding horizontal-pill bottom navigation bar.
 * Preserves Califnco primary blue accents (#0B74B8 / #1D4ED8), crisp vector icons,
 * active pill width transition with hidden inactive labels, and emerald Cart badge count.
 */
import React, { memo, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

type IconPair = {
  active: keyof typeof Ionicons.glyphMap;
  inactive: keyof typeof Ionicons.glyphMap;
  defaultLabel: string;
};

const TAB_CONFIG: Record<string, IconPair> = {
  CatalogTab: {
    active: 'storefront',
    inactive: 'storefront-outline',
    defaultLabel: 'Catalog',
  },
  Cart: {
    active: 'cart',
    inactive: 'cart-outline',
    defaultLabel: 'Cart',
  },
  Orders: {
    active: 'cube',
    inactive: 'cube-outline',
    defaultLabel: 'Orders',
  },
  Service: {
    active: 'construct',
    inactive: 'construct-outline',
    defaultLabel: 'Service Desk',
  },
  Profile: {
    active: 'person',
    inactive: 'person-outline',
    defaultLabel: 'Profile',
  },
};

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

interface TabPillButtonProps {
  routeName: string;
  label: string;
  badgeCount?: number | string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel?: string;
}

const TabPillButton = memo<TabPillButtonProps>(
  ({
    routeName,
    label,
    badgeCount,
    isFocused,
    onPress,
    onLongPress,
    accessibilityLabel,
  }) => {
    const { tokens } = useTheme();
    const anim = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

    useEffect(() => {
      Animated.timing(anim, {
        toValue: isFocused ? 1 : 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    }, [anim, isFocused]);

    const icons = TAB_CONFIG[routeName] || {
      active: 'ellipse',
      inactive: 'ellipse-outline',
      defaultLabel: label,
    };

    const pillPaddingH = anim.interpolate({
      inputRange: [0, 1],
      outputRange: [10, 14],
    });
    const labelMaxWidth = anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 108],
    });
    const labelMarginLeft = anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 6],
    });
    const pillBg = anim.interpolate({
      inputRange: [0, 1],
      outputRange: ['rgba(11, 116, 184, 0)', tokens.tabPillBg],
    });

    const numericBadge =
      typeof badgeCount === 'number'
        ? badgeCount
        : typeof badgeCount === 'string'
          ? Number(badgeCount)
          : 0;
    const showBadge =
      badgeCount !== undefined &&
      badgeCount !== null &&
      (Number.isNaN(numericBadge) || numericBadge > 0);

    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={accessibilityLabel || label}
        onPress={onPress}
        onLongPress={onLongPress}
        activeOpacity={0.8}
        style={styles.tabSlot}
      >
        <Animated.View
          style={[
            styles.pillContainer,
            {
              backgroundColor: pillBg,
              paddingHorizontal: pillPaddingH,
            },
          ]}
        >
          <View style={styles.iconWrap}>
            <Ionicons
              name={isFocused ? icons.active : icons.inactive}
              size={21}
              color={isFocused ? tokens.primary : tokens.textMuted}
            />
            {showBadge && (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: tokens.badgeGreen,
                    borderColor: tokens.tabBar,
                  },
                ]}
              >
                <Text style={styles.badgeText}>
                  {typeof badgeCount === 'number' && badgeCount > 99
                    ? '99+'
                    : String(badgeCount)}
                </Text>
              </View>
            )}
          </View>

          <Animated.View
            style={[
              styles.labelClip,
              {
                maxWidth: labelMaxWidth,
                marginLeft: labelMarginLeft,
                opacity: anim,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              ellipsizeMode="clip"
              style={[styles.pillLabel, { color: tokens.primary }]}
            >
              {label}
            </Text>
          </Animated.View>
        </Animated.View>
      </TouchableOpacity>
    );
  }
);

export const CustomTabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { tokens } = useTheme();
  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <View
      style={[
        styles.barContainer,
        {
          backgroundColor: tokens.tabBar,
          borderTopColor: tokens.tabBarBorder,
          paddingBottom: bottomPad,
        },
      ]}
    >
      <View style={styles.barInner}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const rawLabel = options.tabBarLabel ?? options.title ?? route.name;
          const label =
            typeof rawLabel === 'string'
              ? rawLabel
              : TAB_CONFIG[route.name]?.defaultLabel || route.name;

          const handlePress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const handleLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TabPillButton
              key={route.key}
              routeName={route.name}
              label={label}
              badgeCount={options.tabBarBadge}
              isFocused={isFocused}
              onPress={handlePress}
              onLongPress={handleLongPress}
              accessibilityLabel={options.tabBarAccessibilityLabel}
            />
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  barContainer: {
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },
  barInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
  },
  tabSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  pillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    borderRadius: 20,
  },
  iconWrap: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -9,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  labelClip: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  pillLabel: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
  },
});

export default CustomTabBar;
