/**
 * PendingApprovalScreen - Locked Gateway for Unapproved Wholesale Dealers
 * Strict light theme (slate-50 background, pure white card, sky-blue & emerald accents)
 */
import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ActivityIndicator 
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export const PendingApprovalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { user, refreshUser, logout } = useAuth();
  const { isDark, tokens } = useTheme();
  const [checking, setChecking] = useState(false);

  const handleRefresh = async () => {
    setChecking(true);
    await refreshUser();
    setTimeout(() => setChecking(false), 800);
  };

  return (
    <View
      style={[
        styles.safeArea,
        {
          backgroundColor: tokens.bg,
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.container}>
        {/* Brand Header */}
        <View style={styles.header}>
          <Text style={[styles.brandTitle, { color: tokens.primary }]}>CALIFNCO</Text>
          <Text style={[styles.brandSubtitle, { color: tokens.subtext }]}>
            Water Purification Systems
          </Text>
        </View>

        {/* Status Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: tokens.card, borderColor: tokens.border },
          ]}
        >
          {/* Status Icon Badge */}
          <View style={styles.iconContainer}>
            <View
              style={[
                styles.badgePulse,
                { backgroundColor: tokens.warningBg, borderColor: tokens.warningText },
              ]}
            >
              <Text style={styles.clockIcon}>⏳</Text>
            </View>
          </View>

          <View style={styles.badgeRow}>
            <View style={[styles.roleTag, { backgroundColor: tokens.infoBg }]}>
              <Text style={[styles.roleTagText, { color: tokens.infoText }]}>
                WHOLESALE DEALER
              </Text>
            </View>
            <View style={[styles.pendingTag, { backgroundColor: tokens.warningBg }]}>
              <Text style={[styles.pendingTagText, { color: tokens.warningText }]}>
                PENDING APPROVAL
              </Text>
            </View>
          </View>

          <Text style={[styles.title, { color: tokens.text }]}>Account Under Review</Text>

          <Text style={[styles.description, { color: tokens.subtext }]}>
            Welcome,{' '}
            <Text style={[styles.highlightText, { color: tokens.text }]}>
              {user?.name || 'Dealer'}
            </Text>
            ! Your wholesale dealer application has been received and is being verified by the Califnco operations team.
          </Text>

          <View
            style={[
              styles.infoBox,
              { backgroundColor: tokens.bg, borderColor: tokens.border },
            ]}
          >
            <Text style={[styles.infoTitle, { color: tokens.text }]}>
              What unlocks once approved?
            </Text>
            <Text style={[styles.infoItem, { color: tokens.subtext }]}>
              • B2B wholesale prices on 55+ RO purifiers &amp; spares
            </Text>
            <Text style={[styles.infoItem, { color: tokens.subtext }]}>
              • Bulk ordering with tiered wholesale quantity discounts
            </Text>
            <Text style={[styles.infoItem, { color: tokens.subtext }]}>
              • Instant online checkout &amp; priority order dispatch
            </Text>
          </View>

          {/* Action Buttons */}
          <TouchableOpacity
            style={[
              styles.primaryButton,
              { backgroundColor: tokens.primaryBtn },
              checking && styles.buttonDisabled,
            ]}
            onPress={handleRefresh}
            disabled={checking}
            activeOpacity={0.8}
          >
            {checking ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>Check Verification Status</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryButton,
              { backgroundColor: tokens.cardSubtle, borderColor: tokens.border },
            ]}
            onPress={logout}
            activeOpacity={0.7}
          >
            <Text style={[styles.secondaryButtonText, { color: tokens.subtext }]}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Footer info */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: tokens.textMuted }]}>
            Registered Email: {user?.email || 'N/A'}
          </Text>
          <Text style={[styles.footerHelp, { color: tokens.textMuted }]}>
            Need immediate verification? Contact Califnco Admin support.
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background, // #F8FAFC
  },
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary, // sky-blue #0284C7
    letterSpacing: 2,
  },
  brandSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface, // pure white #FFFFFF
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  iconContainer: {
    marginBottom: 16,
  },
  badgePulse: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FEF3C7', // amber-100
    borderWidth: 2,
    borderColor: '#F59E0B', // amber-500
    justifyContent: 'center',
    alignItems: 'center',
  },
  clockIcon: {
    fontSize: 28,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  roleTag: {
    backgroundColor: '#E0F2FE', // sky-100
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  roleTagText: {
    color: colors.primary, // sky-600
    fontSize: 11,
    fontWeight: '700',
  },
  pendingTag: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pendingTagText: {
    color: '#D97706',
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  highlightText: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  infoBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 24,
  },
  infoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  infoItem: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  primaryButton: {
    width: '100%',
    backgroundColor: colors.primary, // sky-600 #0284C7
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  secondaryButtonText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    marginTop: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 4,
  },
  footerHelp: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

export default PendingApprovalScreen;
