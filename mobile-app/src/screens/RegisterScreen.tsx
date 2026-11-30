/**
 * RegisterScreen - Customer & Wholesale Dealer Registration
 * Role selector enforces dealer approval gate logic.
 */
import React, { useState } from 'react';
import {
  View,
  Text,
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
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

interface RegisterScreenProps {
  navigation: any;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('customer');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [emailInUse, setEmailInUse] = useState(false);

  const handleRegister = async () => {
    if (!name || !email || !phone || !password) {
      setErrorMessage('Please fill in all required fields.');
      setEmailInUse(false);
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      setEmailInUse(false);
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setEmailInUse(false);
    try {
      await register(name.trim(), email.trim(), phone.trim(), role, password);
    } catch (err: any) {
      const code = err?.code || '';
      if (code.includes('email-already-in-use')) {
        setEmailInUse(true);
        setErrorMessage('This email is already registered. Please sign in instead.');
      } else if (code.includes('weak-password')) {
        setEmailInUse(false);
        setErrorMessage('Password must be at least 6 characters.');
      } else if (code.includes('invalid-email')) {
        setEmailInUse(false);
        setErrorMessage('Please enter a valid email address.');
      } else if (code.includes('network-request-failed')) {
        setEmailInUse(false);
        setErrorMessage('Network connection error. Please check your internet connection.');
      } else {
        setEmailInUse(false);
        setErrorMessage(err.message || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 24) }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.brandHeader}>
            <Text style={styles.brandTitle}>CALIFNCO</Text>
            <Text style={styles.brandSubtitle}>Create Your Account</Text>
          </View>

          {/* Registration Card */}
          <View style={styles.card}>
            {errorMessage ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{errorMessage}</Text>
                {emailInUse && (
                  <TouchableOpacity
                    style={styles.errorActionBtn}
                    onPress={() => navigation.navigate('Login')}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.errorActionBtnText}>👉 Go to Sign In with this Email</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}

            {/* Role Selection Segmented Toggle */}
            <Text style={styles.inputLabel}>I am registering as a:</Text>
            <View style={styles.roleToggleContainer}>
              <TouchableOpacity
                style={[
                  styles.roleOption,
                  role === 'customer' && styles.roleOptionActiveCustomer,
                ]}
                onPress={() => setRole('customer')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.roleOptionText,
                    role === 'customer' && styles.roleOptionTextActive,
                  ]}
                >
                  Retail Customer
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.roleOption,
                  role === 'dealer' && styles.roleOptionActiveDealer,
                ]}
                onPress={() => setRole('dealer')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.roleOptionText,
                    role === 'dealer' && styles.roleOptionTextActive,
                  ]}
                >
                  Wholesale Dealer
                </Text>
              </TouchableOpacity>
            </View>

            {/* Dealer Notice */}
            {role === 'dealer' && (
              <View style={styles.dealerNoticeBox}>
                <Text style={styles.dealerNoticeTitle}>⚠️ Verification Required</Text>
                <Text style={styles.dealerNoticeText}>
                  Wholesale dealer accounts undergo verification by the Califnco operations team before bulk pricing is activated.
                </Text>
              </View>
            )}

            {/* Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {role === 'dealer' ? 'Company / Business Name' : 'Full Name'}
              </Text>
              <TextInput
                style={styles.input}
                placeholder={role === 'dealer' ? 'AquaTech Solutions' : 'John Doe'}
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* Email */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="dealer@company.com"
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* Phone */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Phone Number (for SMS Alerts)</Text>
              <TextInput
                style={styles.input}
                placeholder="+91 98765 43210"
                placeholderTextColor={colors.textMuted}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>

            {/* Password */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="At least 6 characters"
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                  activeOpacity={0.6}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Text style={[styles.eyeIcon, showPassword && styles.eyeIconActive]}>
                    {showPassword ? '👁️' : '👁️‍🗨️'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Register Action */}
            <TouchableOpacity
              style={[
                styles.primaryButton,
                role === 'dealer' && styles.dealerButton,
                loading && styles.buttonDisabled,
              ]}
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {role === 'dealer'
                    ? 'Submit Dealer Application'
                    : 'Create Customer Account'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Return to Login */}
            <View style={styles.loginRow}>
              <Text style={styles.loginPrompt}>Already registered? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background, // slate-50
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingTop: 24,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 2,
  },
  brandSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 24,
  },
  errorContainer: {
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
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
  roleToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
  },
  roleOption: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  roleOptionActiveCustomer: {
    backgroundColor: colors.primary, // sky-600
  },
  roleOptionActiveDealer: {
    backgroundColor: colors.secondaryDark, // emerald-600
  },
  roleOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  roleOptionTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  dealerNoticeBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  dealerNoticeTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 4,
  },
  dealerNoticeText: {
    fontSize: 11,
    color: '#78350F',
    lineHeight: 16,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  input: {
    height: 46,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 14,
    color: colors.textPrimary,
  },
  passwordContainer: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: colors.textPrimary,
    padding: 0,
  },
  eyeButton: {
    paddingLeft: 8,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeIcon: {
    fontSize: 18,
    opacity: 0.5,
  },
  eyeIconActive: {
    opacity: 1,
  },
  primaryButton: {
    height: 48,
    backgroundColor: colors.primary, // sky-600
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 16,
  },
  dealerButton: {
    backgroundColor: colors.secondary, // emerald-500
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginPrompt: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  loginLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
});

export default RegisterScreen;
