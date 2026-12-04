/**
 * LoginScreen - Cardless Sign In ("Welcome Back")
 * Uses floating ToastBanner notifications for non-intrusive error feedback
 * so form inputs never shift when the keyboard is open.
 */
import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNetwork, OFFLINE_ACTION_MESSAGE } from '../context/NetworkContext';
import { ToastBanner, ToastType } from '../components/ToastBanner';

interface LoginScreenProps {
  navigation: any;
  route?: any;
}

const TAB_ROUTES = new Set(['CatalogTab', 'Cart', 'Orders', 'Service', 'Profile']);

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { login, pendingCheckout, setPendingCheckout } = useAuth();
  const { isDark, tokens } = useTheme();
  const { isOnline, checkIsOnline } = useNetwork();
  const redirectTo: string | undefined = route?.params?.redirectTo;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    visible: boolean;
    type: ToastType;
    title: string;
    message: string;
  }>({
    visible: false,
    type: 'error',
    title: '',
    message: '',
  });
  const submittingRef = useRef(false);

  const isCheckoutRedirect = redirectTo === 'Checkout' || pendingCheckout;

  const showToast = useCallback((type: ToastType, title: string, message: string) => {
    setToast({ visible: true, type, title, message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const completeAuthNavigation = (isUnapprovedDealer: boolean) => {
    if (isUnapprovedDealer) {
      return;
    }

    const target = redirectTo || (pendingCheckout ? 'Checkout' : undefined);
    setPendingCheckout(false);

    if (target === 'Checkout') {
      const stateRoutes = navigation.getState?.()?.routes || [];
      const hasCheckout = stateRoutes.some((r: any) => r.name === 'Checkout');
      if (hasCheckout && navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.replace('Checkout');
      }
      return;
    }

    if (target && TAB_ROUTES.has(target)) {
      navigation.navigate('MainTabs', { screen: target });
      return;
    }

    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace('MainTabs');
    }
  };

  const handleLogin = async () => {
    if (submittingRef.current || loading) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      showToast('error', 'Missing Details', 'Enter both email address and password.');
      return;
    }

    if (!isOnline || !(await checkIsOnline())) {
      showToast('error', 'Offline', OFFLINE_ACTION_MESSAGE);
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    dismissToast();

    try {
      const loggedInUser = await login(cleanEmail, password);
      const isUnapprovedDealer =
        loggedInUser.role === 'dealer' && !loggedInUser.isApproved;
      completeAuthNavigation(isUnapprovedDealer);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code.includes('network-request-failed')) {
        showToast(
          'error',
          'Network Offline',
          'Check your internet connection and try again.'
        );
        return;
      }
      if (code.includes('too-many-requests')) {
        showToast(
          'error',
          'Too Many Attempts',
          'Too many failed attempts. Please try again later.'
        );
        return;
      }
      if (
        code.includes('wrong-password') ||
        code.includes('user-not-found') ||
        code.includes('invalid-credential') ||
        code.includes('invalid-email')
      ) {
        showToast('error', 'Authentication Failed', 'Invalid credentials.');
        return;
      }
      showToast('error', 'Authentication Failed', 'Invalid credentials.');
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleBack = () => {
    setPendingCheckout(false);
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace('MainTabs');
    }
  };

  return (
    <View
      style={[
        styles.safeArea,
        { paddingTop: Math.max(insets.top, 14), backgroundColor: tokens.bg },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <ToastBanner
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onDismiss={dismissToast}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 28) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top-Left Back Button */}
          <View style={styles.topNavRow}>
            <TouchableOpacity
              style={[
                styles.backIconBtn,
                { backgroundColor: tokens.card, borderColor: tokens.border },
              ]}
              onPress={handleBack}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Back to browsing"
            >
              <Ionicons name="chevron-back" size={22} color={tokens.text} />
            </TouchableOpacity>
          </View>

          {/* Centered Brand Emblem & Heading */}
          <View style={styles.heroHeader}>
            <View style={styles.emblemRing}>
              <View style={[styles.emblemCircle, { borderColor: tokens.border }]}>
                <Image
                  source={require('../../assets/logo.png')}
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>
            </View>
            <Text style={[styles.brandTag, { color: tokens.primary }]}>CALIFNCO</Text>
            <Text style={[styles.heading, { color: tokens.text }]}>Welcome Back</Text>
            <Text style={[styles.subheading, { color: tokens.subtext }]}>
              Sign in to manage orders, service visits &amp; checkout
            </Text>
          </View>

          {isCheckoutRedirect && (
            <View
              style={[
                styles.checkoutBanner,
                { backgroundColor: tokens.infoBg, borderColor: tokens.infoBorder },
              ]}
            >
              <Ionicons name="bag-check-outline" size={16} color={tokens.primary} />
              <Text style={[styles.checkoutBannerText, { color: tokens.infoText }]}>
                Sign in to continue to Checkout. Your cart items are saved.
              </Text>
            </View>
          )}

          {/* Cardless Inputs */}
          <View style={styles.formSection}>
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: tokens.text }]}>Email Address</Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={tokens.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.inputField, { color: tokens.text }]}
                  placeholder="name@example.com"
                  placeholderTextColor={tokens.textMuted}
                  value={email}
                  onChangeText={(text) => {
                    dismissToast();
                    setEmail(text);
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: tokens.text }]}>Password</Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={tokens.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.inputField, { color: tokens.text }]}
                  placeholder="Enter your password"
                  placeholderTextColor={tokens.textMuted}
                  value={password}
                  onChangeText={(text) => {
                    dismissToast();
                    setPassword(text);
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.eyeBtn}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={tokens.subtext}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Primary Sign In CTA */}
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { backgroundColor: tokens.primaryBtn },
                loading && styles.buttonDisabled,
              ]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.75}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Clean Bottom Footer */}
          <View style={styles.footerRow}>
            <Text style={[styles.footerPrompt, { color: tokens.subtext }]}>
              Don't have an account?{' '}
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Register', { redirectTo })}
              activeOpacity={0.75}
            >
              <Text style={[styles.footerLink, { color: tokens.primary }]}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background, // #F8FAFC
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 6,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroHeader: {
    alignItems: 'center',
    marginBottom: 28,
  },
  emblemRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emblemCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    padding: 5,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTag: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.primary,
    letterSpacing: 3,
    marginBottom: 6,
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  subheading: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 280,
  },
  checkoutBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  checkoutBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    lineHeight: 17,
  },
  formSection: {
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    marginBottom: 7,
  },
  inputWrap: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border, // #E2E8F0
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  inputIcon: {
    marginRight: 10,
  },
  inputField: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: colors.textPrimary,
  },
  eyeBtn: {
    paddingLeft: 8,
    paddingVertical: 4,
  },
  primaryButton: {
    height: 52,
    backgroundColor: colors.primary, // #0284C7
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 'auto',
    paddingVertical: 12,
  },
  footerPrompt: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.primary,
  },
});

export default LoginScreen;
