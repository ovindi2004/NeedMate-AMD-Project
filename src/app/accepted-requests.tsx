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
import { getAcceptedRequests } from '@/services/requestService';
import { HelpRequest } from '@/types/request';
import { showAlert } from '@/utils/alert';

export default function AcceptedRequestsScreen() {
  const { user, loading: authLoading } = useAuth();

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

  const getStatusStyle = (status: string) => {
    if (status === 'COMPLETED') return styles.completedStatus;
    return styles.acceptedStatus;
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
        <Text style={styles.title}>Accepted Requests 🙌</Text>
        <Text style={styles.subtitle}>
          Help requests you have accepted to support others.
        </Text>
      </View>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#5146E5" />
          <Text style={styles.loadingText}>Loading accepted requests...</Text>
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
            {requests.length} Accepted Request(s)
          </Text>

          {requests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🤝</Text>
              <Text style={styles.emptyTitle}>No Accepted Requests Yet</Text>
              <Text style={styles.emptyDescription}>
                You haven&apos;t accepted any help requests yet. Explore
                available requests to help someone today.
              </Text>

              <TouchableOpacity
                style={styles.exploreButton}
                onPress={() => router.push('/available-requests')}
              >
                <Text style={styles.exploreButtonText}>
                  Explore Requests →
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

                <Text style={styles.description}>{item.description}</Text>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>📍 Location</Text>
                  <Text style={styles.infoValue}>{item.location}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>📅 Needed Date</Text>
                  <Text style={styles.infoValue}>{item.neededDate}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>👤 Requested By</Text>
                  <Text style={styles.infoValue}>{item.userName}</Text>
                </View>

                {item.status === 'COMPLETED' ? (
                  <View style={styles.completedBox}>
                    <Text style={styles.completedText}>
                      ✅ Completed — Thank you for helping!
                    </Text>
                  </View>
                ) : (
                  <View style={styles.inProgressBox}>
                    <Text style={styles.inProgressText}>
                      🤝 Accepted — Waiting for owner to mark as completed
                    </Text>
                  </View>
                )}

                {item.id && (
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
  inProgressBox: {
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 10,
    marginTop: 15,
  },
  inProgressText: {
    color: '#B45309',
    fontWeight: '600',
    fontSize: 13,
  },
  completedBox: {
    backgroundColor: '#EEEDFF',
    padding: 12,
    borderRadius: 10,
    marginTop: 15,
  },
  completedText: {
    color: '#5146E5',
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
  exploreButton: {
    backgroundColor: '#159B78',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 20,
  },
  exploreButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  commRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  contactButton: {
    flex: 1,
    backgroundColor: '#159B78',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  contactButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  chatButton: {
    flex: 1,
    backgroundColor: '#5146E5',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  chatButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
