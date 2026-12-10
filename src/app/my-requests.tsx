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
import { TabSwipeContainer } from '@/components/TabSwipeContainer';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import {
  completeRequest,
  deleteRequest,
  getMyRequests,
} from '@/services/requestService';
import { HelpRequest } from '@/types/request';
import { showAlert, showConfirm } from '@/utils/alert';

export default function MyRequestsScreen() {
  const { user, loading: authLoading } = useAuth();
  const { colors } = useNeedMateTheme();

  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const myRequests = await getMyRequests(user.uid);
      setRequests(myRequests);
    } catch (error: any) {
      showAlert('Error', error?.message || 'Failed to load requests.');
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

  const handleEdit = (item: HelpRequest) => {
    if (!item.id) return;
    router.push({
      pathname: '/edit-request',
      params: { id: item.id },
    });
  };

  const handleDelete = (item: HelpRequest) => {
    if (!user || !item.id) return;

    showConfirm(
      'Delete Request',
      `Are you sure you want to delete "${item.title}"? This action cannot be undone.`,
      async () => {
        try {
          setDeletingId(item.id!);
          await deleteRequest(item.id!, user.uid);
          setRequests((prev) => prev.filter((req) => req.id !== item.id));
          showAlert('Deleted', 'Your help request has been deleted.');
        } catch (error: any) {
          showAlert(
            'Delete Failed',
            error?.message || 'Unable to delete this request.'
          );
        } finally {
          setDeletingId(null);
        }
      },
      'Delete',
      true
    );
  };

  const handleComplete = (item: HelpRequest) => {
    if (!user || !item.id) return;

    showConfirm(
      'Mark as Completed',
      `Confirm that "${item.title}" has been completed${
        item.acceptedByName ? ` with ${item.acceptedByName}` : ''
      }?`,
      async () => {
        try {
          setCompletingId(item.id!);
          await completeRequest(item.id!, user.uid);
          showAlert('Completed', 'This request has been marked as COMPLETED.');
          await loadRequests();
        } catch (error: any) {
          showAlert(
            'Update Failed',
            error?.message || 'Unable to mark this request as completed.'
          );
        } finally {
          setCompletingId(null);
        }
      },
      'Mark Completed'
    );
  };

  const getStatusColor = (status: string) => {
    if (status === 'ACCEPTED') return colors.accent;
    if (status === 'COMPLETED') return colors.success;
    return colors.primary;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TabSwipeContainer activeTab="requests">
        <LinearGradient
        colors={[colors.headerGradientStart, colors.headerGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.navyHeader}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backButton}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Requests</Text>
        <TouchableOpacity onPress={() => router.push('/accepted-requests')}>
          <Text style={styles.headerLink}>Accepted</Text>
        </TouchableOpacity>
      </LinearGradient>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading your requests...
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
            {requests.length} My Request(s)
          </Text>

          {requests.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="mail-open-outline"
                size={40}
                color={colors.primary}
              />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                No Requests Yet
              </Text>
              <Text
                style={[
                  styles.emptyDescription,
                  { color: colors.textSecondary },
                ]}
              >
                You haven&apos;t created any help requests yet.
              </Text>

              <TouchableOpacity
                style={[
                  styles.createButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={() => router.push('/create-request')}
              >
                <Text style={styles.createButtonText}>Create Request +</Text>
              </TouchableOpacity>
            </View>
          ) : (
            requests.map((item) => (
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
                      { color: getStatusColor(item.status) },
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
                </View>

                {item.acceptedByName && (
                  <View
                    style={[
                      styles.helperBox,
                      { backgroundColor: colors.successSoft },
                    ]}
                  >
                    <View style={styles.iconTextRow}>
                      <FontAwesome5
                        name="hands-helping"
                        size={14}
                        color={colors.success}
                      />
                      <Text
                        style={[styles.helperText, { color: colors.success }]}
                      >
                        Accepted by: {item.acceptedByName}
                      </Text>
                    </View>
                  </View>
                )}

                {(item.status === 'ACCEPTED' || item.status === 'COMPLETED') &&
                  item.id && (
                    <View style={styles.commRow}>
                      <TouchableOpacity
                        style={[
                          styles.contactButton,
                          { backgroundColor: colors.secondarySoft },
                        ]}
                        onPress={() =>
                          router.push({
                            pathname: '/contact-details',
                            params: { id: item.id! },
                          })
                        }
                      >
                        <View style={styles.iconTextRow}>
                          <Ionicons
                            name="call-outline"
                            size={15}
                            color={colors.textPrimary}
                          />
                          <Text
                            style={[
                              styles.contactButtonText,
                              { color: colors.textPrimary },
                            ]}
                          >
                            Contact Details
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.chatButton,
                          { backgroundColor: colors.primarySoft },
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
                            color={colors.primary}
                          />
                          <Text
                            style={[
                              styles.chatButtonText,
                              { color: colors.primary },
                            ]}
                          >
                            Chat
                          </Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  )}

                {item.status === 'OPEN' && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[
                        styles.editButton,
                        { backgroundColor: colors.primarySoft },
                      ]}
                      onPress={() => handleEdit(item)}
                      disabled={deletingId === item.id}
                    >
                      <Text
                        style={[
                          styles.editButtonText,
                          { color: colors.primary },
                        ]}
                      >
                        Edit
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.deleteButton,
                        { backgroundColor: colors.dangerSoft },
                        deletingId === item.id && styles.disabledButton,
                      ]}
                      onPress={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                    >
                      {deletingId === item.id ? (
                        <ActivityIndicator color={colors.danger} size="small" />
                      ) : (
                        <Text
                          style={[
                            styles.deleteButtonText,
                            { color: colors.danger },
                          ]}
                        >
                          Delete
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {item.status === 'ACCEPTED' && (
                  <TouchableOpacity
                    style={[
                      styles.completeButton,
                      { backgroundColor: colors.primary },
                      completingId === item.id && styles.disabledButton,
                    ]}
                    onPress={() => handleComplete(item)}
                    disabled={completingId === item.id}
                  >
                    {completingId === item.id ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.completeButtonText}>
                        Mark as Completed
                      </Text>
                    )}
                  </TouchableOpacity>
                )}

                {item.status === 'COMPLETED' && (
                  <View style={styles.completedSection}>
                    <View
                      style={[
                        styles.completedBox,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <View style={styles.iconTextRow}>
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={colors.primary}
                        />
                        <Text
                          style={[
                            styles.completedText,
                            { color: colors.primary },
                          ]}
                        >
                          Request Completed
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.deleteButtonFull,
                        { backgroundColor: colors.dangerSoft },
                        deletingId === item.id && styles.disabledButton,
                      ]}
                      onPress={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                    >
                      {deletingId === item.id ? (
                        <ActivityIndicator color={colors.danger} size="small" />
                      ) : (
                        <Text
                          style={[
                            styles.deleteButtonText,
                            { color: colors.danger },
                          ]}
                        >
                          Delete
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
      </TabSwipeContainer>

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
  headerLink: {
    color: '#F5820B',
    fontSize: 14,
    fontWeight: '700',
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
  helperBox: {
    padding: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  helperText: {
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
  createButton: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 18,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  editButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  deleteButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  deleteButtonFull: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  completeButton: {
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  completeButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  completedSection: {
    marginTop: 12,
  },
  completedBox: {
    padding: 12,
    borderRadius: 12,
  },
  completedText: {
    fontWeight: '700',
    fontSize: 13,
  },
  disabledButton: {
    opacity: 0.6,
  },
  commRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  contactButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  contactButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  chatButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  chatButtonText: {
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
