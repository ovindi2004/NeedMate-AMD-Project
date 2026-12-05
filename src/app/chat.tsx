import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import {
  ensureConversation,
  isAuthorizedForRequestCommunication,
  sendChatMessage,
  subscribeToMessages,
} from '@/services/contactChatService';
import { getRequestById } from '@/services/requestService';
import type { ChatMessage } from '@/types/chat';
import type { HelpRequest } from '@/types/request';
import { showAlert } from '@/utils/alert';

const formatMessageTime = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user, loading: authLoading } = useAuth();

  const requestId = Array.isArray(id) ? id[0] : id;
  const listRef = useRef<FlatList<ChatMessage> | null>(null);

  const [request, setRequest] = useState<HelpRequest | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageText, setMessageText] = useState('');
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

        if (!isMounted) return;

        unsubscribe = subscribeToMessages(
          requestId,
          (nextMessages) => {
            if (!isMounted) return;
            setMessages(nextMessages);
            setLoading(false);
          },
          (err) => {
            if (!isMounted) return;
            setErrorMessage(
              err?.message || 'Unable to load conversation messages.'
            );
            setLoading(false);
          }
        );
      } catch (error: any) {
        if (!isMounted) return;
        setErrorMessage(
          error?.message || 'Unable to open this conversation.'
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

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const isOwner = Boolean(request && user && request.userId === user.uid);
  const otherName = isOwner
    ? request?.acceptedByName || 'Accepted Helper'
    : request?.userName || 'Request Owner';

  const handleSend = async () => {
    const trimmed = messageText.trim();
    if (!trimmed || !user || !requestId || sending) {
      return;
    }

    try {
      setSending(true);
      setMessageText('');
      await sendChatMessage(
        requestId,
        user.uid,
        user.displayName || user.email || 'NeedMate User',
        trimmed
      );
    } catch (error: any) {
      setMessageText(trimmed);
      showAlert(
        'Send Failed',
        error?.message || 'Unable to send your message.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backTouch}
            onPress={() => router.back()}
          >
            <Text style={styles.backButton}>← Back</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {request ? otherName : 'NeedMate Chat'}
            </Text>
            {request && (
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {request.title}
              </Text>
            )}
          </View>

          {request?.id ? (
            <TouchableOpacity
              style={styles.detailsPill}
              onPress={() =>
                router.push({
                  pathname: '/contact-details',
                  params: { id: request.id! },
                })
              }
            >
              <Text style={styles.detailsPillText}>Contact</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        {authLoading || loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#5146E5" />
            <Text style={styles.loadingText}>Loading messages...</Text>
          </View>
        ) : errorMessage || !request ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorIcon}>🔒</Text>
            <Text style={styles.errorTitle}>Chat Unavailable</Text>
            <Text style={styles.errorDescription}>
              {errorMessage || 'You cannot access this conversation.'}
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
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
              keyExtractor={(item, index) => item.id || `${item.createdAt}-${index}`}
              contentContainerStyle={[
                styles.messagesContent,
                messages.length === 0 && styles.emptyListContent,
              ]}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={scrollToEnd}
              ListEmptyComponent={
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyIcon}>💬</Text>
                  <Text style={styles.emptyTitle}>No Messages Yet</Text>
                  <Text style={styles.emptyDescription}>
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
                        isSent ? styles.sentBubble : styles.receivedBubble,
                      ]}
                    >
                      <Text
                        style={[
                          styles.senderName,
                          isSent
                            ? styles.sentSenderName
                            : styles.receivedSenderName,
                        ]}
                      >
                        {isSent ? 'You' : item.senderName}
                      </Text>

                      <Text
                        style={[
                          styles.messageText,
                          isSent ? styles.sentText : styles.receivedText,
                        ]}
                      >
                        {item.text}
                      </Text>

                      <Text
                        style={[
                          styles.timestamp,
                          isSent
                            ? styles.sentTimestamp
                            : styles.receivedTimestamp,
                        ]}
                      >
                        {formatMessageTime(item.createdAt)}
                      </Text>
                    </View>
                  </View>
                );
              }}
            />

            <View style={styles.composer}>
              <TextInput
                style={styles.input}
                placeholder="Type a message..."
                placeholderTextColor="#94A3B8"
                value={messageText}
                onChangeText={setMessageText}
                multiline
                maxLength={2000}
              />

              <TouchableOpacity
                style={[
                  styles.sendButton,
                  (!messageText.trim() || sending) && styles.sendDisabled,
                ]}
                onPress={() => void handleSend()}
                disabled={!messageText.trim() || sending}
              >
                {sending ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.sendText}>Send</Text>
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
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E1E3EF',
  },
  backTouch: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButton: {
    color: '#5146E5',
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerCenter: {
    flex: 1,
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#20244A',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#777',
    marginTop: 2,
  },
  detailsPill: {
    backgroundColor: '#EEEDFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  detailsPillText: {
    color: '#5146E5',
    fontSize: 12,
    fontWeight: 'bold',
  },
  headerSpacer: {
    width: 60,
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
  messagesContent: {
    padding: 16,
    paddingBottom: 20,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 28,
    borderRadius: 18,
    alignItems: 'center',
    elevation: 2,
  },
  emptyIcon: {
    fontSize: 38,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#20244A',
  },
  emptyDescription: {
    color: '#777',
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
    borderRadius: 16,
  },
  sentBubble: {
    backgroundColor: '#5146E5',
    borderBottomRightRadius: 4,
  },
  receivedBubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E3EF',
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  sentSenderName: {
    color: '#D8D6FF',
  },
  receivedSenderName: {
    color: '#5146E5',
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  sentText: {
    color: '#FFFFFF',
  },
  receivedText: {
    color: '#20244A',
  },
  timestamp: {
    fontSize: 10,
    marginTop: 5,
    textAlign: 'right',
  },
  sentTimestamp: {
    color: '#E0DEFF',
  },
  receivedTimestamp: {
    color: '#888',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#E1E3EF',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#F5F7FF',
    borderWidth: 1,
    borderColor: '#E1E3EF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 110,
    color: '#20244A',
  },
  sendButton: {
    backgroundColor: '#5146E5',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendDisabled: {
    opacity: 0.5,
  },
  sendText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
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
  retryButton: {
    backgroundColor: '#5146E5',
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});
