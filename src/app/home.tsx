import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useFocusEffect } from 'expo-router';

import { BottomNavBar } from '@/components/BottomNavBar';
import { TabSwipeContainer } from '@/components/TabSwipeContainer';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import {
  getUserProfile,
  isValidPhoneNumber,
  upsertUserPhone,
} from '@/services/authService';
import { getAcceptedRequests, getMyRequests } from '@/services/requestService';
import { showAlert } from '@/utils/alert';

export default function HomeScreen() {
  const { user, loading, profilePhotoUrl } = useAuth();
  const { unreadCount } = useNotifications();
  const { colors } = useNeedMateTheme();

  const [missingPhone, setMissingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);
  const [myCount, setMyCount] = useState(0);
  const [acceptedCount, setAcceptedCount] = useState(0);
  const [activeUpdatesCount, setActiveUpdatesCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (loading || !user) return;

      let active = true;
      const loadDashboard = async () => {
        try {
          const [profile, myReqs, acceptedReqs] = await Promise.all([
            getUserProfile(user.uid).catch(() => null),
            getMyRequests(user.uid).catch(() => []),
            getAcceptedRequests(user.uid).catch(() => []),
          ]);
          if (!active) return;
          setMissingPhone(!profile?.phone?.trim());
          setMyCount(myReqs.length);
          setAcceptedCount(acceptedReqs.length);
          const inProgress =
            myReqs.filter((r) => r.status === 'ACCEPTED').length +
            acceptedReqs.filter((r) => r.status === 'ACCEPTED').length;
          setActiveUpdatesCount(inProgress);
        } catch {
          // Keep dashboard usable even if background stats fail.
        }
      };

      void loadDashboard();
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
    const trimmed = phoneInput.trim();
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
      setMissingPhone(false);
      setPhoneInput('');
      showAlert('Saved', 'Your contact phone number has been saved.');
    } catch (error: any) {
      showAlert(
        'Save Failed',
        error?.message || 'Unable to save your phone number.'
      );
    } finally {
      setSavingPhone(false);
    }
  };

  const handleNotificationPress = () => {
    router.push('/notifications');
  };

  const displayName = user?.displayName || 'Friend';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TabSwipeContainer activeTab="home">
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
        {/* Purple Gradient Header */}
        <LinearGradient
          colors={[colors.headerGradientStart, colors.headerGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerContainer}
        >
          <View style={styles.headerTopRow}>
            <TouchableOpacity
              style={styles.userRow}
              onPress={() => router.push('/profile')}
              activeOpacity={0.8}
            >
              <UserAvatar
                name={displayName}
                photoUrl={profilePhotoUrl}
                size={46}
                backgroundColor={colors.accent}
                textColor="#FFFFFF"
                borderColor="rgba(255,255,255,0.4)"
                borderWidth={2}
              />
              <View style={styles.greetingCol}>
                <Text style={styles.greetingName} numberOfLines={1}>
                  Hello, {displayName}! 👋
                </Text>
                <Text style={styles.headerSubtitle}>
                  Let&apos;s help our community together.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bellButton}
              onPress={handleNotificationPress}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
              {unreadCount > 0 && (
                <View
                  style={[styles.bellBadge, { backgroundColor: colors.accent }]}
                >
                  <Text style={styles.bellBadgeText}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Two Gradient Stat Cards inside Header (matches reference) */}
          <View style={styles.headerStatsRow}>
            <TouchableOpacity
              style={styles.headerStatShadow}
              onPress={() => router.push('/my-requests')}
              activeOpacity={0.88}
            >
              <LinearGradient
                colors={[colors.primaryLight, colors.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.headerStatCard}
              >
                <Ionicons name="paper-plane" size={22} color="#FFFFFF" />
                <Text style={styles.headerStatLabel}>My Requests</Text>
                <Text style={styles.headerStatNumber}>{myCount}</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.headerStatShadow}
              onPress={() => router.push('/accepted-requests')}
              activeOpacity={0.88}
            >
              <LinearGradient
                colors={[colors.accentLight, colors.accent]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.headerStatCard}
              >
                <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
                <Text style={styles.headerStatLabel}>Accepted</Text>
                <Text style={styles.headerStatNumber}>{acceptedCount}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Search Pill */}
        <TouchableOpacity
          style={[
            styles.searchPill,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
          onPress={() => router.push('/available-requests')}
          activeOpacity={0.85}
        >
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <Text style={[styles.searchPlaceholder, { color: colors.textSecondary }]}>
            Search for help...
          </Text>
        </TouchableOpacity>

        {/* Purple Gradient Promo Banner */}
        <LinearGradient
          colors={[colors.headerGradientStart, colors.headerGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.promoHeroCard}
        >
          <View style={styles.promoHeroTextCol}>
            <Text style={styles.promoHeroTitle}>Need Help?</Text>
            <Text style={styles.promoHeroSubtitle}>
              You&apos;re not alone! Post a request and connect nearby.
            </Text>
            <TouchableOpacity
              style={styles.promoHeroCta}
              onPress={() => router.push('/create-request')}
              activeOpacity={0.88}
            >
              <Text style={styles.promoHeroCtaText}>Create Request →</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.promoHeroIconWrap}>
            <FontAwesome5 name="hands-helping" size={34} color={colors.accentLight} />
          </View>
        </LinearGradient>

        {missingPhone && (
          <View
            style={[
              styles.phoneCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.phoneTitleRow}>
              <Ionicons name="call-outline" size={18} color={colors.primary} />
              <Text
                style={[styles.phoneCardTitle, { color: colors.textPrimary }]}
              >
                Add Your Contact Phone Number
              </Text>
            </View>
            <Text
              style={[styles.phoneCardSubtitle, { color: colors.textSecondary }]}
            >
              Shared privately only with the owner or helper of an accepted
              request.
            </Text>
            <View style={styles.phoneInputRow}>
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
                value={phoneInput}
                onChangeText={setPhoneInput}
                keyboardType="phone-pad"
              />
              <TouchableOpacity
                style={[
                  styles.phoneSaveButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={() => void handleSavePhone()}
                disabled={savingPhone}
              >
                {savingPhone ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.phoneSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Quick Actions Header */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Quick Actions
          </Text>
          <TouchableOpacity
            style={styles.seeAllBtn}
            onPress={() => router.push('/available-requests')}
          >
            <Text style={[styles.seeAllText, { color: colors.primary }]}>
              Explore All
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.primary}
            />
          </TouchableOpacity>
        </View>

        {/* 2-Column Quick Action Cards */}
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={[
              styles.statCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.push('/create-request')}
            activeOpacity={0.85}
          >
            <View style={[styles.actionBadge, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="add-circle" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.actionCardTitle, { color: colors.textPrimary }]}>
              Create Request
            </Text>
            <Text style={[styles.actionCardSub, { color: colors.textSecondary }]}>
              Ask for community help
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.statCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.push('/available-requests')}
            activeOpacity={0.85}
          >
            <View style={[styles.actionBadge, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="compass" size={24} color={colors.accent} />
            </View>
            <Text style={[styles.actionCardTitle, { color: colors.textPrimary }]}>
              Explore Feed
            </Text>
            <Text style={[styles.actionCardSub, { color: colors.textSecondary }]}>
              Lend a helping hand
            </Text>
          </TouchableOpacity>
        </View>

        {/* Community Banner Card */}
        <View
          style={[
            styles.promoBanner,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.promoTextCol}>
            <Text style={[styles.promoBrand, { color: colors.secondary }]}>
              Need<Text style={{ color: colors.accent }}>Mate</Text>
            </Text>
            <Text style={[styles.promoTitle, { color: colors.textPrimary }]}>
              A helping hand is always near!
            </Text>
            <Text style={[styles.promoSubtitle, { color: colors.textSecondary }]}>
              Active updates: {activeUpdatesCount} • Stay connected in real time.
            </Text>
          </View>
          <View
            style={[
              styles.promoIconCircle,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <FontAwesome5
              name="hands-helping"
              size={26}
              color={colors.primary}
            />
          </View>
        </View>
        </ScrollView>
      </TabSwipeContainer>

      <BottomNavBar activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  headerContainer: {
    paddingTop: 52,
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerStatsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  headerStatShadow: {
    flex: 1,
    borderRadius: 18,
    shadowColor: '#1B1336',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  headerStatCard: {
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  headerStatLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  headerStatNumber: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#3B1D7A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  searchPlaceholder: {
    fontSize: 14,
    fontWeight: '500',
  },
  promoHeroCard: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#3B1D7A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  promoHeroTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  promoHeroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  promoHeroSubtitle: {
    color: '#DDD6FE',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  promoHeroCta: {
    alignSelf: 'flex-start',
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  promoHeroCtaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  promoHeroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  actionCardSub: {
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  userRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  greetingCol: {
    flex: 1,
  },
  greetingName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: '#C8D6E5',
    fontSize: 12,
    marginTop: 2,
  },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 20,
    marginTop: -34,
  },
  quickCard: {
    flex: 1,
    borderRadius: 22,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5,
  },
  quickIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 21,
  },
  phoneCard: {
    marginHorizontal: 20,
    marginTop: 18,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  phoneTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phoneCardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  phoneCardSubtitle: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  phoneInputRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  phoneInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  phoneSaveButton: {
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  phoneSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 20,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  statNumber: {
    fontSize: 26,
    fontWeight: '800',
  },
  promoBanner: {
    marginHorizontal: 20,
    marginTop: 18,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  promoTextCol: {
    flex: 1,
  },
  promoBrand: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 2,
  },
  promoTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  promoSubtitle: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  promoIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
