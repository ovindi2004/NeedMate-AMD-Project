import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { ChatImageMessage } from '@/components/ChatImageMessage';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import { isValidPhoneNumber, normalizePhoneNumber } from '@/services/authService';
import {
  ensureConversation,
  getRequestContact,
  isAuthorizedForRequestCommunication,
  sendChatMessage,
  sendImageMessage,
  subscribeToMessages,
  syncParticipantContact,
} from '@/services/contactChatService';
import { getRequestById } from '@/services/requestService';
import type { ChatMessage } from '@/types/chat';
import type { HelpRequest } from '@/types/request';
import { showAlert, showConfirm } from '@/utils/alert';
import {
  formatCoordinates,
  formatReadableAddress,
} from '@/utils/locationSelection';

const formatMessageTime = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const getInitials = (name?: string | null): string => {
  const clean = (name || 'NM').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

export default function ChatScreen() {
  const { id, requestId: requestIdParam } = useLocalSearchParams<{
    id?: string;
    requestId?: string;
  }>();
  const { user, loading: authLoading } = useAuth();
  const { colors } = useNeedMateTheme();

  const rawId = id ?? requestIdParam;
  const requestId = Array.isArray(rawId) ? rawId[0] : rawId;
  const listRef = useRef<FlatList<ChatMessage> | null>(null);

  const [request, setRequest] = useState<HelpRequest | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageText, setMessageText] = useState('');
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [pickingImage, setPickingImage] = useState(false);
  const [sharingLocation, setSharingLocation] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }

    if (!requestId) {
      setErrorMessage('Conversation ID is missing.');
      setLoading(false);
      return;
    }

    let isMounted = true;
    let unsubscribe: (() => void) | undefined;

    const initChat = async () => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const fetchedRequest = await getRequestById(requestId);
        if (!isMounted) return;

        if (!fetchedRequest) {
          setErrorMessage('This help request no longer exists.');
          setLoading(false);
          return;
        }

        if (!isAuthorizedForRequestCommunication(fetchedRequest, user.uid)) {
          setErrorMessage(
            'Access denied. Only the request owner and accepted helper can access this chat.'
          );
          setLoading(false);
          return;
        }

        setRequest(fetchedRequest);
        await ensureConversation(fetchedRequest);

        // Best-effort contact sync so Voice Call works without opening Contact & Details first.
        const fallbackName =
          user.displayName || user.email || 'NeedMate User';
        void syncParticipantContact(
          fetchedRequest,
          user.uid,
          fallbackName
        ).catch(() => null);

        if (!isMounted) return;

        unsubscribe = subscribeToMessages(
          requestId,
          (nextMessages) => {
            if (!isMounted) return;
            setMessages(nextMessages);
            setLoading(false);
          },
          (err: any) => {
            if (!isMounted) return;
            const isPermissionError =
              err?.code === 'permission-denied' ||
              String(err?.message || '').toLowerCase().includes('permission');
            setErrorMessage(
              isPermissionError
                ? 'Missing Firestore permissions for chat. Please publish the latest firestore.rules in Firebase Console and try again.'
                : err?.message || 'Unable to load conversation messages.'
            );
            setLoading(false);
          }
        );
      } catch (error: any) {
        if (!isMounted) return;
        const isPermissionError =
          error?.code === 'permission-denied' ||
          String(error?.message || '').toLowerCase().includes('permission');
        setErrorMessage(
          isPermissionError
            ? 'Missing Firestore permissions for chat. Please publish the latest firestore.rules in Firebase Console and try again.'
            : error?.message || 'Unable to open this conversation.'
        );
        setLoading(false);
      }
    };

    void initChat();

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
  }, [authLoading, requestId, user]);

  const scrollToEnd = useCallback(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 60);
    }
  }, [messages.length]);

  useEffect(() => {
    scrollToEnd();
  }, [scrollToEnd]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    void ImagePicker.getPendingResultAsync()
      .then((pending) => {
        if (!active || !pending || 'code' in pending) return;
        if (!pending.canceled && pending.assets?.[0]?.uri) {
          setSelectedImageUri(pending.assets[0].uri);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const isOwner = Boolean(request && user && request.userId === user.uid);
  const otherName = isOwner
    ? request?.acceptedByName || 'Accepted Helper'
    : request?.userName || 'Request Owner';

  const handleCallParticipant = async () => {
    if (!request?.id) return;
    try {
      const contact = await getRequestContact(request.id);
      const phone = isOwner
        ? contact?.helperPhone?.trim() || ''
        : contact?.ownerPhone?.trim() || '';

      if (!phone) {
        showAlert(
          'Phone Unavailable',
          `${otherName} has not added a phone number yet. You can check Contact & Details or message them in Chat.`
        );
        return;
      }

      const cleaned = normalizePhoneNumber(phone);
      if (!isValidPhoneNumber(cleaned)) {
        showAlert('Invalid Phone', `Cannot dial ${phone}.`);
        return;
      }

      const telUrl = `tel:${cleaned}`;
      try {
        await Linking.openURL(telUrl);
      } catch {
        showAlert('Dialer Unavailable', `Phone number: ${phone}`);
      }
    } catch {
      showAlert('Call Failed', 'Unable to open phone dialer.');
    }
  };

  const handleVideoCallNotice = () => {
    showAlert(
      'Video Calling Unavailable',
      'In-app video calling is not configured yet (requires a calling SDK such as Agora, ZegoCloud, Daily, or WebRTC signaling). Please use the phone Call button or Chat to coordinate.'
    );
  };

  const handlePickFromGallery = async () => {
    if (pickingImage || sending) return;

    if (Platform.OS === 'web') {
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
        });
        if (!result.canceled && result.assets?.[0]?.uri) {
          setSelectedImageUri(result.assets[0].uri);
        }
      } catch (error: any) {
        showAlert(
          'Gallery Error',
          error?.message || 'Unable to select an image from gallery.'
        );
      }
      return;
    }

    try {
      setPickingImage(true);
      const existing = await ImagePicker.getMediaLibraryPermissionsAsync();
      const permission = existing.granted
        ? existing
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        if (!permission.canAskAgain) {
          showConfirm(
            'Permission Required',
            'Photo library access is disabled. Open device settings to allow photo access for NeedMate.',
            () => {
              void Linking.openSettings();
            },
            'Open Settings'
          );
        } else {
          showAlert(
            'Permission Required',
            'Please allow photo library access to select an image.'
          );
        }
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setSelectedImageUri(result.assets[0].uri);
      }
    } catch (error: any) {
      showAlert(
        'Gallery Error',
        error?.message || 'Unable to select an image from gallery.'
      );
    } finally {
      setPickingImage(false);
    }
  };

  const handleCaptureFromCamera = async () => {
    if (pickingImage || sending) return;

    if (Platform.OS === 'web') {
      try {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.7,
        });
        if (!result.canceled && result.assets?.[0]?.uri) {
          setSelectedImageUri(result.assets[0].uri);
        }
      } catch (error: any) {
        showAlert(
          'Camera Error',
          error?.message || 'Unable to capture a photo with the camera.'
        );
      }
      return;
    }

    try {
      setPickingImage(true);
      const existing = await ImagePicker.getCameraPermissionsAsync();
      const permission = existing.granted
        ? existing
        : await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        if (!permission.canAskAgain) {
          showConfirm(
            'Permission Required',
            'Camera access is disabled. Open device settings to allow camera access for NeedMate.',
            () => {
              void Linking.openSettings();
            },
            'Open Settings'
          );
        } else {
          showAlert(
            'Permission Required',
            'Please allow camera access to take a photo.'
          );
        }
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setSelectedImageUri(result.assets[0].uri);
      }
    } catch (error: any) {
      showAlert(
        'Camera Error',
        error?.message || 'Unable to capture a photo with the camera.'
      );
    } finally {
      setPickingImage(false);
    }
  };

  const handleShareLiveLocation = async () => {
    if (!user || !requestId || sharingLocation || sending) return;

    try {
      setSharingLocation(true);
      if (Platform.OS !== 'web') {
        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (!servicesEnabled) {
          showAlert(
            'GPS Disabled',
            'Please turn on GPS / Location services to share your live location.'
          );
          return;
        }
      }

      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        showAlert(
          'Permission Required',
          'Location permission is required to share your live location.'
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = position.coords;
      const places = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      }).catch(() => []);
      const address = formatReadableAddress(places[0], latitude, longitude);

      await sendChatMessage(
        requestId,
        user.uid,
        user.displayName || user.email || 'NeedMate User',
        `Live Location: ${address} (${formatCoordinates(latitude, longitude)})`
      );
    } catch (error: any) {
      showAlert(
        'Location Error',
        error?.message || 'Unable to share your current location.'
      );
    } finally {
      setSharingLocation(false);
    }
  };

  const handleSend = async () => {
    const trimmed = messageText.trim();
    if ((!trimmed && !selectedImageUri) || !user || !requestId || sending) {
      return;
    }

    const imageToSend = selectedImageUri;
    const senderName = user.displayName || user.email || 'NeedMate User';

    try {
      setSending(true);
      setMessageText('');
      if (imageToSend) {
        setSelectedImageUri(null);
        await sendImageMessage(
          requestId,
          user.uid,
          senderName,
          imageToSend,
          trimmed
        );
      } else {
        await sendChatMessage(requestId, user.uid, senderName, trimmed);
      }
    } catch (error: any) {
      setMessageText(trimmed);
      if (imageToSend) {
        setSelectedImageUri(imageToSend);
      }
      showAlert(
        'Send Failed',
        error?.message || 'Unable to send your message.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.headerBackground }]}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Navy Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: colors.headerBackground },
          ]}
        >
          <TouchableOpacity
            style={styles.backTouch}
            onPress={() => router.back()}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <View
            style={[styles.avatarCircle, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.avatarText}>{getInitials(otherName)}</Text>
          </View>

          <TouchableOpacity
            style={styles.headerCenter}
            onPress={() => {
              if (request?.id) {
                router.push({
                  pathname: '/contact-details',
                  params: { id: request.id },
                });
              }
            }}
          >
            <Text style={styles.headerTitle} numberOfLines={1}>
              {request ? otherName : 'NeedMate Chat'}
            </Text>
            <View style={styles.onlineRow}>
              <Ionicons name="ellipse" size={8} color="#22A447" />
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {request ? `Active • ${request.title}` : 'Connecting...'}
              </Text>
            </View>
          </TouchableOpacity>

          {request?.id && (
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerIconBtn}
                onPress={() => void handleCallParticipant()}
                accessibilityLabel="Call participant"
              >
                <Ionicons name="call" size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerIconBtn}
                onPress={handleVideoCallNotice}
                accessibilityLabel="Video call"
              >
                <Ionicons name="videocam" size={19} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {authLoading || loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
              Loading messages...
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
              Chat Unavailable
            </Text>
            <Text
              style={[styles.errorDescription, { color: colors.textSecondary }]}
            >
              {errorMessage || 'You cannot access this conversation.'}
            </Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: colors.primary }]}
              onPress={() => router.back()}
            >
              <Text style={styles.retryButtonText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item, index) =>
                item.id || `${item.createdAt}-${index}`
              }
              contentContainerStyle={[
                styles.messagesContent,
                messages.length === 0 && styles.emptyListContent,
              ]}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={scrollToEnd}
              ListEmptyComponent={
                <View
                  style={[
                    styles.emptyCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="chatbubbles-outline"
                    size={40}
                    color={colors.primary}
                  />
                  <Text
                    style={[styles.emptyTitle, { color: colors.textPrimary }]}
                  >
                    No Messages Yet
                  </Text>
                  <Text
                    style={[
                      styles.emptyDescription,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Start chatting with {otherName} to coordinate this request.
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const isSent = item.senderId === user?.uid;
                return (
                  <View
                    style={[
                      styles.messageRow,
                      isSent ? styles.sentRow : styles.receivedRow,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        isSent
                          ? [
                              styles.sentBubble,
                              { backgroundColor: colors.bubbleSent },
                            ]
                          : [
                              styles.receivedBubble,
                              {
                                backgroundColor: colors.bubbleReceived,
                                borderColor: colors.border,
                              },
                            ],
                      ]}
                    >
                      <Text
                        style={[
                          styles.senderName,
                          {
                            color: isSent
                              ? colors.bubbleSentMeta
                              : colors.primary,
                          },
                        ]}
                      >
                        {isSent ? 'You' : item.senderName}
                      </Text>

                      {Boolean(item.imageUrl) && (
                        <ChatImageMessage
                          uri={item.imageUrl!}
                          isSent={isSent}
                        />
                      )}

                      {Boolean(item.text) && (
                        <Text
                          style={[
                            styles.messageText,
                            {
                              color: isSent
                                ? colors.bubbleSentText
                                : colors.bubbleReceivedText,
                            },
                            Boolean(item.imageUrl) && styles.captionSpacing,
                          ]}
                        >
                          {item.text}
                        </Text>
                      )}

                      <Text
                        style={[
                          styles.timestamp,
                          {
                            color: isSent
                              ? colors.bubbleSentMeta
                              : colors.bubbleReceivedMeta,
                          },
                        ]}
                      >
                        {formatMessageTime(item.createdAt)}
                      </Text>
                    </View>
                  </View>
                );
              }}
            />

            {selectedImageUri && (
              <View
                style={[
                  styles.previewBar,
                  {
                    backgroundColor: colors.surface,
                    borderTopColor: colors.border,
                  },
                ]}
              >
                <Image
                  source={{ uri: selectedImageUri }}
                  style={styles.previewThumbnail}
                />
                <View style={styles.previewInfo}>
                  <Text
                    style={[styles.previewTitle, { color: colors.textPrimary }]}
                  >
                    {sending ? 'Uploading photo...' : 'Photo selected'}
                  </Text>
                  <Text
                    style={[
                      styles.previewSubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {sending
                      ? 'Please wait while your photo uploads'
                      : 'Ready to share in this chat'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.removePreviewButton,
                    { backgroundColor: colors.dangerSoft },
                  ]}
                  onPress={() => setSelectedImageUri(null)}
                  disabled={sending}
                >
                  <Ionicons name="close" size={16} color={colors.danger} />
                </TouchableOpacity>
              </View>
            )}

            <View
              style={[
                styles.composer,
                {
                  backgroundColor: colors.surface,
                  borderTopColor: colors.border,
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.mediaButton,
                  { backgroundColor: colors.primarySoft },
                  (pickingImage || sending) && styles.sendDisabled,
                ]}
                onPress={() => void handlePickFromGallery()}
                disabled={pickingImage || sending}
                accessibilityLabel="Attach photo from gallery"
              >
                {pickingImage ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : (
                  <Ionicons name="attach" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.mediaButton,
                  { backgroundColor: colors.primarySoft },
                  (pickingImage || sending) && styles.sendDisabled,
                ]}
                onPress={() => void handleCaptureFromCamera()}
                disabled={pickingImage || sending}
                accessibilityLabel="Take photo with camera"
              >
                <Ionicons
                  name="camera-outline"
                  size={20}
                  color={colors.primary}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.mediaButton,
                  { backgroundColor: colors.successSoft },
                  (sharingLocation || sending) && styles.sendDisabled,
                ]}
                onPress={() => void handleShareLiveLocation()}
                disabled={sharingLocation || sending}
                accessibilityLabel="Share live location"
              >
                {sharingLocation ? (
                  <ActivityIndicator color={colors.success} size="small" />
                ) : (
                  <Ionicons
                    name="location-outline"
                    size={20}
                    color={colors.success}
                  />
                )}
              </TouchableOpacity>

              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Type a message..."
                placeholderTextColor={colors.textSecondary}
                value={messageText}
                onChangeText={setMessageText}
                multiline
                maxLength={2000}
              />

              <TouchableOpacity
                style={[
                  styles.sendButton,
                  { backgroundColor: colors.primary },
                  ((!messageText.trim() && !selectedImageUri) || sending) &&
                    styles.sendDisabled,
                ]}
                onPress={() => void handleSend()}
                disabled={(!messageText.trim() && !selectedImageUri) || sending}
              >
                {sending ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Ionicons name="send" size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backTouch: {
    paddingVertical: 4,
    paddingRight: 4,
  },
  backButton: {
    color: '#F5820B',
    fontSize: 22,
    fontWeight: '800',
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  onlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#22A447',
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconText: {
    fontSize: 16,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 20,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyCard: {
    padding: 28,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    elevation: 2,
  },
  emptyIcon: {
    fontSize: 38,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyDescription: {
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  messageRow: {
    marginBottom: 10,
    flexDirection: 'row',
  },
  sentRow: {
    justifyContent: 'flex-end',
  },
  receivedRow: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  sentBubble: {
    borderBottomRightRadius: 4,
  },
  receivedBubble: {
    borderWidth: 1,
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 3,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  captionSpacing: {
    marginTop: 6,
  },
  timestamp: {
    fontSize: 10,
    marginTop: 5,
    textAlign: 'right',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 6,
  },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 12,
  },
  previewThumbnail: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  previewInfo: {
    flex: 1,
  },
  previewTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  removePreviewButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removePreviewText: {
    fontWeight: '700',
    fontSize: 14,
  },
  mediaButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mediaButtonText: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 15,
    maxHeight: 110,
  },
  sendButton: {
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendDisabled: {
    opacity: 0.5,
  },
  sendText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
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
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
