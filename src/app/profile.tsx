import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useFocusEffect } from 'expo-router';

import { BottomNavBar } from '@/components/BottomNavBar';
import { CustomButton } from '@/components/CustomButton';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import {
  getUserProfile,
  isValidPhoneNumber,
  logoutUser,
  upsertUserPhone,
} from '@/services/authService';
import { getAcceptedRequests, getMyRequests } from '@/services/requestService';
import { showAlert } from '@/utils/alert';

const getInitials = (name?: string | null): string => {
  const clean = (name || 'NM').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

export default function ProfileScreen() {
  const { user, loading } = useAuth();
  const { colors } = useNeedMateTheme();

  const [phone, setPhone] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [myCount, setMyCount] = useState(0);
  const [acceptedCount, setAcceptedCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (loading || !user) return;
      let active = true;

      const loadProfile = async () => {
        const [profile, myReqs, acceptedReqs] = await Promise.all([
          getUserProfile(user.uid).catch(() => null),
          getMyRequests(user.uid).catch(() => []),
          getAcceptedRequests(user.uid).catch(() => []),
        ]);
        if (!active) return;
        setPhone(profile?.phone?.trim() || '');
        setMyCount(myReqs.length);
        setAcceptedCount(acceptedReqs.length);
      };

      void loadProfile();
      return () => {
        active = false;
      };
    }, [loading, user])
  );

  if (!loading && !user) {
    return <Redirect href="/" />;
  }

  const handleSavePhone = async () => {
    if (!user) return;
    const trimmed = phone.trim();
    if (!isValidPhoneNumber(trimmed)) {
      showAlert(
        'Invalid Phone Number',
        'Please enter a valid phone number (7 to 15 digits).'
      );
      return;
    }

    try {
      setSavingPhone(true);
      await upsertUserPhone(
        user.uid,
        user.displayName || user.email || 'NeedMate User',
        user.email || '',
        trimmed
      );
      setPhone(trimmed);
      setEditingPhone(false);
      showAlert('Saved', 'Your phone number has been updated.');
    } catch (error: any) {
      showAlert(
        'Save Failed',
        error?.message || 'Unable to update your phone number.'
      );
    } finally {
      setSavingPhone(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      router.replace('/');
    } catch (error: any) {
      showAlert('Logout Failed', error?.message || 'Unable to logout.');
    }
  };

  const displayName = user?.displayName || 'NeedMate User';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Settings / Phone Quick Action */}
        <View style={styles.topHeader}>
          <TouchableOpacity
            onPress={() => setEditingPhone((prev) => !prev)}
            style={styles.settingsBtn}
            accessibilityLabel="Edit contact phone"
          >
            <Ionicons
              name="settings-outline"
              size={24}
              color={colors.textPrimary}
            />
          </TouchableOpacity>
        </View>

        {/* Centered Profile Header */}
        <View style={styles.profileHeader}>
          <View
            style={[
              styles.avatarCircle,
              {
                backgroundColor: colors.secondarySoft,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.avatarText, { color: colors.secondary }]}>
              {getInitials(displayName)}
            </Text>
          </View>
          <Text style={[styles.userName, { color: colors.textPrimary }]}>
            {displayName}
          </Text>
          <Text style={[styles.userEmail, { color: colors.textSecondary }]}>
            {user?.email || ''}
          </Text>
          <View style={styles.phoneBadgeRow}>
            <Ionicons
              name="call-outline"
              size={14}
              color={colors.primary}
            />
            <Text style={[styles.userPhone, { color: colors.textSecondary }]}>
              {phone || 'Phone number not added'}
            </Text>
          </View>
        </View>

        {/* Inline Phone Edit */}
        {editingPhone && (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.phoneEditWrap}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                Update Phone Number
              </Text>
              <TextInput
                style={[
                  styles.phoneInput,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="e.g. +94771234567"
                placeholderTextColor={colors.textSecondary}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
              <View style={styles.phoneBtns}>
                <TouchableOpacity
                  style={[
                    styles.cancelPill,
                    { backgroundColor: colors.secondarySoft },
                  ]}
                  onPress={() => setEditingPhone(false)}
                  disabled={savingPhone}
                >
                  <Text
                    style={[styles.cancelText, { color: colors.textPrimary }]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.savePill, { backgroundColor: colors.primary }]}
                  onPress={() => void handleSavePhone()}
                  disabled={savingPhone}
                >
                  {savingPhone ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Menu Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/my-requests')}
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="document-text-outline"
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.menuBody}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                My Requests
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                {myCount} request(s) created
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/accepted-requests')}
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="checkmark-done-circle-outline"
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.menuBody}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                Accepted Requests
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                {acceptedCount} request(s) accepted
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setEditingPhone(true)}
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons name="call-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.menuBody}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                Contact Phone Number
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                {phone || 'Tap to add your phone number'}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              showAlert(
                'Notifications',
                'Real-time updates are active for your accepted requests and chat messages.'
              )
            }
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.menuBody}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                Notifications
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                Request &amp; chat alerts
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              showAlert(
                'Help & Support',
                'Create or accept community help requests, pick exact locations on Google Maps, and coordinate safely via private Contact Details & Chat.'
              )
            }
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="help-circle-outline"
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.menuBody}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                Help &amp; Support
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                How NeedMate works
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              showAlert(
                'About NeedMate',
                'NeedMate v1.0.0 — Helping Hands, Stronger Communities.'
              )
            }
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.menuBody}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                About NeedMate
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                Version 1.0.0
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.logoutWrap}>
          <CustomButton
            title="Logout"
            onPress={() => void handleLogout()}
            variant="secondary"
            style={styles.logoutBtn}
          />
        </View>
      </ScrollView>

      <BottomNavBar activeTab="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  topHeader: {
    paddingTop: 52,
    paddingHorizontal: 20,
    alignItems: 'flex-end',
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileHeader: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 28,
    fontWeight: '800',
  },
  userName: {
    fontSize: 22,
    fontWeight: '800',
  },
  userEmail: {
    fontSize: 13,
    marginTop: 3,
  },
  phoneBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  userPhone: {
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    marginHorizontal: 20,
    marginTop: 12,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBody: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  menuSub: {
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
  },
  phoneEditWrap: {
    paddingVertical: 14,
  },
  phoneInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginTop: 10,
  },
  phoneBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  cancelPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontWeight: '700',
  },
  savePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  logoutWrap: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  logoutBtn: {
    borderRadius: 28,
  },
});
