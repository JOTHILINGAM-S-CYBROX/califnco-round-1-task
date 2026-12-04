/**
 * RegisterScreen - Cardless Account Creation ("Create Your Account")
 * Light theme (#F8FAFC / #FFFFFF), #0284C7 sky-blue accents, segmented Customer/Dealer role toggle,
 * icon-prefixed inputs, password confirmation, Terms checkbox, and instant registration.
 */
import React, { useState, useRef } from 'react';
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
import { UserRole } from '../types';
import { ToastBanner, ToastType, showAppToast } from '../components/ToastBanner';

interface RegisterScreenProps {
  navigation: any;
  route?: any;
}

const TAB_ROUTES = new Set(['CatalogTab', 'Cart', 'Orders', 'Service', 'Profile']);

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { register, pendingCheckout, setPendingCheckout } = useAuth();
  const { isDark, tokens } = useTheme();
  const { isOnline, checkIsOnline } = useNetwork();
  const redirectTo: string | undefined = route?.params?.redirectTo;

  const [role, setRole] = useState<UserRole>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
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

  const showToast = (type: ToastType, title: string, message: string) => {
    setToast({ visible: true, type, title, message });
  };

  const dismissToast = () => {
    setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  };

  const completeRegistrationNavigation = (isUnapprovedDealer: boolean) => {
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

  const handleRegister = async () => {
    if (submittingRef.current || loading) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (!cleanName || !cleanEmail || !cleanPhone || !password || !confirmPassword) {
      showToast('error', 'Missing Details', 'Please fill in all required fields.');
      return;
    }
    if (password.length < 6) {
      showToast('error', 'Weak Password', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      showToast('error', 'Password Mismatch', 'Passwords do not match. Check again.');
      return;
    }
    if (!agreedTerms) {
      showToast('error', 'Terms Required', 'Please agree to the Terms & Conditions.');
      return;
    }

    if (!isOnline || !(await checkIsOnline())) {
      showToast('error', 'Offline', OFFLINE_ACTION_MESSAGE);
      return;
    }

    const formattedPhone = cleanPhone.startsWith('+91')
      ? cleanPhone
      : `+91 ${cleanPhone}`;

    submittingRef.current = true;
    setLoading(true);
    dismissToast();

    try {
      const createdUser = await register(
        cleanName,
        cleanEmail,
        formattedPhone,
        role,
        password
      );
      const isUnapprovedDealer =
        createdUser.role === 'dealer' && !createdUser.isApproved;
      showAppToast({
        type: 'success',
        title: 'Account Created',
        message: isUnapprovedDealer
          ? 'Wholesale dealer application submitted for review.'
          : 'Welcome to Califnco Water Purifiers!',
      });
      completeRegistrationNavigation(isUnapprovedDealer);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code.includes('email-already-in-use')) {
        showToast('error', 'Email Registered', 'This email is already registered. Sign in.');
      } else if (code.includes('weak-password')) {
        showToast('error', 'Weak Password', 'Password must be at least 6 characters.');
      } else if (code.includes('invalid-email')) {
        showToast('error', 'Invalid Email', 'Please enter a valid email address.');
      } else if (code.includes('network-request-failed')) {
        showToast('error', 'Network Offline', 'Check your internet connection and try again.');
      } else {
        showToast('error', 'Registration Failed', 'Unable to create account right now.');
      }
    } finally {
      submittingRef.current = false;
      setLoading(false);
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
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.replace('MainTabs');
                }
              }}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Back"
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
            <Text style={[styles.heading, { color: tokens.text }]}>Create Your Account</Text>
            <Text style={[styles.subheading, { color: tokens.subtext }]}>
              Join Califnco for pure water solutions &amp; doorstep service
            </Text>
          </View>

          {isCheckoutRedirect && role === 'customer' && (
            <View
              style={[
                styles.checkoutBanner,
                { backgroundColor: tokens.infoBg, borderColor: tokens.infoBorder },
              ]}
            >
              <Ionicons name="bag-check-outline" size={16} color={tokens.primary} />
              <Text style={[styles.checkoutBannerText, { color: tokens.infoText }]}>
                Create a customer account to complete your checkout immediately.
              </Text>
            </View>
          )}

          {/* Segmented Role Toggle */}
          <View
            style={[
              styles.roleToggleContainer,
              { backgroundColor: tokens.cardSubtle, borderColor: tokens.border },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.roleOption,
                role === 'customer' && [styles.roleOptionActive, { backgroundColor: tokens.card }],
              ]}
              onPress={() => setRole('customer')}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.roleOptionText,
                  { color: tokens.subtext },
                  role === 'customer' && { color: tokens.primary },
                ]}
              >
                Retail Customer
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.roleOption,
                role === 'dealer' && [styles.roleOptionActive, { backgroundColor: tokens.card }],
              ]}
              onPress={() => setRole('dealer')}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.roleOptionText,
                  { color: tokens.subtext },
                  role === 'dealer' && { color: tokens.primary },
                ]}
              >
                Wholesale Dealer
              </Text>
            </TouchableOpacity>
          </View>

          {role === 'dealer' && (
            <View
              style={[
                styles.dealerNoticeBox,
                { backgroundColor: tokens.warningBg, borderColor: tokens.warningBorder },
              ]}
            >
              <Ionicons name="information-circle-outline" size={16} color={tokens.warningText} />
              <Text style={[styles.dealerNoticeText, { color: tokens.warningText }]}>
                Wholesale dealer accounts undergo verification by the Califnco team before bulk pricing is activated.
              </Text>
            </View>
          )}

          {/* Cardless Inputs */}
          <View style={styles.formSection}>
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: tokens.text }]}>
                {role === 'dealer' ? 'Business / Full Name' : 'Full Name'}
              </Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <Ionicons
                  name={role === 'dealer' ? 'business-outline' : 'person-outline'}
                  size={18}
                  color={tokens.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.inputField, { color: tokens.text }]}
                  placeholder={role === 'dealer' ? 'Enter business name' : 'Enter your full name'}
                  placeholderTextColor={tokens.textMuted}
                  value={name}
                  onChangeText={(text) => {
                    dismissToast();
                    setName(text);
                  }}
                />
              </View>
            </View>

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
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: tokens.text }]}>Phone Number (+91)</Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <Ionicons
                  name="call-outline"
                  size={18}
                  color={tokens.textMuted}
                  style={styles.inputIcon}
                />
                <Text style={[styles.phonePrefix, { color: tokens.text }]}>+91</Text>
                <TextInput
                  style={[styles.inputField, { color: tokens.text }]}
                  placeholder="98765 43210"
                  placeholderTextColor={tokens.textMuted}
                  value={phone}
                  onChangeText={(text) => {
                    dismissToast();
                    setPhone(text);
                  }}
                  keyboardType="phone-pad"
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
                  placeholder="At least 6 characters"
                  placeholderTextColor={tokens.textMuted}
                  value={password}
                  onChangeText={(text) => {
                    dismissToast();
                    setPassword(text);
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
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

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: tokens.text }]}>Confirm Password</Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                ]}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={18}
                  color={tokens.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.inputField, { color: tokens.text }]}
                  placeholder="Re-enter password"
                  placeholderTextColor={tokens.textMuted}
                  value={confirmPassword}
                  onChangeText={(text) => {
                    dismissToast();
                    setConfirmPassword(text);
                  }}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.eyeBtn}
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={tokens.subtext}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Compact Terms & Conditions Checkbox */}
            <TouchableOpacity
              style={styles.termsRow}
              onPress={() => setAgreedTerms((prev) => !prev)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.checkbox,
                  { backgroundColor: tokens.card, borderColor: tokens.border },
                  agreedTerms && {
                    backgroundColor: tokens.primaryBtn,
                    borderColor: tokens.primaryBtn,
                  },
                ]}
              >
                {agreedTerms && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
              <Text style={[styles.termsText, { color: tokens.subtext }]}>
                I agree to the{' '}
                <Text style={[styles.termsHighlight, { color: tokens.primary }]}>
                  Terms &amp; Conditions
                </Text>
              </Text>
            </TouchableOpacity>

            {/* Full-Width Primary CTA */}
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { backgroundColor: tokens.primaryBtn },
                loading && styles.buttonDisabled,
              ]}
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.75}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>Create Account</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Bottom Footer */}
          <View style={styles.footerRow}>
            <Text style={[styles.footerPrompt, { color: tokens.subtext }]}>
              Already have an account?{' '}
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Login', { redirectTo })}
              activeOpacity={0.75}
            >
              <Text style={[styles.footerLink, { color: tokens.primary }]}>Sign In</Text>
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
    marginBottom: 10,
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
    marginBottom: 20,
  },
  emblemRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  emblemCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    marginBottom: 4,
    textAlign: 'center',
  },
  subheading: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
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
    marginBottom: 14,
  },
  checkoutBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    lineHeight: 17,
  },
  roleToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
    marginBottom: 14,
  },
  roleOption: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  roleOptionActive: {
    backgroundColor: colors.primary,
  },
  roleOptionText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textSecondary,
  },
  roleOptionTextActive: {
    color: '#FFFFFF',
  },
  dealerNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  dealerNoticeText: {
    flex: 1,
    fontSize: 11,
    color: '#78350F',
    lineHeight: 16,
  },
  errorContainer: {
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  errorActionBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  errorActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  formSection: {
    marginBottom: 18,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    marginBottom: 6,
  },
  inputWrap: {
    height: 48,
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
  phonePrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginRight: 8,
    paddingRight: 8,
    borderRightWidth: 1,
    borderRightColor: colors.border,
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
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
    marginBottom: 16,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  termsText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
  },
  termsHighlight: {
    fontWeight: '700',
    color: colors.primary,
  },
  primaryButton: {
    height: 52,
    backgroundColor: colors.primary, // #0284C7
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingVertical: 10,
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

export default RegisterScreen;
