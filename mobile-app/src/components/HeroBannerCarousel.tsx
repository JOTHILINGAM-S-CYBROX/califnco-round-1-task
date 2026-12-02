/**
 * HeroBannerCarousel - Auto-scrolling 5-slide storefront hero banner carousel.
 * Slides 1-5 in strict order, 4000ms auto-scroll interval, ~700ms smooth transition,
 * touch swipe support, and animated capsule slide indicators at bottom-right.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { colors } from '../theme/colors';
import { ProductCategory } from '../types';
import { useTheme } from '../context/ThemeContext';

export interface HeroBannerItem {
  id: string;
  title: string;
  image: ImageSourcePropType;
  targetCategory?: 'All' | ProductCategory;
  targetTab?: 'Service';
}

const HERO_BANNERS: HeroBannerItem[] = [
  {
    id: 'banner-1',
    title: 'Pure Water for Healthier Homes — Up to 35% OFF',
    image: require('../../assets/banners/banner-1.jpg'),
    targetCategory: 'All',
  },
  {
    id: 'banner-2',
    title: 'Advanced RO + UV + UF Water Purifiers',
    image: require('../../assets/banners/banner-2.jpg'),
    targetCategory: 'Purifiers',
  },
  {
    id: 'banner-3',
    title: 'Hot, Cold & Ambient Water Dispensers',
    image: require('../../assets/banners/banner-3.jpg'),
    targetCategory: 'Dispensers',
  },
  {
    id: 'banner-4',
    title: 'High-Performance Booster Pumps & Spares',
    image: require('../../assets/banners/banner-4.jpg'),
    targetCategory: 'Pumps',
  },
  {
    id: 'banner-5',
    title: 'Expert Service & Annual Maintenance',
    image: require('../../assets/banners/banner-5.jpg'),
    targetTab: 'Service',
  },
];

const AUTO_SCROLL_INTERVAL_MS = 4000;
const TRANSITION_DURATION_MS = 700;

interface HeroBannerCarouselProps {
  onSelectCategory: (category: 'All' | ProductCategory) => void;
  onExploreOffers: () => void;
  onOpenService: () => void;
}

export const HeroBannerCarousel = memo<HeroBannerCarouselProps>(
  ({ onSelectCategory, onExploreOffers, onOpenService }) => {
    const { isDark, tokens } = useTheme();
    const { width: screenWidth } = useWindowDimensions();
    const bannerWidth = Math.max(280, screenWidth - 32);
    const bannerHeight = Math.round((bannerWidth * 9) / 16);

    // Clone the first slide at the end for a seamless forward loop on slide 5 -> slide 1
    const loopSlides = useMemo(
      () => [...HERO_BANNERS, { ...HERO_BANNERS[0], id: `${HERO_BANNERS[0].id}-clone` }],
      []
    );

    const [activeIndex, setActiveIndex] = useState(0);
    const activeIndexRef = useRef(0);
    const scrollIndexRef = useRef(0);
    const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
    const scrollOffsetAnim = useRef(new Animated.Value(0)).current;
    const runningAnimRef = useRef<Animated.CompositeAnimation | null>(null);
    const isProgrammaticScrollRef = useRef(false);
    const isDraggingRef = useRef(false);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const dotAnims = useRef(
      HERO_BANNERS.map((_, i) => new Animated.Value(i === 0 ? 1 : 0))
    ).current;

    // Smooth capsule expansion animation for indicator dots
    useEffect(() => {
      const animations = dotAnims.map((anim, i) =>
        Animated.timing(anim, {
          toValue: i === activeIndex ? 1 : 0,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        })
      );
      Animated.parallel(animations).start();
    }, [activeIndex, dotAnims]);

    // Sync programmatic Animated.Value offset directly to ScrollView.scrollTo
    useEffect(() => {
      const listenerId = scrollOffsetAnim.addListener(({ value }) => {
        if (isProgrammaticScrollRef.current) {
          scrollViewRef.current?.scrollTo({ x: value, animated: false });
        }
      });
      return () => {
        scrollOffsetAnim.removeListener(listenerId);
      };
    }, [scrollOffsetAnim]);

    // Keep slide alignment clean when screen width changes
    useEffect(() => {
      runningAnimRef.current?.stop();
      isProgrammaticScrollRef.current = false;
      const targetX = activeIndexRef.current * bannerWidth;
      scrollIndexRef.current = activeIndexRef.current;
      scrollOffsetAnim.setValue(targetX);
      scrollViewRef.current?.scrollTo({ x: targetX, animated: false });
    }, [bannerWidth, scrollOffsetAnim]);

    const animateToSlide = useCallback(
      (targetRawIndex: number) => {
        if (bannerWidth <= 0) return;

        runningAnimRef.current?.stop();
        const startX = scrollIndexRef.current * bannerWidth;
        const targetX = targetRawIndex * bannerWidth;
        const normalizedIndex = targetRawIndex % HERO_BANNERS.length;

        activeIndexRef.current = normalizedIndex;
        setActiveIndex(normalizedIndex);

        scrollOffsetAnim.setValue(startX);
        isProgrammaticScrollRef.current = true;

        const anim = Animated.timing(scrollOffsetAnim, {
          toValue: targetX,
          duration: TRANSITION_DURATION_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        });

        runningAnimRef.current = anim;
        anim.start(({ finished }) => {
          isProgrammaticScrollRef.current = false;
          runningAnimRef.current = null;

          if (!finished) return;

          if (targetRawIndex >= HERO_BANNERS.length) {
            // Silently wrap from cloned slide back to real slide 0
            scrollIndexRef.current = 0;
            scrollOffsetAnim.setValue(0);
            scrollViewRef.current?.scrollTo({ x: 0, animated: false });
          } else {
            scrollIndexRef.current = targetRawIndex;
          }
        });
      },
      [bannerWidth, scrollOffsetAnim]
    );

    const stopAutoScroll = useCallback(() => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }, []);

    const startAutoScroll = useCallback(() => {
      stopAutoScroll();
      timerRef.current = setInterval(() => {
        if (isDraggingRef.current) return;
        const nextRawIndex = scrollIndexRef.current + 1;
        animateToSlide(nextRawIndex);
      }, AUTO_SCROLL_INTERVAL_MS);
    }, [animateToSlide, stopAutoScroll]);

    useEffect(() => {
      startAutoScroll();
      return () => {
        stopAutoScroll();
        runningAnimRef.current?.stop();
      };
    }, [startAutoScroll, stopAutoScroll]);

    const handleScrollBeginDrag = useCallback(() => {
      isDraggingRef.current = true;
      isProgrammaticScrollRef.current = false;
      runningAnimRef.current?.stop();
      runningAnimRef.current = null;
      stopAutoScroll();
    }, [stopAutoScroll]);

    const syncIndexFromOffset = useCallback(
      (offsetX: number, snapCloneToZero: boolean) => {
        if (bannerWidth <= 0) return;
        const rawIdx = Math.round(offsetX / bannerWidth);
        const clampedRaw = Math.max(0, Math.min(rawIdx, loopSlides.length - 1));

        if (snapCloneToZero && clampedRaw >= HERO_BANNERS.length) {
          scrollIndexRef.current = 0;
          activeIndexRef.current = 0;
          setActiveIndex(0);
          scrollViewRef.current?.scrollTo({ x: 0, animated: false });
          return;
        }

        const normalized = clampedRaw % HERO_BANNERS.length;
        scrollIndexRef.current = clampedRaw;
        if (activeIndexRef.current !== normalized) {
          activeIndexRef.current = normalized;
          setActiveIndex(normalized);
        }
      },
      [bannerWidth, loopSlides.length]
    );

    const handleMomentumScrollEnd = useCallback(
      (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        isDraggingRef.current = false;
        syncIndexFromOffset(e.nativeEvent.contentOffset.x, true);
        startAutoScroll();
      },
      [startAutoScroll, syncIndexFromOffset]
    );

    const handleScrollEndDrag = useCallback(
      (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        // Fallback if drag ends without momentum (common on web or slow drags)
        const velocityX = e.nativeEvent.velocity?.x ?? 0;
        if (Math.abs(velocityX) < 0.05) {
          isDraggingRef.current = false;
          syncIndexFromOffset(e.nativeEvent.contentOffset.x, true);
          startAutoScroll();
        }
      },
      [startAutoScroll, syncIndexFromOffset]
    );

    const handlePressBanner = useCallback(
      (item: HeroBannerItem) => {
        if (item.targetTab === 'Service') {
          onOpenService();
          return;
        }
        if (item.id === 'banner-1') {
          onExploreOffers();
          return;
        }
        if (item.targetCategory) {
          onSelectCategory(item.targetCategory);
        }
      },
      [onExploreOffers, onOpenService, onSelectCategory]
    );

    const handlePressDot = useCallback(
      (index: number) => {
        if (index === activeIndexRef.current) return;
        stopAutoScroll();
        animateToSlide(index);
        startAutoScroll();
      },
      [animateToSlide, startAutoScroll, stopAutoScroll]
    );

    return (
      <View
        style={[
          styles.carouselShell,
          {
            width: bannerWidth,
            height: bannerHeight,
            backgroundColor: tokens.cardSubtle,
            borderColor: tokens.border,
          },
        ]}
      >
        <ScrollView
          ref={scrollViewRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          bounces={false}
          scrollEventThrottle={16}
          onScrollBeginDrag={handleScrollBeginDrag}
          onScrollEndDrag={handleScrollEndDrag}
          onMomentumScrollEnd={handleMomentumScrollEnd}
        >
          {loopSlides.map((banner, idx) => (
            <TouchableOpacity
              key={`${banner.id}-${idx}`}
              style={{ width: bannerWidth, height: bannerHeight }}
              activeOpacity={0.94}
              onPress={() => handlePressBanner(banner)}
              accessibilityRole="button"
              accessibilityLabel={banner.title}
            >
              <Image
                source={banner.image}
                style={styles.bannerImage}
                resizeMode="cover"
              />
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Bottom-right capsule dot slide indicators */}
        <View style={styles.dotsOverlay} pointerEvents="box-none">
          <View
            style={[
              styles.dotsPill,
              {
                backgroundColor: isDark
                  ? 'rgba(15, 23, 42, 0.86)'
                  : 'rgba(255, 255, 255, 0.88)',
                borderColor: tokens.border,
              },
            ]}
          >
            {HERO_BANNERS.map((banner, idx) => {
              const animatedWidth = dotAnims[idx].interpolate({
                inputRange: [0, 1],
                outputRange: [6, 20],
              });
              const animatedColor = dotAnims[idx].interpolate({
                inputRange: [0, 1],
                outputRange: [tokens.textMuted, tokens.primary],
              });

              return (
                <TouchableOpacity
                  key={banner.id}
                  onPress={() => handlePressDot(idx)}
                  activeOpacity={0.8}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                  accessibilityRole="button"
                  accessibilityLabel={`Go to slide ${idx + 1}`}
                >
                  <Animated.View
                    style={[
                      styles.dot,
                      {
                        width: animatedWidth,
                        backgroundColor: animatedColor,
                      },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  carouselShell: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    position: 'relative',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  dotsOverlay: {
    position: 'absolute',
    bottom: 10,
    right: 12,
  },
  dotsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.95)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
});

export default HeroBannerCarousel;
