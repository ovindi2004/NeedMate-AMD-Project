import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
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
import { collection, onSnapshot, query, where } from 'firebase/firestore';

import { BottomNavBar } from '@/components/BottomNavBar';
import { RequestCard } from '@/components/RequestCard';
import { TabSwipeContainer } from '@/components/TabSwipeContainer';
import { UserAvatar } from '@/components/UserAvatar';
import { REQUEST_CATEGORIES } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { db } from '@/firebase/config';
import { useNeedMateTheme } from '@/hooks/use-theme';
import {
  acceptRequest,
  getAcceptedRequests,
  getMyRequests,
} from '@/services/requestService';
import { getHelpRequestsViaRest } from '@/services/restApiService';
import type { HelpRequest } from '@/types/request';
import { showAlert, showConfirm } from '@/utils/alert';

const getInitials = (name?: string | null): string => {
  const clean = (name || 'NM').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

const sortByCreatedAtDesc = (items: HelpRequest[]): HelpRequest[] =>
  [...items].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );

export default function AvailableRequestsScreen() {
  const { user, loading: authLoading, profilePhotoUrl } = useAuth();
  const { unreadCount } = useNotifications();
  const { colors, isDark } = useNeedMateTheme();

  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [activeUpdatesCount, setActiveUpdatesCount] = useState(0);

  const loadRequestsViaRest = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setError(null);
      const [allRequests, myReqs, acceptedReqs] = await Promise.all([
        getHelpRequestsViaRest(),
        getMyRequests(user.uid).catch(() => []),
        getAcceptedRequests(user.uid).catch(() => []),
      ]);
      const openRequests = allRequests.filter((item) => item.status === 'OPEN');
      setRequests(sortByCreatedAtDesc(openRequests));
      const inProgress =
        myReqs.filter((r) => r.status === 'ACCEPTED').length +
        acceptedReqs.filter((r) => r.status === 'ACCEPTED').length;
      setActiveUpdatesCount(inProgress);
    } catch (err: any) {
      const message = err?.message || 'Failed to load requests.';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  // Real-time Firestore listener for open feed requests
  useEffect(() => {
    if (authLoading || !user) {
      return;
    }

    const q = query(
      collection(db, 'helpRequests'),
      where('status', '==', 'OPEN')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        })) as HelpRequest[];
        setRequests(sortByCreatedAtDesc(items));
        setError(null);
        setLoading(false);
      },
      () => {
        // Fall back to REST API if snapshot fails
        void loadRequestsViaRest();
      }
    );

    return unsubscribe;
  }, [authLoading, loadRequestsViaRest, user]);

  useFocusEffect(
    useCallback(() => {
      if (!authLoading && user) {
        void loadRequestsViaRest();
      } else if (!authLoading) {
        setLoading(false);
      }
    }, [authLoading, loadRequestsViaRest, user])
  );

  const filteredRequests = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesCategory =
        selectedCategory === 'ALL' || item.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!queryText) return true;
      return (
        item.title.toLowerCase().includes(queryText) ||
        item.description.toLowerCase().includes(queryText) ||
        item.location.toLowerCase().includes(queryText) ||
        item.category.toLowerCase().includes(queryText) ||
        item.userName.toLowerCase().includes(queryText)
      );
    });
  }, [requests, searchQuery, selectedCategory]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void loadRequestsViaRest();
  }, [loadRequestsViaRest]);

  const handleAccept = useCallback(
    (item: HelpRequest) => {
      if (!user || !item.id) {
        showAlert('Error', 'Please login again.');
        return;
      }

      if (item.userId === user.uid) {
        showAlert('Not Allowed', 'You cannot accept your own help request.');
        return;
      }

      if (item.status !== 'OPEN') {
        showAlert('Unavailable', 'This request is no longer open.');
        return;
      }

      showConfirm(
        'Accept Help Request',
        `Do you want to help with "${item.title}"?`,
        async () => {
          try {
            setAcceptingId(item.id!);

            await acceptRequest(
              item.id!,
              user.uid,
              user.displayName || user.email || 'Helper'
            );

            await loadRequestsViaRest();

            showConfirm(
              'Request Accepted!',
              'Would you like to view the owner’s contact details and chat now?',
              () => {
                router.push({
                  pathname: '/contact-details',
                  params: { id: item.id! },
                });
              },
              'View Contact'
            );
          } catch (err: any) {
            showAlert(
              'Accept Failed',
              err?.message || 'Unable to accept this request.'
            );
          } finally {
            setAcceptingId(null);
          }
        },
        'Accept Help'
      );
    },
    [loadRequestsViaRest, user]
  );

  const handlePressPost = useCallback(
    (item: HelpRequest) => {
      if (!item.id) return;

      if (user && item.userId === user.uid) {
        if (item.status === 'OPEN') {
          router.push({
            pathname: '/edit-request',
            params: { id: item.id },
          });
        } else {
          router.push({
            pathname: '/contact-details',
            params: { id: item.id },
          });
        }
        return;
      }

      if (user && item.acceptedBy === user.uid) {
        router.push({
          pathname: '/contact-details',
          params: { id: item.id },
        });
        return;
      }

      if (item.status === 'OPEN') {
        handleAccept(item);
      }
    },
    [handleAccept, user]
  );

  const handleNotificationPress = useCallback(() => {
    router.push('/notifications');
  }, []);

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const displayName = user?.displayName || user?.email || 'NeedMate User';
  const userInitials = getInitials(displayName);

  const renderFeedHeader = () => (
    <View style={styles.feedHeaderWrapper}>
      {/* Optional Search Input */}
      {showSearch && (
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.textPrimary }]}
            placeholder="Search requests, locations, or people..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Facebook-style Create Request Composer Card */}
      <View
        style={[
          styles.composerCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: isDark ? '#000000' : '#092B4C',
          },
        ]}
      >
        <View style={styles.composerTopRow}>
          <TouchableOpacity
            onPress={() => router.push('/profile')}
            activeOpacity={0.8}
          >
            <UserAvatar
              name={user?.displayName || user?.email || 'NeedMate User'}
              photoUrl={profilePhotoUrl}
              size={40}
              backgroundColor={colors.secondary}
              textColor="#FFFFFF"
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.composerPromptPill,
              {
                backgroundColor: isDark
                  ? colors.surfaceMuted
                  : colors.background,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.push('/create-request')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.composerPromptText,
                { color: colors.textSecondary },
              ]}
              numberOfLines={1}
            >
              What help do you need today?
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[styles.composerDivider, { backgroundColor: colors.border }]}
        />

        <View style={styles.composerActionsRow}>
          <TouchableOpacity
            style={[
              styles.createRequestBtn,
              { backgroundColor: colors.primary },
            ]}
            onPress={() => router.push('/create-request')}
            activeOpacity={0.88}
          >
            <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
            <Text style={styles.createRequestBtnText}>Create Request</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryQuickBtn,
              {
                backgroundColor: colors.secondarySoft,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.push('/accepted-requests')}
            activeOpacity={0.85}
          >
            <Ionicons
              name="checkmark-done-outline"
              size={17}
              color={isDark ? colors.textPrimary : colors.secondary}
            />
            <Text
              style={[
                styles.secondaryQuickBtnText,
                { color: isDark ? colors.textPrimary : colors.secondary },
              ]}
            >
              Accepted
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Horizontal Category Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {['ALL', ...REQUEST_CATEGORIES].map((cat) => {
          const active = selectedCategory === cat;
          return (
            <TouchableOpacity
              key={cat}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setSelectedCategory(cat)}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: active ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {cat === 'ALL' ? 'All' : cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Error Banner */}
      {error && (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.dangerSoft,
              borderColor: colors.danger,
            },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text style={[styles.errorBannerText, { color: colors.danger }]}>
            {error}
          </Text>
          <TouchableOpacity onPress={handleRefresh}>
            <Text style={[styles.retryText, { color: colors.primary }]}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Feed Section Count */}
      <View style={styles.feedSectionHeader}>
        <Text style={[styles.feedSectionTitle, { color: colors.textPrimary }]}>
          Community Feed
        </Text>
        <Text style={[styles.countBadge, { color: colors.primary }]}>
          {filteredRequests.length} Open
        </Text>
      </View>
    </View>
  );

  const renderSkeleton = () => (
    <View style={styles.skeletonContainer}>
      {[0, 1, 2].map((index) => (
        <View
          key={index}
          style={[
            styles.skeletonCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.skeletonHeader}>
            <View
              style={[
                styles.skeletonAvatar,
                { backgroundColor: colors.border },
              ]}
            />
            <View style={styles.skeletonLines}>
              <View
                style={[
                  styles.skeletonLineShort,
                  { backgroundColor: colors.border },
                ]}
              />
              <View
                style={[
                  styles.skeletonLineTiny,
                  { backgroundColor: colors.border },
                ]}
              />
            </View>
          </View>
          <View
            style={[
              styles.skeletonLineFull,
              { backgroundColor: colors.border },
            ]}
          />
          <View
            style={[
              styles.skeletonLineMedium,
              { backgroundColor: colors.border },
            ]}
          />
          <View
            style={[styles.skeletonBtn, { backgroundColor: colors.border }]}
          />
        </View>
      ))}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TabSwipeContainer activeTab="explore">
        {/* Social App Header */}
      <View
        style={[
          styles.headerBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.brandRow}>
          <LinearGradient
            colors={[colors.accentLight, colors.primary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.brandBadge}
          >
            <FontAwesome5
              name="hands-helping"
              size={15}
              color="#FFFFFF"
            />
          </LinearGradient>
          <Text style={styles.brandText}>
            <Text
              style={{
                color: isDark ? colors.textPrimary : colors.secondary,
              }}
            >
              Need
            </Text>
            <Text style={{ color: colors.accent }}>Mate</Text>
          </Text>
        </View>

        <View style={styles.headerRightActions}>
          <TouchableOpacity
            onPress={() => setShowSearch((prev) => !prev)}
            style={[
              styles.headerActionCircle,
              { backgroundColor: colors.secondarySoft },
            ]}
            accessibilityLabel="Toggle search"
          >
            <Ionicons
              name={showSearch ? 'close' : 'search'}
              size={20}
              color={isDark ? colors.textPrimary : colors.secondary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleNotificationPress}
            style={[
              styles.headerActionCircle,
              { backgroundColor: colors.secondarySoft },
            ]}
            accessibilityLabel="Notifications"
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={isDark ? colors.textPrimary : colors.secondary}
            />
            {unreadCount > 0 && (
              <View
                style={[styles.bellBadge, { backgroundColor: colors.danger }]}
              >
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/profile')}
            accessibilityLabel="Open profile"
          >
            <UserAvatar
              name={user?.displayName || user?.email || 'NeedMate User'}
              photoUrl={profilePhotoUrl}
              size={38}
              backgroundColor={colors.primary}
              textColor="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
      </View>

      {authLoading || loading ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {renderFeedHeader()}
          {renderSkeleton()}
        </ScrollView>
      ) : (
        <FlatList
          data={filteredRequests}
          keyExtractor={(item, index) =>
            item.id || `${item.userId}-${item.createdAt}-${index}`
          }
          renderItem={({ item }) => (
            <RequestCard
              item={item}
              currentUserId={user?.uid}
              isAccepting={acceptingId === item.id}
              onPressPost={handlePressPost}
              onAcceptHelp={handleAccept}
            />
          )}
          ListHeaderComponent={renderFeedHeader}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="newspaper-outline"
                  size={34}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {selectedCategory === 'ALL' && !searchQuery.trim()
                  ? 'No Requests in Feed Yet'
                  : 'No Matching Requests'}
              </Text>
              <Text
                style={[
                  styles.emptyDescription,
                  { color: colors.textSecondary },
                ]}
              >
                {selectedCategory === 'ALL' && !searchQuery.trim()
                  ? 'Be the first in your community to post a help request or pull down to refresh.'
                  : 'Try another category or clear your search filter to see more requests.'}
              </Text>
              <TouchableOpacity
                style={[styles.emptyCta, { backgroundColor: colors.primary }]}
                onPress={() => {
                  if (selectedCategory !== 'ALL' || searchQuery.trim()) {
                    setSelectedCategory('ALL');
                    setSearchQuery('');
                  } else {
                    router.push('/create-request');
                  }
                }}
              >
                <Text style={styles.emptyCtaText}>
                  {selectedCategory !== 'ALL' || searchQuery.trim()
                    ? 'Show All Requests'
                    : 'Create Request'}
                </Text>
              </TouchableOpacity>
            </View>
          }
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          showsVerticalScrollIndicator={false}
          initialNumToRender={6}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      )}
      </TabSwipeContainer>

      <BottomNavBar activeTab="explore" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    paddingTop: Platform.OS === 'web' ? 16 : 50,
    paddingBottom: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
  },
  feedHeaderWrapper: {
    marginBottom: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
  },
  composerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  composerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  composerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerAvatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  composerPromptPill: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  composerPromptText: {
    fontSize: 14,
    fontWeight: '500',
  },
  composerDivider: {
    height: 1,
    marginVertical: 12,
  },
  composerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  createRequestBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  createRequestBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryQuickBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterScroll: {
    flexGrow: 0,
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '700',
  },
  feedSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  feedSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  countBadge: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  skeletonContainer: {
    gap: 12,
  },
  skeletonCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  skeletonAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    opacity: 0.45,
  },
  skeletonLines: {
    flex: 1,
    gap: 6,
  },
  skeletonLineShort: {
    width: '45%',
    height: 12,
    borderRadius: 6,
    opacity: 0.45,
  },
  skeletonLineTiny: {
    width: '28%',
    height: 10,
    borderRadius: 5,
    opacity: 0.35,
  },
  skeletonLineFull: {
    width: '90%',
    height: 14,
    borderRadius: 7,
    opacity: 0.45,
  },
  skeletonLineMedium: {
    width: '72%',
    height: 12,
    borderRadius: 6,
    opacity: 0.35,
  },
  skeletonBtn: {
    width: '100%',
    height: 40,
    borderRadius: 12,
    marginTop: 4,
    opacity: 0.35,
  },
  emptyCard: {
    padding: 28,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  emptyDescription: {
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 16,
  },
  emptyCta: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
