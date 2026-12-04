/**
 * RootNavigator - Central Mobile Navigation Flow
 * Opens directly into customer tabs for guest browsing.
 * Routes unapproved dealers to PendingApprovalScreen until verified.
 * Configures deep linking (califnco://product/:productId) and exposes Checkout/Login/Register.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import {
  NavigationContainer,
  LinkingOptions,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { CalifncoLoader } from '../components/CalifncoLoader';
import { CustomTabBar } from '../components/CustomTabBar';
import { GlobalToastHost } from '../components/ToastBanner';
import { OfflineBanner } from '../components/OfflineBanner';
import { subscribeToNotificationResponses } from '../services/pushService';

// Screens
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import PendingApprovalScreen from '../screens/PendingApprovalScreen';
import CatalogScreen from '../screens/CatalogScreen';
import ProductDetailScreen from '../screens/ProductDetailScreen';
import CartScreen from '../screens/CartScreen';
import CheckoutScreen from '../screens/CheckoutScreen';
import OrdersScreen from '../screens/OrdersScreen';
import ServiceDeskScreen from '../screens/ServiceDeskScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef<any>();

const linkingPrefix = Linking.createURL('/');

const linking: LinkingOptions<any> = {
  prefixes: [linkingPrefix, 'califnco://'],
  config: {
    initialRouteName: 'MainTabs',
    screens: {
      MainTabs: {
        screens: {
          CatalogTab: {
            initialRouteName: 'CatalogList',
            screens: {
              CatalogList: 'catalog',
              ProductDetail: 'product/:productId',
            },
          },
          Cart: 'cart',
          Orders: 'orders',
          Service: 'service',
          Profile: 'profile',
        },
      },
      Checkout: 'checkout',
      Login: 'login',
      Register: 'register',
    },
  },
};

// Catalog Stack
const CatalogStack = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CatalogList" component={CatalogScreen} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
    </Stack.Navigator>
  );
};

// Main App Tabs (accessible to guests & authenticated customers/verified dealers)
const MainTabs = () => {
  const { totalItems } = useCart();
  const { tokens } = useTheme();

  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      sceneContainerStyle={{ backgroundColor: tokens.bg }}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="CatalogTab"
        component={CatalogStack}
        options={{
          tabBarLabel: 'Catalog',
        }}
      />
      <Tab.Screen
        name="Cart"
        component={CartScreen}
        options={{
          tabBarLabel: 'Cart',
          tabBarBadge: totalItems > 0 ? totalItems : undefined,
        }}
      />
      <Tab.Screen
        name="Orders"
        component={OrdersScreen}
        options={{
          tabBarLabel: 'Orders',
        }}
      />
      <Tab.Screen
        name="Service"
        component={ServiceDeskScreen}
        options={{
          tabBarLabel: 'Service Desk',
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Profile',
        }}
      />
    </Tab.Navigator>
  );
};

const MIN_INTRO_DURATION_MS = 1400;

export const RootNavigator: React.FC = () => {
  const { user, loading } = useAuth();
  const { isDark, themeReady, tokens } = useTheme();
  const [minIntroElapsed, setMinIntroElapsed] = useState(false);
  const [introExiting, setIntroExiting] = useState(false);
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinIntroElapsed(true);
    }, MIN_INTRO_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  const appReady = !loading && themeReady;

  useEffect(() => {
    if (appReady && minIntroElapsed && showIntro && !introExiting) {
      setIntroExiting(true);
    }
  }, [appReady, introExiting, minIntroElapsed, showIntro]);

  const isPendingDealer = Boolean(user && user.role === 'dealer' && !user.isApproved);
  const pendingNotificationDataRef = useRef<Record<string, unknown> | null>(null);

  const navigateFromNotificationData = useCallback(
    (data: Record<string, unknown>) => {
      if (!appReady || isPendingDealer || !navigationRef.isReady()) {
        pendingNotificationDataRef.current = data;
        return;
      }

      if (data.type === 'service_ticket') {
        pendingNotificationDataRef.current = null;
        navigationRef.navigate('MainTabs', {
          screen: 'Service',
          params: {
            ticketId: typeof data.ticketId === 'string' ? data.ticketId : undefined,
            openTab: 'history',
            notifTimestamp: Date.now(),
          },
        });
      } else if (data.type === 'order' || typeof data.orderId === 'string') {
        pendingNotificationDataRef.current = null;
        navigationRef.navigate('MainTabs', {
          screen: 'Orders',
          params: {
            orderId: typeof data.orderId === 'string' ? data.orderId : undefined,
          },
        });
      }
    },
    [appReady, isPendingDealer]
  );

  useEffect(() => {
    const unsubscribe = subscribeToNotificationResponses((data) => {
      navigateFromNotificationData(data);
    });
    return unsubscribe;
  }, [navigateFromNotificationData]);

  useEffect(() => {
    if (
      appReady &&
      !isPendingDealer &&
      navigationRef.isReady() &&
      pendingNotificationDataRef.current
    ) {
      navigateFromNotificationData(pendingNotificationDataRef.current);
    }
  }, [appReady, isPendingDealer, navigateFromNotificationData]);

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {appReady && (
        <>
          <NavigationContainer
            ref={navigationRef}
            linking={linking}
            theme={tokens.navTheme}
            onReady={() => {
              if (pendingNotificationDataRef.current) {
                navigateFromNotificationData(pendingNotificationDataRef.current);
              }
            }}
          >
            {isPendingDealer ? (
              <Stack.Navigator
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: tokens.bg },
                }}
              >
                <Stack.Screen name="PendingApproval" component={PendingApprovalScreen} />
              </Stack.Navigator>
            ) : (
              <Stack.Navigator
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: tokens.bg },
                }}
              >
                <Stack.Screen name="MainTabs" component={MainTabs} />
                <Stack.Screen name="Checkout" component={CheckoutScreen} />
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="Register" component={RegisterScreen} />
              </Stack.Navigator>
            )}
          </NavigationContainer>
          <OfflineBanner />
          <GlobalToastHost />
        </>
      )}
      {showIntro && (
        <CalifncoLoader
          overlay
          exiting={introExiting}
          onExitComplete={() => setShowIntro(false)}
          message="Preparing your pure water store..."
        />
      )}
    </View>
  );
};

export default RootNavigator;
