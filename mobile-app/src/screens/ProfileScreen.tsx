/**
 * ProfileScreen - User Profile, Role Status & Account Settings
 * Clean light theme view with status verification badges and sign out.
 */
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useModal } from '../context/ModalContext';

interface ProfileScreenProps {
  navigation: any;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { items } = useCart();
  const { showConfirm } = useModal();

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;
  const isPendingDealer = user?.role === 'dealer' && !user?.isApproved;

  const handleSignOut = () => {
    showConfirm(
      'Sign Out',
      'Are you sure you want to sign out of your Califnco Water account?',
      logout,
      'Sign Out',
      'Stay Logged In',
      true
    );
  };

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar style="dark" />

      {/* Screen Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Account Profile</Text>
        <Text style={styles.headerSubtitle}>Manage settings & dealership status</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>

          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name || 'Customer'}</Text>
            <Text style={styles.userEmail}>{user?.email || 'N/A'}</Text>
            <Text style={styles.userPhone}>{user?.phone || 'No phone set'}</Text>
          </View>
        </View>

        {/* Role & Status Card */}
        <View style={styles.statusCard}>
          <Text style={styles.sectionHeading}>Account Classification</Text>

          <View style={styles.roleBanner}>
            <View>
              <Text style={styles.roleTitle}>
                {user?.role === 'dealer'
                  ? 'Wholesale Dealer (B2B)'
                  : user?.role === 'admin'
                  ? 'Administrator'
                  : 'Retail Customer'}
              </Text>
              <Text style={styles.roleDescription}>
                {isApprovedDealer
                  ? 'Active Wholesale Tier: Volume discounts unlocked'
                  : isPendingDealer
                  ? 'Under verification by Califnco Admin'
                  : 'Standard customer retail pricing'}
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                isApprovedDealer
                  ? styles.approvedBadge
                  : isPendingDealer
                  ? styles.pendingBadge
                  : styles.customerBadge,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  isApprovedDealer
                    ? styles.approvedText
                    : isPendingDealer
                    ? styles.pendingText
                    : styles.customerText,
                ]}
              >
                {isApprovedDealer
                  ? '✓ VERIFIED'
                  : isPendingDealer
                  ? '⏳ PENDING'
                  : 'ACTIVE'}
              </Text>
            </View>
          </View>
        </View>

        {/* Quick App Shortcuts */}
        <View style={styles.shortcutsCard}>
          <Text style={styles.sectionHeading}>Quick Navigation</Text>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Orders')}
          >
            <Text style={styles.menuIcon}>📦</Text>
            <Text style={styles.menuLabel}>Order History & Status</Text>
            <Text style={styles.menuArrow}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Service')}
          >
            <Text style={styles.menuIcon}>🔧</Text>
            <Text style={styles.menuLabel}>Book Technician Visit</Text>
            <Text style={styles.menuArrow}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Cart')}
          >
            <Text style={styles.menuIcon}>🛍️</Text>
            <Text style={styles.menuLabel}>My Cart ({items.length} items)</Text>
            <Text style={styles.menuArrow}>→</Text>
          </TouchableOpacity>
        </View>

        {/* Help & Support Info */}
        <View style={styles.supportCard}>
          <Text style={styles.supportTitle}>📞 Califnco Customer Care</Text>
          <Text style={styles.supportText}>
            Toll Free: 1800-425-WATER (92837){'\n'}
            Email: care@califnco.com{'\n'}
            HQ: Industrial Estate, Guindy, Chennai
          </Text>
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleSignOut}
          activeOpacity={0.8}
        >
          <Text style={styles.signOutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface, // pure white behind status bar
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  userPhone: {
    fontSize: 12,
    color: colors.textMuted,
  },
  statusCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 12,
  },
  roleBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  roleDescription: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  approvedBadge: {
    backgroundColor: '#D1FAE5',
  },
  approvedText: {
    color: '#059669',
    fontSize: 10,
    fontWeight: '800',
  },
  pendingBadge: {
    backgroundColor: '#FEF3C7',
  },
  pendingText: {
    color: '#D97706',
    fontSize: 10,
    fontWeight: '800',
  },
  customerBadge: {
    backgroundColor: '#E0F2FE',
  },
  customerText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
  },
  shortcutsCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuIcon: {
    fontSize: 18,
    marginRight: 12,
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  menuArrow: {
    fontSize: 16,
    color: colors.textMuted,
  },
  supportCard: {
    backgroundColor: '#F0F9FF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: 20,
  },
  supportTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
  },
  supportText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  signOutBtn: {
    backgroundColor: '#FEE2E2',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  signOutBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default ProfileScreen;
