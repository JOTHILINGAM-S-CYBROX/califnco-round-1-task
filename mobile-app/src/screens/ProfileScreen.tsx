/**
 * ProfileScreen - Clean Centered-Profile & Vertical Menu UX
 * Card-free centered avatar hero with concentric rings + spacious vertical navigation rows.
 * Supports Edit Profile (Firestore users/{uid}), Delivery Address picker, Order History,
 * Service Tickets, Notifications & Alerts preferences, Guest CTA, and Sign Out.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { colors } from '../theme/colors';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { useTheme } from '../context/ThemeContext';
import { DeliveryAddress } from '../types';
import {
  getEmptyAddress,
  getSavedDeliveryAddress,
  saveDeliveryAddress,
} from '../services/osmService';
import { AddressPickerModal } from '../components/AddressPickerModal';

interface ProfileScreenProps {
  navigation: any;
}

interface NotificationPrefs {
  pushOrders: boolean;
  smsUpdates: boolean;
  emailReceipts: boolean;
}

const NOTIF_PREFS_KEY = '@califnco_notif_prefs_v1';
const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  pushOrders: true,
  smsUpdates: true,
  emailReceipts: true,
};

const DISPLAY_FONT = Platform.select({
  web: 'Montserrat, sans-serif',
  default: undefined,
});

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser } = useAuth();
  const { showConfirm, showWarning, showSuccess, showError } = useModal();
  const { isDark, tokens, toggleTheme } = useTheme();

  const isApprovedDealer = user?.role === 'dealer' && user?.isApproved;
  const isPendingDealer = user?.role === 'dealer' && !user?.isApproved;
  const isDealer = user?.role === 'dealer';

  // Edit Profile modal state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editGst, setEditGst] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const savingProfileRef = useRef(false);

  // Delivery Address state
  const [savedAddress, setSavedAddress] = useState<DeliveryAddress | null>(null);
  const [addressModalVisible, setAddressModalVisible] = useState(false);

  // Notifications & Alerts modal state
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIF_PREFS);

  // Hydrate saved delivery address & notification preferences
  useEffect(() => {
    let active = true;

    getSavedDeliveryAddress().then((addr) => {
      if (active && addr) setSavedAddress(addr);
    });

    AsyncStorage.getItem(NOTIF_PREFS_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setNotifPrefs({
            pushOrders: parsed.pushOrders !== false,
            smsUpdates: parsed.smsUpdates !== false,
            emailReceipts: parsed.emailReceipts !== false,
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Sync user's stored address / notification prefs from Firestore profile if available
  useEffect(() => {
    if (!user?.uid) return;
    let active = true;

    getDoc(doc(db, 'users', user.uid))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data();
        if (data?.defaultAddress?.text) {
          setSavedAddress(data.defaultAddress as DeliveryAddress);
          saveDeliveryAddress(data.defaultAddress as DeliveryAddress);
        }
        if (data?.notificationPrefs && typeof data.notificationPrefs === 'object') {
          const nextPrefs: NotificationPrefs = {
            pushOrders: data.notificationPrefs.pushOrders !== false,
            smsUpdates: data.notificationPrefs.smsUpdates !== false,
            emailReceipts: data.notificationPrefs.emailReceipts !== false,
          };
          setNotifPrefs(nextPrefs);
          AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(nextPrefs)).catch(() => {});
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user?.uid]);

  const handleOpenEditProfile = async () => {
    if (!user) {
      navigation.navigate('Login', { redirectTo: 'Profile' });
      return;
    }

    setEditName(user.name || '');
    setEditPhone(user.phone || '');
    setEditCompany('');
    setEditGst('');
    setEditModalVisible(true);

    if (isDealer) {
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          const data = snap.data();
          setEditCompany(data?.companyName || user.name || '');
          setEditGst(data?.gstNumber || '');
        }
      } catch {
        // Keep defaults
      }
    }
  };

  const handleSaveProfile = async () => {
    if (!user || savingProfileRef.current || savingProfile) return;

    const cleanName = editName.trim();
    const cleanPhone = editPhone.trim();
    if (!cleanName) {
      showWarning('Name Required', 'Please enter your full name.');
      return;
    }
    if (!cleanPhone) {
      showWarning('Phone Required', 'Please enter your contact phone number.');
      return;
    }

    savingProfileRef.current = true;
    setSavingProfile(true);
    try {
      const updates: Record<string, any> = {
        name: cleanName,
        phone: cleanPhone,
        updatedAt: new Date().toISOString(),
      };
      if (isDealer) {
        updates.companyName = editCompany.trim();
        updates.gstNumber = editGst.trim().toUpperCase();
      }

      await setDoc(doc(db, 'users', user.uid), updates, { merge: true });
      await refreshUser();
      setEditModalVisible(false);
      showSuccess('Profile Updated', 'Your account details have been saved.');
    } catch (err: any) {
      showError('Update Failed', err?.message || 'Unable to save profile changes right now.');
    } finally {
      savingProfileRef.current = false;
      setSavingProfile(false);
    }
  };

  const handleSelectAddress = async (addr: DeliveryAddress) => {
    setSavedAddress(addr);
    await saveDeliveryAddress(addr);
    if (user?.uid) {
      setDoc(
        doc(db, 'users', user.uid),
        { defaultAddress: addr, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch(() => {});
    }
    showSuccess('Address Saved', 'Your default delivery address has been updated.');
  };

  const handleToggleNotif = (key: keyof NotificationPrefs, value: boolean) => {
    const nextPrefs = { ...notifPrefs, [key]: value };
    setNotifPrefs(nextPrefs);
    AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(nextPrefs)).catch(() => {});
    if (user?.uid) {
      setDoc(
        doc(db, 'users', user.uid),
        { notificationPrefs: nextPrefs, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch(() => {});
    }
  };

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

  const canGoBack = typeof navigation.canGoBack === 'function' && navigation.canGoBack();

  const statusConfig = isApprovedDealer
    ? { dot: colors.secondary, text: 'Verified Wholesale Dealer', textColor: colors.secondaryDark }
    : isPendingDealer
      ? { dot: colors.warning, text: 'Verification Pending', textColor: colors.pendingBadge }
      : { dot: colors.primary, text: 'Active Account', textColor: colors.primary };

  const activeAlertCount = [
    notifPrefs.pushOrders,
    notifPrefs.smsUpdates,
    notifPrefs.emailReceipts,
  ].filter(Boolean).length;

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 14), backgroundColor: tokens.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Minimal Top Header */}
      <View style={styles.topHeader}>
        {canGoBack ? (
          <TouchableOpacity
            style={[styles.headerBackBtn, { backgroundColor: tokens.card, borderColor: tokens.border }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chevron-back" size={22} color={tokens.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSpacer} />
        )}

        <Text style={[styles.topHeaderTitle, { color: tokens.text }]}>Profile</Text>

        <TouchableOpacity
          style={[styles.headerBackBtn, { backgroundColor: tokens.card, borderColor: tokens.border }]}
          onPress={toggleTheme}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={19}
            color={tokens.primary}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Centered Avatar Hero (No Boxed Card) */}
        <View style={styles.heroSection}>
          <View style={styles.avatarRingOuter}>
            <View style={styles.avatarRingInner}>
              <View style={[styles.avatarCircle, { backgroundColor: tokens.card, borderColor: tokens.primary }]}>
                {user ? (
                  <Text style={[styles.avatarInitial, { color: tokens.primary }]}>
                    {(user.name || 'U').charAt(0).toUpperCase()}
                  </Text>
                ) : (
                  <Ionicons name="person-outline" size={34} color={tokens.primary} />
                )}
              </View>
            </View>
          </View>

          {user ? (
            <>
              <Text style={[styles.heroName, { color: tokens.text }]}>{user.name || 'Califnco Customer'}</Text>

              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: statusConfig.dot }]} />
                <Text style={[styles.statusText, { color: statusConfig.textColor }]}>
                  {statusConfig.text}
                </Text>
              </View>

              <Text style={[styles.heroSubtext, { color: tokens.textSecondary }]} numberOfLines={1}>
                {user.email}
                {user.phone ? `  •  ${user.phone}` : ''}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.heroName, { color: tokens.text }]}>Guest Shopper</Text>
              <Text style={[styles.guestHint, { color: tokens.textSecondary }]}>
                Sign in to track orders, save addresses &amp; book service
              </Text>
              <TouchableOpacity
                style={[styles.guestCtaBtn, { backgroundColor: tokens.primary }]}
                onPress={() => navigation.navigate('Login', { redirectTo: 'Profile' })}
                activeOpacity={0.75}
              >
                <Text style={styles.guestCtaText}>Sign In / Create Account</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Clean Soft-Surface Vertical Menu Rows */}
        <View style={[styles.menuSurface, { backgroundColor: tokens.card, borderColor: tokens.border }]}>
          {/* 1. Edit Profile */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: tokens.border }]}
            onPress={handleOpenEditProfile}
            activeOpacity={0.75}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: tokens.iconBg }]}>
              <Ionicons name="person-circle-outline" size={21} color={tokens.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: tokens.text }]}>Edit Profile</Text>
              <Text style={[styles.menuMeta, { color: tokens.textSecondary }]} numberOfLines={1}>
                {user
                  ? isDealer
                    ? 'Name, phone, company & GST'
                    : 'Update name & phone number'
                  : 'Sign in to manage profile details'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={tokens.textMuted} />
          </TouchableOpacity>

          {/* 2. Delivery Address */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: tokens.border }]}
            onPress={() => setAddressModalVisible(true)}
            activeOpacity={0.75}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: tokens.iconBg }]}>
              <Ionicons name="location-outline" size={21} color={tokens.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: tokens.text }]}>Delivery Address</Text>
              <Text style={[styles.menuMeta, { color: tokens.textSecondary }]} numberOfLines={1}>
                {savedAddress?.text
                  ? savedAddress.text
                  : 'Set your default delivery location & pin'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={tokens.textMuted} />
          </TouchableOpacity>

          {/* 3. Order History */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: tokens.border }]}
            onPress={() => navigation.navigate('Orders')}
            activeOpacity={0.75}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: tokens.iconBg }]}>
              <Ionicons name="cube-outline" size={21} color={tokens.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: tokens.text }]}>Order History</Text>
              <Text style={[styles.menuMeta, { color: tokens.textSecondary }]} numberOfLines={1}>
                Live tracking, receipts &amp; product reviews
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={tokens.textMuted} />
          </TouchableOpacity>

          {/* 4. Service Tickets */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: tokens.border }]}
            onPress={() => navigation.navigate('Service')}
            activeOpacity={0.75}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: tokens.iconBg }]}>
              <Ionicons name="construct-outline" size={21} color={tokens.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: tokens.text }]}>Service Tickets</Text>
              <Text style={[styles.menuMeta, { color: tokens.textSecondary }]} numberOfLines={1}>
                Book technician visits &amp; view ticket status
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={tokens.textMuted} />
          </TouchableOpacity>

          {/* 5. Notifications & Alerts */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: tokens.border }]}
            onPress={() => setNotifModalVisible(true)}
            activeOpacity={0.75}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: tokens.iconBg }]}>
              <Ionicons name="notifications-outline" size={21} color={tokens.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: tokens.text }]}>Notifications &amp; Alerts</Text>
              <Text style={[styles.menuMeta, { color: tokens.textSecondary }]} numberOfLines={1}>
                {activeAlertCount} of 3 alert channels enabled
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={tokens.textMuted} />
          </TouchableOpacity>

          {/* 6. Appearance (Light / Dark Mode Toggle) */}
          <View style={[styles.menuRow, !user && styles.menuRowLast, { borderBottomColor: tokens.border }]}>
            <View style={[styles.menuIconWrap, { backgroundColor: tokens.iconBg }]}>
              <Ionicons
                name={isDark ? 'moon-outline' : 'sunny-outline'}
                size={21}
                color={tokens.primary}
              />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: tokens.text }]}>Dark Mode</Text>
              <Text style={[styles.menuMeta, { color: tokens.textSecondary }]} numberOfLines={1}>
                {isDark ? 'Dark theme enabled' : 'Light theme enabled'}
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: '#CBD5E1', true: 'rgba(56, 189, 248, 0.45)' }}
              thumbColor={isDark ? tokens.primary : '#FFFFFF'}
              accessibilityLabel="Toggle Light or Dark Mode"
            />
          </View>

          {/* 7. Sign Out */}
          {user && (
            <TouchableOpacity
              style={[styles.menuRow, styles.menuRowLast, styles.signOutRow]}
              onPress={handleSignOut}
              activeOpacity={0.75}
            >
              <View style={[styles.menuIconWrap, styles.signOutIconWrap]}>
                <Ionicons name="log-out-outline" size={20} color={colors.danger} />
              </View>
              <View style={styles.menuTextCol}>
                <Text style={styles.signOutLabel}>Sign Out</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#FCA5A5" />
            </TouchableOpacity>
          )}

          {/* Subtle Support Footer */}
          <View style={styles.supportFooter}>
            <Text style={[styles.supportFooterText, { color: tokens.textMuted }]}>
              Califnco Support • 1800-425-92837 • care@califnco.com
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          if (!savingProfile) setEditModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[
            styles.modalBackdrop,
            {
              paddingTop: Math.max(insets.top, 24),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={[styles.modalCard, { backgroundColor: tokens.card, borderColor: tokens.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: tokens.text }]}>Edit Profile</Text>
              <TouchableOpacity
                onPress={() => {
                  if (!savingProfile) setEditModalVisible(false);
                }}
                style={[styles.modalCloseBtn, { backgroundColor: tokens.cardSubtle }]}
                activeOpacity={0.75}
                disabled={savingProfile}
              >
                <Ionicons name="close" size={18} color={tokens.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: tokens.text }]}>
                {isDealer ? 'Contact / Account Name' : 'Full Name'}
              </Text>
              <TextInput
                style={[styles.fieldInput, { backgroundColor: tokens.bg, borderColor: tokens.border, color: tokens.text }]}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter your name"
                placeholderTextColor={tokens.textMuted}
                editable={!savingProfile}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: tokens.text }]}>Phone Number</Text>
              <TextInput
                style={[styles.fieldInput, { backgroundColor: tokens.bg, borderColor: tokens.border, color: tokens.text }]}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="+91 XXXXX XXXXX"
                placeholderTextColor={tokens.textMuted}
                keyboardType="phone-pad"
                editable={!savingProfile}
              />
            </View>

            {isDealer && (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: tokens.text }]}>Company / Business Name</Text>
                  <TextInput
                    style={[styles.fieldInput, { backgroundColor: tokens.bg, borderColor: tokens.border, color: tokens.text }]}
                    value={editCompany}
                    onChangeText={setEditCompany}
                    placeholder="Business name"
                    placeholderTextColor={tokens.textMuted}
                    editable={!savingProfile}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: tokens.text }]}>GSTIN (Optional)</Text>
                  <TextInput
                    style={[styles.fieldInput, { backgroundColor: tokens.bg, borderColor: tokens.border, color: tokens.text }]}
                    value={editGst}
                    onChangeText={setEditGst}
                    placeholder="e.g. 33AAAAA0000A1Z5"
                    placeholderTextColor={tokens.textMuted}
                    autoCapitalize="characters"
                    editable={!savingProfile}
                  />
                </View>
              </>
            )}

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: tokens.primary }, savingProfile && styles.saveBtnDisabled]}
              onPress={handleSaveProfile}
              disabled={savingProfile}
              activeOpacity={0.75}
            >
              {savingProfile ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delivery Address Picker Modal */}
      <AddressPickerModal
        visible={addressModalVisible}
        initialAddress={savedAddress || getEmptyAddress()}
        onSelectAddress={handleSelectAddress}
        onClose={() => setAddressModalVisible(false)}
      />

      {/* Notifications & Alerts Modal */}
      <Modal
        visible={notifModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setNotifModalVisible(false)}
      >
        <View
          style={[
            styles.modalBackdrop,
            {
              paddingTop: Math.max(insets.top, 24),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={[styles.modalCard, { backgroundColor: tokens.card, borderColor: tokens.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: tokens.text }]}>Notifications &amp; Alerts</Text>
              <TouchableOpacity
                onPress={() => setNotifModalVisible(false)}
                style={[styles.modalCloseBtn, { backgroundColor: tokens.cardSubtle }]}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={18} color={tokens.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.prefRow, { borderBottomColor: tokens.border }]}>
              <View style={styles.prefTextCol}>
                <Text style={[styles.prefTitle, { color: tokens.text }]}>Push Order Alerts</Text>
                <Text style={[styles.prefSubtitle, { color: tokens.textSecondary }]}>
                  Instant device alerts when order or service status changes
                </Text>
              </View>
              <Switch
                value={notifPrefs.pushOrders}
                onValueChange={(val) => handleToggleNotif('pushOrders', val)}
                trackColor={{ false: '#CBD5E1', true: '#BAE6FD' }}
                thumbColor={notifPrefs.pushOrders ? tokens.primary : '#F8FAFC'}
              />
            </View>

            <View style={[styles.prefRow, { borderBottomColor: tokens.border }]}>
              <View style={styles.prefTextCol}>
                <Text style={[styles.prefTitle, { color: tokens.text }]}>SMS Delivery &amp; Service Updates</Text>
                <Text style={[styles.prefSubtitle, { color: tokens.textSecondary }]}>
                  Receive dispatch and technician visit SMS on your phone
                </Text>
              </View>
              <Switch
                value={notifPrefs.smsUpdates}
                onValueChange={(val) => handleToggleNotif('smsUpdates', val)}
                trackColor={{ false: '#CBD5E1', true: '#BAE6FD' }}
                thumbColor={notifPrefs.smsUpdates ? tokens.primary : '#F8FAFC'}
              />
            </View>

            <View style={[styles.prefRow, styles.prefRowLast]}>
              <View style={styles.prefTextCol}>
                <Text style={[styles.prefTitle, { color: tokens.text }]}>Email Order Receipts</Text>
                <Text style={[styles.prefSubtitle, { color: tokens.textSecondary }]}>
                  Get itemized order confirmations sent to your email
                </Text>
              </View>
              <Switch
                value={notifPrefs.emailReceipts}
                onValueChange={(val) => handleToggleNotif('emailReceipts', val)}
                trackColor={{ false: '#CBD5E1', true: '#BAE6FD' }}
                thumbColor={notifPrefs.emailReceipts ? tokens.primary : '#F8FAFC'}
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: tokens.primary }]}
              onPress={() => setNotifModalVisible(false)}
              activeOpacity={0.75}
            >
              <Text style={styles.saveBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  topHeaderTitle: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    letterSpacing: 0.2,
  },
  scrollContent: {
    flexGrow: 1,
  },

  // Centered Avatar Hero (No Boxed Card)
  heroSection: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 26,
  },
  avatarRingOuter: {
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: 'rgba(2, 132, 199, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(2, 132, 199, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarRingInner: {
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: 'rgba(2, 132, 199, 0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(2, 132, 199, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarInitial: {
    fontSize: 30,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.primary,
  },
  heroName: {
    fontSize: 21,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
  },
  heroSubtext: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  guestHint: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 2,
    marginBottom: 16,
    maxWidth: 290,
  },
  guestCtaBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  guestCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
  },

  // Soft-Surface Vertical Menu
  menuSurface: {
    flex: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 18,
    paddingBottom: 30,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 14,
  },
  menuRowLast: {
    borderBottomWidth: 0,
  },
  menuIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F0F9FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuTextCol: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
  },
  menuMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  signOutRow: {
    marginTop: 6,
  },
  signOutIconWrap: {
    backgroundColor: '#FEF2F2',
  },
  signOutLabel: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: DISPLAY_FONT,
    color: colors.danger,
  },
  supportFooter: {
    marginTop: 20,
    alignItems: 'center',
  },
  supportFooterText: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
  },

  // Modals (Edit Profile & Notifications)
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: DISPLAY_FONT,
    color: colors.textPrimary,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  fieldInput: {
    height: 46,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.textPrimary,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnDisabled: {
    opacity: 0.7,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  prefRowLast: {
    borderBottomWidth: 0,
    marginBottom: 8,
  },
  prefTextCol: {
    flex: 1,
  },
  prefTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  prefSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
});

export default ProfileScreen;
