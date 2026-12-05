
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';

import { Redirect, router, useFocusEffect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import {
  completeRequest,
  deleteRequest,
  getMyRequests,
} from '@/services/requestService';
import { HelpRequest } from '@/types/request';
import { showAlert, showConfirm } from '@/utils/alert';

export default function MyRequestsScreen() {
  const { user, loading: authLoading } = useAuth();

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
        loadRequests();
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
    loadRequests();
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

  const getStatusStyle = (status: string) => {
    if (status === 'ACCEPTED') return styles.acceptedStatus;
    if (status === 'COMPLETED') return styles.completedStatus;
    return styles.openStatus;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>NeedMate</Text>
      </View>

      <View style={styles.heading}>
        <Text style={styles.title}>My Requests 📋</Text>
        <Text style={styles.subtitle}>
          Manage the help requests you have created.
        </Text>
      </View>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#5146E5" />
          <Text style={styles.loadingText}>Loading your requests...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={['#5146E5']}
            />
          }
        >
          <Text style={styles.count}>
            {requests.length} My Request(s)
          </Text>

          {requests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyTitle}>No Requests Yet</Text>
              <Text style={styles.emptyDescription}>
                You haven&apos;t created any help requests yet.
              </Text>

              <TouchableOpacity
                style={styles.createButton}
                onPress={() => router.push('/create-request')}
              >
                <Text style={styles.createButtonText}>
                  Create Request +
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            requests.map((item) => (
              <View key={item.id} style={styles.requestCard}>
                <View style={styles.cardTop}>
                  <Text style={styles.category}>{item.category}</Text>

                  <Text style={[styles.status, getStatusStyle(item.status)]}>
                    {item.status}
                  </Text>
                </View>

                <Text style={styles.requestTitle}>{item.title}</Text>

                <Text style={styles.description}>
                  {item.description}
                </Text>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>📍 Location</Text>
                  <Text style={styles.infoValue}>{item.location}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>📅 Needed Date</Text>
                  <Text style={styles.infoValue}>{item.neededDate}</Text>
                </View>

                {item.acceptedByName && (
                  <View style={styles.helperBox}>
                    <Text style={styles.helperText}>
                      🤝 Accepted by: {item.acceptedByName}
                    </Text>
                  </View>
                )}

                {(item.status === 'ACCEPTED' || item.status === 'COMPLETED') &&
                  item.id && (
                    <View style={styles.commRow}>
                      <TouchableOpacity
                        style={styles.contactButton}
                        onPress={() =>
                          router.push({
                            pathname: '/contact-details',
                            params: { id: item.id! },
                          })
                        }
                      >
                        <Text style={styles.contactButtonText}>
                          📞 Contact Details
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.chatButton}
                        onPress={() =>
                          router.push({
                            pathname: '/chat',
                            params: { id: item.id! },
                          })
                        }
                      >
                        <Text style={styles.chatButtonText}>💬 Chat</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                {item.status === 'OPEN' && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() => handleEdit(item)}
                      disabled={deletingId === item.id}
                    >
                      <Text style={styles.editButtonText}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.deleteButton,
                        deletingId === item.id && styles.disabledButton,
                      ]}
                      onPress={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                    >
                      {deletingId === item.id ? (
                        <ActivityIndicator color="#E04B59" size="small" />
                      ) : (
                        <Text style={styles.deleteButtonText}>Delete</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {item.status === 'ACCEPTED' && (
                  <TouchableOpacity
                    style={[
                      styles.completeButton,
                      completingId === item.id && styles.disabledButton,
                    ]}
                    onPress={() => handleComplete(item)}
                    disabled={completingId === item.id}
                  >
                    {completingId === item.id ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.completeButtonText}>
                        Mark as Completed ✓
                      </Text>
                    )}
                  </TouchableOpacity>
                )}

                {item.status === 'COMPLETED' && (
                  <View style={styles.completedSection}>
                    <View style={styles.completedBox}>
                      <Text style={styles.completedText}>
                        ✅ Request Completed
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.deleteButtonFull,
                        deletingId === item.id && styles.disabledButton,
                      ]}
                      onPress={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                    >
                      {deletingId === item.id ? (
                        <ActivityIndicator color="#E04B59" size="small" />
                      ) : (
                        <Text style={styles.deleteButtonText}>Delete</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 55,
    paddingBottom: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    color: '#5146E5',
    fontSize: 16,
    fontWeight: 'bold',
  },
  logo: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#5146E5',
  },
  heading: {
    paddingHorizontal: 22,
    paddingVertical: 15,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#20244A',
  },
  subtitle: {
    fontSize: 14,
    color: '#777',
    marginTop: 8,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  count: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#5146E5',
    marginBottom: 15,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#777',
    marginTop: 12,
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 18,
    marginBottom: 15,
    elevation: 3,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  category: {
    color: '#5146E5',
    backgroundColor: '#EEEDFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    fontWeight: 'bold',
    fontSize: 12,
  },
  status: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  openStatus: {
    color: '#159B78',
  },
  acceptedStatus: {
    color: '#D97706',
  },
  completedStatus: {
    color: '#5146E5',
  },
  requestTitle: {
    color: '#20244A',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  description: {
    color: '#777',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 10,
  },
  infoLabel: {
    color: '#777',
    fontSize: 13,
    flex: 1,
  },
  infoValue: {
    color: '#20244A',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  helperBox: {
    backgroundColor: '#E9F8F2',
    padding: 12,
    borderRadius: 10,
    marginTop: 15,
  },
  helperText: {
    color: '#159B78',
    fontWeight: '600',
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 30,
    borderRadius: 18,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyIcon: {
    fontSize: 45,
    marginBottom: 15,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#20244A',
  },
  emptyDescription: {
    color: '#777',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
  },
  createButton: {
    backgroundColor: '#5146E5',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 20,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  editButton: {
    flex: 1,
    backgroundColor: '#EEEDFF',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  editButtonText: {
    color: '#5146E5',
    fontSize: 14,
    fontWeight: 'bold',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: '#FEE2E2',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  deleteButtonFull: {
    backgroundColor: '#FEE2E2',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  deleteButtonText: {
    color: '#E04B59',
    fontSize: 14,
    fontWeight: 'bold',
  },
  completeButton: {
    backgroundColor: '#5146E5',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  completeButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  completedSection: {
    marginTop: 14,
  },
  completedBox: {
    backgroundColor: '#EEEDFF',
    padding: 12,
    borderRadius: 10,
  },
  completedText: {
    color: '#5146E5',
    fontWeight: '600',
    fontSize: 13,
  },
  disabledButton: {
    opacity: 0.6,
  },
  commRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  contactButton: {
    flex: 1,
    backgroundColor: '#E9F8F2',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  contactButtonText: {
    color: '#159B78',
    fontSize: 13,
    fontWeight: 'bold',
  },
  chatButton: {
    flex: 1,
    backgroundColor: '#EEEDFF',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  chatButtonText: {
    color: '#5146E5',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
