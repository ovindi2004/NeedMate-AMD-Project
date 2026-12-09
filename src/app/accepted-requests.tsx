import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useFocusEffect } from 'expo-router';

import { BottomNavBar } from '@/components/BottomNavBar';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import { getAcceptedRequests } from '@/services/requestService';
import { HelpRequest } from '@/types/request';
import { showAlert } from '@/utils/alert';

export default function AcceptedRequestsScreen() {
  const { user, loading: authLoading } = useAuth();
  const { colors } = useNeedMateTheme();

  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRequests = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const acceptedRequests = await getAcceptedRequests(user.uid);
      setRequests(acceptedRequests);
    } catch (error: any) {
      showAlert(
        'Error',
        error?.message || 'Failed to load accepted requests.'
      );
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

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const handleRefresh = () => {
    setRefreshing(true);
    void loadRequests();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.headerGradientStart, colors.headerGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.navyHeader}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, width: 70 }}
        >
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backButton}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Accepted Requests</Text>
        <View style={{ width: 70 }} />
      </LinearGradient>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading accepted requests...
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
            {requests.length} Accepted Request(s)
          </Text>

          {requests.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <FontAwesome5
                name="hands-helping"
                size={38}
                color={colors.primary}
              />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                No Accepted Requests Yet
              </Text>
              <Text
                style={[
                  styles.emptyDescription,
                  { color: colors.textSecondary },
                ]}
              >
                You haven&apos;t accepted any help requests yet. Explore
                available requests to help someone today.
              </Text>

              <TouchableOpacity
                style={[
                  styles.exploreButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={() => router.push('/available-requests')}
              >
                <Text style={styles.exploreButtonText}>Explore Requests →</Text>
              </TouchableOpacity>
            </View>
          ) : (
            requests.map((item) => {
              const isCompleted = item.status === 'COMPLETED';
              return (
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
                    <Text
                      style={[
                        styles.status,
                        {
                          color: isCompleted ? colors.primary : colors.warning,
                        },
                      ]}
                    >
                      ● {item.status}
                    </Text>
                  </View>

                  <Text
                    style={[styles.requestTitle, { color: colors.textPrimary }]}
                  >
                    {item.title}
                  </Text>

                  <Text
                    style={[
                      styles.description,
                      { color: colors.textSecondary },
                    ]}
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
                        style={[
                          styles.infoValue,
                          { color: colors.textPrimary },
                        ]}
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
                        style={[
                          styles.infoValue,
                          { color: colors.textPrimary },
                        ]}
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
                          Requested By
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.infoValue,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {item.userName}
                      </Text>
                    </View>
                  </View>

                  {isCompleted ? (
                    <View
                      style={[
                        styles.statusBox,
                        { backgroundColor: colors.successSoft },
                      ]}
                    >
                      <View style={styles.iconTextRow}>
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={colors.success}
                        />
                        <Text
                          style={[styles.statusBoxText, { color: colors.success }]}
                        >
                          Completed — Thank you for helping!
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.statusBox,
                        { backgroundColor: colors.warningSoft },
                      ]}
                    >
                      <View style={styles.iconTextRow}>
                        <FontAwesome5
                          name="hands-helping"
                          size={14}
                          color={colors.warning}
                        />
                        <Text
                          style={[styles.statusBoxText, { color: colors.warning }]}
                        >
                          Accepted — Waiting for owner to mark as completed
                        </Text>
                      </View>
                    </View>
                  )}

                  {item.id && (
                    <View style={styles.commRow}>
                      <TouchableOpacity
                        style={[
                          styles.contactButton,
                          { backgroundColor: colors.success },
                        ]}
                        onPress={() =>
                          router.push({
                            pathname: '/contact-details',
                            params: { id: item.id! },
                          })
                        }
                      >
                        <View style={styles.iconTextRow}>
                          <Ionicons name="call-outline" size={15} color="#FFFFFF" />
                          <Text style={styles.commButtonText}>
                            Contact Details
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.chatButton,
                          { backgroundColor: colors.primary },
                        ]}
                        onPress={() =>
                          router.push({
                            pathname: '/chat',
                            params: { id: item.id! },
                          })
                        }
                      >
                        <View style={styles.iconTextRow}>
                          <Ionicons
                            name="chatbubble-outline"
                            size={15}
                            color="#FFFFFF"
                          />
                          <Text style={styles.commButtonText}>Chat</Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <BottomNavBar activeTab="requests" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navyHeader: {
    paddingTop: 54,
    paddingBottom: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  backButton: {
    color: '#F5820B',
    fontSize: 15,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 14,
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
  statusBox: {
    padding: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  statusBoxText: {
    fontWeight: '700',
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
  exploreButton: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 18,
  },
  exploreButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  commRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  contactButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  chatButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  commButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  iconTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
