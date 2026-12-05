import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import {
  getUserProfile,
  isValidPhoneNumber,
  normalizePhoneNumber,
  upsertUserPhone,
} from '@/services/authService';
import {
  getRequestContact,
  isAuthorizedForRequestCommunication,
  syncParticipantContact,
} from '@/services/contactChatService';
import { getRequestById } from '@/services/requestService';
import type { RequestContact } from '@/types/chat';
import type { HelpRequest } from '@/types/request';
import { showAlert } from '@/utils/alert';
import { formatCoordinates } from '@/utils/locationSelection';

export default function ContactDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user, loading: authLoading } = useAuth();

  const requestId = Array.isArray(id) ? id[0] : id;

  const [request, setRequest] = useState<HelpRequest | null>(null);
  const [contact, setContact] = useState<RequestContact | null>(null);
  const [myPhoneInput, setMyPhoneInput] = useState('');
  const [hasMyPhone, setHasMyPhone] = useState(true);
  const [editingMyPhone, setEditingMyPhone] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    if (!requestId) {
      setErrorMessage('Request ID is missing.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const fetchedRequest = await getRequestById(requestId);
      if (!fetchedRequest) {
        setErrorMessage('This help request no longer exists.');
        return;
      }

      if (!isAuthorizedForRequestCommunication(fetchedRequest, user.uid)) {
        setErrorMessage(
          'Access denied. Only the request owner and accepted helper can view contact details.'
        );
        return;
      }

      setRequest(fetchedRequest);

      const fallbackName = user.displayName || user.email || 'NeedMate User';
      const syncedContact = await syncParticipantContact(
        fetchedRequest,
        user.uid,
        fallbackName
      ).catch(async () => getRequestContact(requestId).catch(() => null));

      setContact(syncedContact);

      const profile = await getUserProfile(user.uid).catch(() => null);
      const currentPhone = profile?.phone?.trim() || '';
      setMyPhoneInput(currentPhone);
      setHasMyPhone(Boolean(currentPhone));
    } catch (error: any) {
      setErrorMessage(
        error?.message || 'Unable to load contact details right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [requestId, user]);

  useFocusEffect(
    useCallback(() => {
      if (!authLoading && user) {
        void loadDetails();
      } else if (!authLoading) {
        setLoading(false);
      }
    }, [authLoading, loadDetails, user])
  );

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const isOwner = Boolean(request && user && request.userId === user.uid);
  const otherRole = isOwner ? 'Accepted Helper' : 'Request Owner';
  const otherName = isOwner
    ? contact?.helperName || request?.acceptedByName || 'Accepted Helper'
    : contact?.ownerName || request?.userName || 'Request Owner';
  const otherPhone = isOwner
    ? contact?.helperPhone?.trim() || ''
    : contact?.ownerPhone?.trim() || '';

  const handleCall = async () => {
    if (!otherPhone) {
      showAlert(
        'Phone Unavailable',
        `${otherName} has not added a phone number yet. You can still message them via Chat.`
      );
      return;
    }

    const cleaned = normalizePhoneNumber(otherPhone);
    if (!isValidPhoneNumber(cleaned)) {
      showAlert(
        'Invalid Phone Number',
        `The saved phone number (${otherPhone}) cannot be dialed.`
      );
      return;
    }

    const telUrl = `tel:${cleaned}`;
    try {
      const supported = await Linking.canOpenURL(telUrl);
      if (!supported) {
        showAlert(
          'Dialer Unavailable',
          `Cannot open the phone dialer on this device. Phone number: ${otherPhone}`
        );
        return;
      }
      await Linking.openURL(telUrl);
    } catch {
      showAlert(
        'Call Failed',
        `Unable to launch the phone dialer. Phone number: ${otherPhone}`
      );
    }
  };

  const handleOpenChat = () => {
    if (!request?.id) return;
    router.push({
      pathname: '/chat',
      params: { id: request.id },
    });
  };

  const handleSaveMyPhone = async () => {
    if (!user || !request) return;

    const trimmed = myPhoneInput.trim();
    if (!isValidPhoneNumber(trimmed)) {
      showAlert(
        'Invalid Phone Number',
        'Please enter a valid phone number (7 to 15 digits).'
      );
      return;
    }

    try {
      setSavingPhone(true);
      const displayName = user.displayName || user.email || 'NeedMate User';
      await upsertUserPhone(user.uid, displayName, user.email || '', trimmed);
      const refreshed = await syncParticipantContact(
        request,
        user.uid,
        displayName
      );
      setContact(refreshed);
      setHasMyPhone(true);
      setEditingMyPhone(false);
      showAlert('Saved', 'Your phone number has been updated for this request.');
    } catch (error: any) {
      showAlert(
        'Save Failed',
        error?.message || 'Unable to save your phone number.'
      );
    } finally {
      setSavingPhone(false);
    }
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
        <Text style={styles.title}>Contact & Details 📞</Text>
        <Text style={styles.subtitle}>
          Private contact details shared only between request participants.
        </Text>
      </View>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#5146E5" />
          <Text style={styles.loadingText}>Loading contact details...</Text>
        </View>
      ) : errorMessage || !request ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorIcon}>🔒</Text>
          <Text style={styles.errorTitle}>Unable to View Details</Text>
          <Text style={styles.errorDescription}>
            {errorMessage || 'Contact details are unavailable.'}
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* Contact Profile Card */}
          <View style={styles.card}>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{otherRole}</Text>
            </View>

            <Text style={styles.contactName}>{otherName}</Text>

            <View style={styles.phoneBox}>
              <Text style={styles.phoneLabel}>Phone Number</Text>
              <Text style={styles.phoneValue}>
                {otherPhone || 'Not provided yet'}
              </Text>
            </View>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.callButton, !otherPhone && styles.mutedCallButton]}
                onPress={() => void handleCall()}
              >
                <Text style={styles.actionButtonText}>📞 Call</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.chatButton}
                onPress={handleOpenChat}
              >
                <Text style={styles.actionButtonText}>💬 Chat</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Current User Phone Setup / Update Card */}
          {(!hasMyPhone || editingMyPhone) ? (
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>
                {hasMyPhone ? 'Update Your Phone Number' : 'Add Your Phone Number'}
              </Text>
              <Text style={styles.helperCopy}>
                Share your phone number so {otherName} can reach you for this
                request.
              </Text>

              <TextInput
                style={styles.input}
                placeholder="e.g. +94771234567"
                value={myPhoneInput}
                onChangeText={setMyPhoneInput}
                keyboardType="phone-pad"
              />

              <View style={styles.buttonRow}>
                {hasMyPhone && (
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => setEditingMyPhone(false)}
                    disabled={savingPhone}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.savePhoneButton, savingPhone && styles.disabled]}
                  onPress={() => void handleSaveMyPhone()}
                  disabled={savingPhone}
                >
                  {savingPhone ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.actionButtonText}>Save Phone</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.myPhoneBar}>
              <Text style={styles.myPhoneText}>
                Your shared phone: {myPhoneInput}
              </Text>
              <TouchableOpacity onPress={() => setEditingMyPhone(true)}>
                <Text style={styles.editPhoneLink}>Edit</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Request Summary Card */}
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.category}>{request.category}</Text>
              <Text style={[styles.status, getStatusStyle(request.status)]}>
                {request.status}
              </Text>
            </View>

            <Text style={styles.requestTitle}>{request.title}</Text>
            <Text style={styles.description}>{request.description}</Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>📍 Location</Text>
              <Text style={styles.infoValue}>{request.location}</Text>
            </View>

            {typeof request.latitude === 'number' &&
              typeof request.longitude === 'number' && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>📌 Coordinates</Text>
                  <Text style={styles.infoValue}>
                    {formatCoordinates(request.latitude, request.longitude)}
                  </Text>
                </View>
              )}

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>📅 Needed Date</Text>
              <Text style={styles.infoValue}>{request.neededDate}</Text>
            </View>
          </View>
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
    paddingVertical: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#20244A',
  },
  subtitle: {
    fontSize: 14,
    color: '#777',
    marginTop: 6,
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
  content: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 18,
    marginBottom: 15,
    elevation: 3,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEEDFF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 10,
  },
  roleBadgeText: {
    color: '#5146E5',
    fontSize: 12,
    fontWeight: 'bold',
  },
  contactName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#20244A',
    marginBottom: 12,
  },
  phoneBox: {
    backgroundColor: '#F5F7FF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  phoneLabel: {
    fontSize: 12,
    color: '#777',
    marginBottom: 4,
  },
  phoneValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#20244A',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  callButton: {
    flex: 1,
    backgroundColor: '#159B78',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  mutedCallButton: {
    backgroundColor: '#94A3B8',
  },
  chatButton: {
    flex: 1,
    backgroundColor: '#5146E5',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#20244A',
    marginBottom: 6,
  },
  helperCopy: {
    fontSize: 13,
    color: '#777',
    marginBottom: 12,
    lineHeight: 19,
  },
  input: {
    backgroundColor: '#F5F7FF',
    borderWidth: 1,
    borderColor: '#E1E3EF',
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
    marginBottom: 12,
  },
  savePhoneButton: {
    flex: 1,
    backgroundColor: '#5146E5',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#EEEDFF',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#5146E5',
    fontWeight: 'bold',
  },
  myPhoneBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  myPhoneText: {
    color: '#20244A',
    fontSize: 13,
    fontWeight: '600',
  },
  editPhoneLink: {
    color: '#5146E5',
    fontSize: 13,
    fontWeight: 'bold',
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
  errorCard: {
    backgroundColor: '#FFFFFF',
    margin: 20,
    padding: 28,
    borderRadius: 18,
    alignItems: 'center',
    elevation: 3,
  },
  errorIcon: {
    fontSize: 42,
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#20244A',
    marginBottom: 8,
  },
  errorDescription: {
    fontSize: 14,
    color: '#777',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 20,
  },
  primaryButton: {
    backgroundColor: '#5146E5',
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  disabled: {
    opacity: 0.6,
  },
});
