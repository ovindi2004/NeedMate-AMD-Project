import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, router, useFocusEffect } from 'expo-router';

import { BottomNavBar } from '@/components/BottomNavBar';
import { CustomButton } from '@/components/CustomButton';
import { CustomInput } from '@/components/CustomInput';
import { TabSwipeContainer } from '@/components/TabSwipeContainer';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import {
  changeUserPassword,
  getUserProfile,
  isValidPhoneNumber,
  logoutUser,
  updateUserProfilePhoto,
  upsertUserPhone,
} from '@/services/authService';
import { uploadImageToCloudinary } from '@/services/contactChatService';
import { getAcceptedRequests, getMyRequests } from '@/services/requestService';
import { showAlert, showConfirm } from '@/utils/alert';

export default function ProfileScreen() {
  const { user, loading, profilePhotoUrl, setProfilePhotoUrl, refreshUser } =
    useAuth();
  const { colors } = useNeedMateTheme();

  const [phone, setPhone] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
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

  const handlePickProfilePhoto = async () => {
    if (!user || uploadingPhoto) return;

    try {
      if (Platform.OS !== 'web') {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          if (permission.canAskAgain === false) {
            showConfirm(
              'Gallery Permission Required',
              'Please allow photo library access in your device settings to update your profile photo.',
              () => void Linking.openSettings(),
              'Open Settings'
            );
          } else {
            showAlert(
              'Permission Needed',
              'Please allow photo library access to choose a profile photo.'
            );
          }
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        return;
      }

      setUploadingPhoto(true);
      const uploadedUrl = await uploadImageToCloudinary(
        result.assets[0].uri,
        'needmate/profiles'
      );
      await updateUserProfilePhoto(
        user.uid,
        displayName,
        user.email || '',
        uploadedUrl
      );
      setProfilePhotoUrl(uploadedUrl);
      await refreshUser();
      showAlert('Profile Updated', 'Your profile photo has been updated.');
    } catch (error: any) {
      showAlert(
        'Upload Failed',
        error?.message || 'Unable to update your profile photo.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleChangePassword = async () => {
    if (savingPassword) return;

    if (!currentPassword.trim() || !newPassword || !confirmPassword) {
      showAlert(
        'Missing Fields',
        'Please fill in your current password, new password, and confirm password.'
      );
      return;
    }

    if (newPassword.length < 6) {
      showAlert(
        'Password Too Short',
        'New password must be at least 6 characters long.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      showAlert(
        'Passwords Do Not Match',
        'New password and confirm password must match.'
      );
      return;
    }

    try {
      setSavingPassword(true);
      await changeUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setChangingPassword(false);
      showAlert(
        'Password Updated',
        'Your password has been changed successfully.'
      );
    } catch (error: any) {
      showAlert(
        'Password Update Failed',
        error?.message || 'Unable to change your password.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TabSwipeContainer activeTab="profile">
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
        {/* Top Bar: My Profile + Settings */}
        <View style={styles.topHeader}>
          <View style={styles.topHeaderSpacer} />
          <Text style={[styles.topHeaderTitle, { color: colors.textPrimary }]}>
            My Profile
          </Text>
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
          <TouchableOpacity
            onPress={() => void handlePickProfilePhoto()}
            disabled={uploadingPhoto}
            activeOpacity={0.8}
            style={styles.avatarTapWrap}
            accessibilityLabel="Change profile photo"
          >
            <UserAvatar
              name={displayName}
              photoUrl={profilePhotoUrl}
              size={88}
              backgroundColor={colors.secondarySoft}
              textColor={colors.secondary}
              borderColor={colors.border}
              borderWidth={2}
            />
            <View
              style={[
                styles.avatarCameraBadge,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.surface,
                },
              ]}
            >
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="camera" size={14} color="#FFFFFF" />
              )}
            </View>
          </TouchableOpacity>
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
            onPress={() => setChangingPassword((prev) => !prev)}
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.menuBody}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>
                Change Password
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                Update your account password
              </Text>
            </View>
            <Ionicons
              name={changingPassword ? 'chevron-down' : 'chevron-forward'}
              size={18}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {changingPassword && (
            <>
              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />
              <View style={styles.passwordFormWrap}>
                <CustomInput
                  label="Current Password"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  isPassword
                  autoCapitalize="none"
                />
                <CustomInput
                  label="New Password"
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  isPassword
                  autoCapitalize="none"
                />
                <CustomInput
                  label="Confirm New Password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  isPassword
                  autoCapitalize="none"
                />
                <View style={styles.phoneBtns}>
                  <TouchableOpacity
                    style={[
                      styles.cancelPill,
                      { backgroundColor: colors.surfaceMuted },
                    ]}
                    onPress={() => {
                      setChangingPassword(false);
                      setCurrentPassword('');
                      setNewPassword('');
                      setConfirmPassword('');
                    }}
                    disabled={savingPassword}
                  >
                    <Text
                      style={[styles.cancelText, { color: colors.textSecondary }]}
                    >
                      Cancel
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.savePill,
                      { backgroundColor: colors.primary },
                    ]}
                    onPress={() => void handleChangePassword()}
                    disabled={savingPassword}
                  >
                    {savingPassword ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveText}>Update Password</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/notifications')}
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
      </TabSwipeContainer>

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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topHeaderSpacer: {
    width: 40,
  },
  topHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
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
  avatarTapWrap: {
    position: 'relative',
    marginBottom: 12,
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passwordFormWrap: {
    paddingVertical: 14,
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
