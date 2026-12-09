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
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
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
  const { colors } = useNeedMateTheme();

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
        <Text style={styles.headerTitle}>Contact &amp; Details</Text>
        <View style={{ width: 70 }} />
      </LinearGradient>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading contact details...
          </Text>
        </View>
      ) : errorMessage || !request ? (
        <View
          style={[
            styles.errorCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="lock-closed-outline"
            size={40}
            color={colors.primary}
          />
          <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
            Unable to View Details
          </Text>
          <Text
            style={[styles.errorDescription, { color: colors.textSecondary }]}
          >
            {errorMessage || 'Contact details are unavailable.'}
          </Text>
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            onPress={() => router.back()}
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Contact Profile Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.roleBadge,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Text style={[styles.roleBadgeText, { color: colors.primary }]}>
                {otherRole}
              </Text>
            </View>

            <Text style={[styles.contactName, { color: colors.textPrimary }]}>
              {otherName}
            </Text>

            <View
              style={[styles.phoneBox, { backgroundColor: colors.background }]}
            >
              <Text
                style={[styles.phoneLabel, { color: colors.textSecondary }]}
              >
                Phone Number
              </Text>
              <Text style={[styles.phoneValue, { color: colors.textPrimary }]}>
                {otherPhone || 'Not provided yet'}
              </Text>
            </View>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[
                  styles.callButton,
                  {
                    backgroundColor: otherPhone
                      ? colors.success
                      : colors.textSecondary,
                  },
                ]}
                onPress={() => void handleCall()}
              >
                <View style={styles.iconTextRow}>
                  <Ionicons name="call" size={16} color="#FFFFFF" />
                  <Text style={styles.actionButtonText}>Call</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.chatButton, { backgroundColor: colors.primary }]}
                onPress={handleOpenChat}
              >
                <View style={styles.iconTextRow}>
                  <Ionicons name="chatbubble" size={16} color="#FFFFFF" />
                  <Text style={styles.actionButtonText}>Chat</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Current User Phone Setup / Update Card */}
          {!hasMyPhone || editingMyPhone ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text
                style={[styles.sectionHeading, { color: colors.textPrimary }]}
              >
                {hasMyPhone
                  ? 'Update Your Phone Number'
                  : 'Add Your Phone Number'}
              </Text>
              <Text
                style={[styles.helperCopy, { color: colors.textSecondary }]}
              >
                Share your phone number so {otherName} can reach you for this
                request.
              </Text>

              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="e.g. +94771234567"
                placeholderTextColor={colors.textSecondary}
                value={myPhoneInput}
                onChangeText={setMyPhoneInput}
                keyboardType="phone-pad"
              />

              <View style={styles.buttonRow}>
                {hasMyPhone && (
                  <TouchableOpacity
                    style={[
                      styles.cancelButton,
                      { backgroundColor: colors.secondarySoft },
                    ]}
                    onPress={() => setEditingMyPhone(false)}
                    disabled={savingPhone}
                  >
                    <Text
                      style={[
                        styles.cancelButtonText,
                        { color: colors.textPrimary },
                      ]}
                    >
                      Cancel
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[
                    styles.savePhoneButton,
                    { backgroundColor: colors.primary },
                    savingPhone && styles.disabled,
                  ]}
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
            <View
              style={[
                styles.myPhoneBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.myPhoneText, { color: colors.textPrimary }]}>
                Your shared phone: {myPhoneInput}
              </Text>
              <TouchableOpacity onPress={() => setEditingMyPhone(true)}>
                <Text style={[styles.editPhoneLink, { color: colors.primary }]}>
                  Edit
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Request Summary Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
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
                {request.category}
              </Text>
              <Text
                style={[
                  styles.status,
                  {
                    color:
                      request.status === 'COMPLETED'
                        ? colors.primary
                        : colors.warning,
                  },
                ]}
              >
                ● {request.status}
              </Text>
            </View>

            <Text style={[styles.requestTitle, { color: colors.textPrimary }]}>
              {request.title}
            </Text>
            <Text
              style={[styles.description, { color: colors.textSecondary }]}
            >
              {request.description}
            </Text>

            <View
              style={[styles.metaBox, { backgroundColor: colors.background }]}
            >
              <View style={styles.infoRow}>
                <View style={styles.infoLabelRow}>
                  <Ionicons
                    name="location-outline"
                    size={15}
                    color={colors.primary}
                  />
                  <Text
                    style={[styles.infoLabel, { color: colors.textSecondary }]}
                  >
                    Location
                  </Text>
                </View>
                <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
                  {request.location}
                </Text>
              </View>

              {typeof request.latitude === 'number' &&
                typeof request.longitude === 'number' && (
                  <View style={styles.infoRow}>
                    <View style={styles.infoLabelRow}>
                      <Ionicons
                        name="pin-outline"
                        size={15}
                        color={colors.primary}
                      />
                      <Text
                        style={[
                          styles.infoLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Coordinates
                      </Text>
                    </View>
                    <Text
                      style={[styles.infoValue, { color: colors.textPrimary }]}
                    >
                      {formatCoordinates(request.latitude, request.longitude)}
                    </Text>
                  </View>
                )}

              <View style={styles.infoRow}>
                <View style={styles.infoLabelRow}>
                  <Ionicons
                    name="calendar-outline"
                    size={15}
                    color={colors.primary}
                  />
                  <Text
                    style={[styles.infoLabel, { color: colors.textSecondary }]}
                  >
                    Needed Date
                  </Text>
                </View>
                <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
                  {request.neededDate}
                </Text>
              </View>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  card: {
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 14,
    elevation: 3,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 10,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  contactName: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 12,
  },
  phoneBox: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  phoneLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  phoneValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  callButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  chatButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  helperCopy: {
    fontSize: 13,
    marginBottom: 12,
    lineHeight: 19,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
    marginBottom: 12,
  },
  savePhoneButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontWeight: '700',
  },
  myPhoneBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  myPhoneText: {
    fontSize: 13,
    fontWeight: '600',
  },
  editPhoneLink: {
    fontSize: 13,
    fontWeight: '700',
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
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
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
  errorCard: {
    margin: 20,
    padding: 28,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    elevation: 3,
  },
  errorIcon: {
    fontSize: 42,
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 8,
  },
  errorDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 20,
  },
  primaryButton: {
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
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
