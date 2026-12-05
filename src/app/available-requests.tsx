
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
import { getOpenRequests, acceptRequest } from '@/services/requestService';
import { HelpRequest } from '@/types/request';
import { showAlert, showConfirm } from '@/utils/alert';

export default function AvailableRequestsScreen() {
  const { user, loading: authLoading } = useAuth();

  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const openRequests = await getOpenRequests();
      setRequests(openRequests);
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
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.logo}>NeedMate</Text>
      </View>

      <View style={styles.heading}>
        <Text style={styles.title}>Available Requests 🤝</Text>
        <Text style={styles.subtitle}>
          Find someone who needs your help.
        </Text>
      </View>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#5146E5" />
          <Text style={styles.loadingText}>Loading requests...</Text>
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
            {requests.length} Open Request(s)
          </Text>

          {requests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyTitle}>
                No Requests Available
              </Text>
              <Text style={styles.emptyDescription}>
                There are no open help requests right now.
                Please check again later.
              </Text>
            </View>
          ) : (
            requests.map((item) => (
              <View key={item.id} style={styles.requestCard}>
                <View style={styles.cardTop}>
                  <Text style={styles.category}>{item.category}</Text>
                  <Text style={styles.status}>OPEN</Text>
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

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>👤 Posted By</Text>
                  <Text style={styles.infoValue}>{item.userName}</Text>
                </View>

                {item.userId === user?.uid ? (
                  <Text style={styles.ownRequest}>
                    This is your own request
                  </Text>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.acceptButton,
                      acceptingId === item.id && styles.disabledButton,
                    ]}
                    disabled={acceptingId === item.id}
                    onPress={() => handleAccept(item)}
                  >
                    {acceptingId === item.id ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.acceptButtonText}>
                        Accept Request 🤝
                      </Text>
                    )}
                  </TouchableOpacity>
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
    color: '#159B78',
    fontSize: 12,
    fontWeight: 'bold',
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
    marginBottom: 18,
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
  acceptButton: {
    backgroundColor: '#159B78',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  acceptButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  disabledButton: {
    opacity: 0.6,
  },
  ownRequest: {
    color: '#888',
    textAlign: 'center',
    marginTop: 18,
    fontWeight: '600',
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
});
