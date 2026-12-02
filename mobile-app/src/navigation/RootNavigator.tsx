/**
 * RootNavigator - Central Mobile Navigation Flow
 * Opens directly into customer tabs for guest browsing.
 * Routes unapproved dealers to PendingApprovalScreen until verified.
 * Configures deep linking (califnco://product/:productId) and exposes Checkout/Login/Register.
 */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { CalifncoLoader } from '../components/CalifncoLoader';
import { CustomTabBar } from '../components/CustomTabBar';
import { GlobalToastHost } from '../components/ToastBanner';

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

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {appReady && (
        <>
          <NavigationContainer linking={linking} theme={tokens.navTheme}>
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
