/**
 * CalifncoLoader - Branded Light-Theme Water-Ripple Loading Screen
 * Uses React Native Animated API (native driver) and @expo/vector-icons.
 */
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';

export interface CalifncoLoaderProps {
  message?: string;
}

export const CalifncoLoader: React.FC<CalifncoLoaderProps> = ({
  message = 'Preparing your catalog...',
}) => {
  const { isDark, tokens } = useTheme();
  // Concentric ripple rings
  const ripple1Scale = useRef(new Animated.Value(0.85)).current;
  const ripple1Opacity = useRef(new Animated.Value(0.45)).current;

  const ripple2Scale = useRef(new Animated.Value(0.85)).current;
  const ripple2Opacity = useRef(new Animated.Value(0.45)).current;

  // Center droplet breathing pulse
  const dropletScale = useRef(new Animated.Value(0.96)).current;

  // Three-dot wave animation
  const dot1Anim = useRef(new Animated.Value(0)).current;
  const dot2Anim = useRef(new Animated.Value(0)).current;
  const dot3Anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createRippleLoop = (scaleVal: Animated.Value, opacityVal: Animated.Value) =>
      Animated.loop(
        Animated.parallel([
          Animated.timing(scaleVal, {
            toValue: 1.7,
            duration: 1800,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(opacityVal, {
            toValue: 0,
            duration: 1800,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );

    const createDotLoop = (dotVal: Animated.Value) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(dotVal, {
            toValue: 1,
            duration: 360,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(dotVal, {
            toValue: 0,
            duration: 360,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay(360),
        ])
      );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(dropletScale, {
          toValue: 1.04,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(dropletScale, {
          toValue: 0.96,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const ripple1Loop = createRippleLoop(ripple1Scale, ripple1Opacity);
    const ripple2Loop = createRippleLoop(ripple2Scale, ripple2Opacity);
    const dot1Loop = createDotLoop(dot1Anim);
    const dot2Loop = createDotLoop(dot2Anim);
    const dot3Loop = createDotLoop(dot3Anim);

    ripple1Loop.start();
    pulseLoop.start();
    dot1Loop.start();

    const ripple2Timer = setTimeout(() => ripple2Loop.start(), 900);
    const dot2Timer = setTimeout(() => dot2Loop.start(), 180);
    const dot3Timer = setTimeout(() => dot3Loop.start(), 360);

    return () => {
      clearTimeout(ripple2Timer);
      clearTimeout(dot2Timer);
      clearTimeout(dot3Timer);
      ripple1Loop.stop();
      ripple2Loop.stop();
      pulseLoop.stop();
      dot1Loop.stop();
      dot2Loop.stop();
      dot3Loop.stop();
    };
  }, [
    dot1Anim,
    dot2Anim,
    dot3Anim,
    dropletScale,
    ripple1Opacity,
    ripple1Scale,
    ripple2Opacity,
    ripple2Scale,
  ]);

  const getDotStyle = (anim: Animated.Value) => ({
    opacity: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.35, 1],
    }),
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -6],
        }),
      },
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.9, 1.15],
        }),
      },
    ],
  });

  return (
    <View style={[styles.container, { backgroundColor: tokens.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Concentric Water-Ripple Emblem */}
      <View style={styles.emblemStage}>
        <Animated.View
          style={[
            styles.rippleRing,
            {
              opacity: ripple1Opacity,
              transform: [{ scale: ripple1Scale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.rippleRing,
            styles.rippleRingSecondary,
            {
              opacity: ripple2Opacity,
              transform: [{ scale: ripple2Scale }],
            },
          ]}
        />

        <Animated.View
          style={[
            styles.dropletCircle,
            {
              backgroundColor: tokens.primaryBtn,
              borderColor: tokens.card,
              transform: [{ scale: dropletScale }],
            },
          ]}
        >
          <Ionicons name="water" size={44} color="#FFFFFF" />
        </Animated.View>
      </View>

      {/* Brand Typography */}
      <Text style={[styles.brandTitle, { color: tokens.text }]}>CALIFNCO</Text>
      <Text style={[styles.brandSubtitle, { color: tokens.primary }]}>Pure Water Solutions</Text>

      {/* Animated Three-Dot Progress Wave */}
      <View style={styles.dotsRow}>
        <Animated.View style={[styles.dot, { backgroundColor: tokens.primary }, getDotStyle(dot1Anim)]} />
        <Animated.View style={[styles.dot, styles.dotAccent, getDotStyle(dot2Anim)]} />
        <Animated.View style={[styles.dot, { backgroundColor: tokens.primary }, getDotStyle(dot3Anim)]} />
      </View>

      {!!message && <Text style={[styles.messageText, { color: tokens.subtext }]}>{message}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emblemStage: {
    width: 170,
    height: 170,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 22,
  },
  rippleRing: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: 'rgba(2, 132, 199, 0.14)',
  },
  rippleRingSecondary: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(224, 242, 254, 0.45)',
  },
  dropletCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: colors.surface,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  brandTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: 4,
    marginBottom: 4,
  },
  brandSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
    letterSpacing: 0.6,
    marginBottom: 28,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 20,
    marginBottom: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  dotAccent: {
    backgroundColor: colors.secondary,
  },
  messageText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

export default CalifncoLoader;
