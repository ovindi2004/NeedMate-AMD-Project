import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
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
import { REQUEST_CATEGORIES } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import { acceptRequest } from '@/services/requestService';
import { getHelpRequestsViaRest } from '@/services/restApiService';
import { HelpRequest } from '@/types/request';
import { showAlert, showConfirm } from '@/utils/alert';

export default function AvailableRequestsScreen() {
  const { user, loading: authLoading } = useAuth();
  const { colors } = useNeedMateTheme();

  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setError(null);
      const allRequests = await getHelpRequestsViaRest();
      const openRequests = allRequests.filter((item) => item.status === 'OPEN');
      setRequests(openRequests);
    } catch (err: any) {
      const message = err?.message || 'Failed to load requests.';
      setError(message);
      showAlert('Error', message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (!authLoading && user) {
        void loadRequests();
      } else if (!authLoading) {
        setLoading(false);
      }
    }, [authLoading, loadRequests, user])
  );

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesCategory =
        selectedCategory === 'ALL' || item.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.location.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      );
    });
  }, [requests, searchQuery, selectedCategory]);

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const handleRefresh = () => {
    setRefreshing(true);
    void loadRequests();
  };

  const handleAccept = (item: HelpRequest) => {
    if (!user || !item.id) {
      showAlert('Error', 'Please login again.');
      return;
    }

    if (item.userId === user.uid) {
      showAlert('Not Allowed', 'You cannot accept your own help request.');
      return;
    }

    showConfirm(
      'Accept Request',
      `Do you want to accept "${item.title}"?`,
      async () => {
        try {
          setAcceptingId(item.id!);

          await acceptRequest(
            item.id!,
            user.uid,
            user.displayName || user.email || 'Helper'
          );

          await loadRequests();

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
        } catch (error: any) {
          showAlert(
            'Accept Failed',
            error?.message || 'Unable to accept this request.'
          );
        } finally {
          setAcceptingId(null);
        }
      },
      'Accept'
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.headerBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerIconBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Explore Requests
        </Text>
        <TouchableOpacity
          onPress={() => setShowSearch((prev) => !prev)}
          style={styles.headerIconBtn}
          accessibilityLabel="Toggle search"
        >
          <Ionicons
            name={showSearch ? 'close' : 'search'}
            size={22}
            color={colors.textPrimary}
          />
        </TouchableOpacity>
      </View>

      {showSearch && (
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="search"
            size={18}
            color={colors.textSecondary}
          />
          <TextInput
            style={[styles.searchInput, { color: colors.textPrimary }]}
            placeholder="Search help requests..."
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

      {/* Community Category Filter Chips */}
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

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading requests...
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.count, { color: colors.primary }]}>
            {filteredRequests.length} Open Request(s)
          </Text>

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

          {filteredRequests.length === 0 ? (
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
                  name="mail-open-outline"
                  size={34}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                No Requests Available
              </Text>
              <Text
                style={[
                  styles.emptyDescription,
                  { color: colors.textSecondary },
                ]}
              >
                There are no open requests right now. Check again later!
              </Text>
            </View>
          ) : (
            filteredRequests.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.requestCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.cardTop}>
                  <Text
                    style={[
                      styles.category,
                      {
                        color: colors.primary,
                        backgroundColor: colors.primarySoft,
                      },
                    ]}
                  >
                    {item.category}
                  </Text>
                  <View style={styles.statusRow}>
                    <Ionicons name="ellipse" size={8} color={colors.success} />
                    <Text style={[styles.status, { color: colors.success }]}>
                      OPEN
                    </Text>
                  </View>
                </View>

                <Text
                  style={[styles.requestTitle, { color: colors.textPrimary }]}
                >
                  {item.title}
                </Text>

                <Text
                  style={[styles.description, { color: colors.textSecondary }]}
                >
                  {item.description}
                </Text>

                <View
                  style={[
                    styles.metaBox,
                    { backgroundColor: colors.background },
                  ]}
                >
                  <View style={styles.infoRow}>
                    <View style={styles.infoLabelRow}>
                      <Ionicons
                        name="location-outline"
                        size={15}
                        color={colors.primary}
                      />
                      <Text
                        style={[
                          styles.infoLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Location
                      </Text>
                    </View>
                    <Text
                      style={[styles.infoValue, { color: colors.textPrimary }]}
                    >
                      {item.location}
                    </Text>
                  </View>

                  <View style={styles.infoRow}>
                    <View style={styles.infoLabelRow}>
                      <Ionicons
                        name="calendar-outline"
                        size={15}
                        color={colors.primary}
                      />
                      <Text
                        style={[
                          styles.infoLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Needed
                      </Text>
                    </View>
                    <Text
                      style={[styles.infoValue, { color: colors.textPrimary }]}
                    >
                      {item.neededDate}
                    </Text>
                  </View>

                  <View style={styles.infoRow}>
                    <View style={styles.infoLabelRow}>
                      <Ionicons
                        name="person-outline"
                        size={15}
                        color={colors.primary}
                      />
                      <Text
                        style={[
                          styles.infoLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Posted By
                      </Text>
                    </View>
                    <Text
                      style={[styles.infoValue, { color: colors.textPrimary }]}
                    >
                      {item.userName}
                    </Text>
                  </View>
                </View>

                {item.userId === user?.uid ? (
                  <Text
                    style={[styles.ownRequest, { color: colors.textSecondary }]}
                  >
                    This is your own request
                  </Text>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.acceptButton,
                      { backgroundColor: colors.success },
                      acceptingId === item.id && styles.disabledButton,
                    ]}
                    disabled={acceptingId === item.id}
                    onPress={() => handleAccept(item)}
                  >
                    {acceptingId === item.id ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.acceptButtonText}>
                        Accept Request
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

      <BottomNavBar activeTab="explore" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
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
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
  },
  count: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
  },
  requestCard: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 14,
    elevation: 3,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  category: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    fontWeight: '700',
    fontSize: 12,
  },
  status: {
    fontSize: 12,
    fontWeight: '700',
  },
  requestTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  metaBox: {
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  infoLabel: {
    fontSize: 13,
    flex: 1,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  acceptButton: {
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 14,
  },
  acceptButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
  ownRequest: {
    textAlign: 'center',
    marginTop: 14,
    fontWeight: '600',
    fontSize: 13,
  },
  emptyCard: {
    padding: 30,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 16,
  },
  emptyIcon: {
    fontSize: 42,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyDescription: {
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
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
});
