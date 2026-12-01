import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import {
  PaymentOptions,
  confirmCheckoutPayment,
  formatCardNumber,
  formatExpiry,
  validateCardDetails,
  validateUpiHandle,
} from '../services/razorpayService';

interface CheckoutPaymentModalProps {
  visible: boolean;
  keyId: string;
  options: PaymentOptions;
  onSuccess: (paymentId: string) => void;
  onError: (message: string) => void;
  onCancel: () => void;
}

type PaymentMethodTab = 'card' | 'upi';

const formatINR = (val: number) => '₹' + val.toLocaleString('en-IN');

export const RazorpayCheckoutModal: React.FC<CheckoutPaymentModalProps> = ({
  visible,
  keyId,
  options,
  onSuccess,
  onError,
  onCancel,
}) => {
  const insets = useSafeAreaInsets();
  const [method, setMethod] = useState<PaymentMethodTab>('card');
  const [cardHolder, setCardHolder] = useState(options.customerName || '');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvc, setCvc] = useState('424');
  const [upiId, setUpiId] = useState('customer@upi');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setCardHolder(options.customerName || '');
      setFormError('');
      setSubmitting(false);
    }
  }, [visible, options.customerName]);

  const handleConfirmPayment = async () => {
    setFormError('');

    if (method === 'card') {
      if (!cardHolder.trim()) {
        setFormError('Please enter the cardholder name.');
        return;
      }
      const cardCheck = validateCardDetails(cardNumber, expiry, cvc);
      if (!cardCheck.valid) {
        setFormError(cardCheck.error || 'Please check your card details.');
        return;
      }
    } else {
      const upiCheck = validateUpiHandle(upiId);
      if (!upiCheck.valid) {
        setFormError(upiCheck.error || 'Please enter a valid UPI ID.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await confirmCheckoutPayment(keyId, options);
      if (result.success && result.paymentId) {
        onSuccess(result.paymentId);
      } else {
        onError(result.error || 'Payment could not be completed.');
      }
    } catch (err: any) {
      onError(err?.message || 'Unable to process payment right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={submitting ? undefined : onCancel}
    >
      <KeyboardAvoidingView
        style={[
          styles.container,
          { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 16) },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.verifiedBadge}>
              <Text style={styles.verifiedDot}>✓</Text>
            </View>
            <Text style={styles.headerTitle}>Secure Payment</Text>
          </View>
          <TouchableOpacity
            onPress={onCancel}
            disabled={submitting}
            style={styles.cancelBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.amountCard}>
            <View style={styles.amountMeta}>
              <Text style={styles.amountLabel}>Amount Payable</Text>
              <Text style={styles.orderDesc} numberOfLines={1}>
                {options.description || 'Califnco Order'}
              </Text>
            </View>
            <Text style={styles.amountValue}>{formatINR(options.amount)}</Text>
          </View>

          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabBtn, method === 'card' && styles.tabBtnActive]}
              onPress={() => {
                setMethod('card');
                setFormError('');
              }}
              disabled={submitting}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, method === 'card' && styles.tabTextActive]}>
                Credit / Debit Card
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, method === 'upi' && styles.tabBtnActive]}
              onPress={() => {
                setMethod('upi');
                setFormError('');
              }}
              disabled={submitting}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, method === 'upi' && styles.tabTextActive]}>
                UPI Instant Pay
              </Text>
            </TouchableOpacity>
          </View>

          {method === 'card' ? (
            <View style={styles.formCard}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Cardholder Name</Text>
                <TextInput
                  style={styles.input}
                  value={cardHolder}
                  onChangeText={setCardHolder}
                  placeholder="Full Name"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  editable={!submitting}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Card Number</Text>
                <TextInput
                  style={styles.input}
                  value={cardNumber}
                  onChangeText={(text) => setCardNumber(formatCardNumber(text))}
                  placeholder="4242 4242 4242 4242"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  maxLength={19}
                  editable={!submitting}
                />
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.fieldGroup, styles.halfField]}>
                  <Text style={styles.fieldLabel}>Expiry</Text>
                  <TextInput
                    style={styles.input}
                    value={expiry}
                    onChangeText={(text) => setExpiry(formatExpiry(text))}
                    placeholder="MM/YY"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={5}
                    editable={!submitting}
                  />
                </View>

                <View style={[styles.fieldGroup, styles.halfField]}>
                  <Text style={styles.fieldLabel}>CVC</Text>
                  <TextInput
                    style={styles.input}
                    value={cvc}
                    onChangeText={(text) => setCvc(text.replace(/\D/g, '').slice(0, 4))}
                    placeholder="424"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={4}
                    secureTextEntry
                    editable={!submitting}
                  />
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.formCard}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>UPI ID</Text>
                <TextInput
                  style={styles.input}
                  value={upiId}
                  onChangeText={setUpiId}
                  placeholder="name@upi"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!submitting}
                />
              </View>
              <Text style={styles.upiHint}>
                Instant confirmation for supported UPI handles.
              </Text>
            </View>
          )}

          {formError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          ) : null}

          <Text style={styles.assuranceText}>256-bit encrypted checkout</Text>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.payButton, submitting && styles.payButtonDisabled]}
            onPress={handleConfirmPayment}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.surface} />
            ) : (
              <Text style={styles.payButtonText}>Pay {formatINR(options.amount)}</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verifiedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedDot: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.secondaryDark,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  cancelBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  amountCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  amountMeta: {
    flex: 1,
    paddingRight: 12,
  },
  amountLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  orderDesc: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  amountValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 10,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  halfField: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.textPrimary,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 12,
  },
  upiHint: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    fontWeight: '500',
  },
  assuranceText: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
    paddingTop: 4,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  payButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payButtonDisabled: {
    opacity: 0.7,
  },
  payButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.surface,
  },
});
