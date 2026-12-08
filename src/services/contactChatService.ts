import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { db, storage } from '@/firebase/config';
import { getUserProfile } from '@/services/authService';
import type { ChatMessage, Conversation, RequestContact } from '@/types/chat';
import type { HelpRequest } from '@/types/request';

export const isAuthorizedForRequestCommunication = (
  request: HelpRequest | null,
  uid?: string | null
): boolean => {
  if (!request || !uid) return false;
  if (request.status !== 'ACCEPTED' && request.status !== 'COMPLETED') {
    return false;
  }
  return request.userId === uid || request.acceptedBy === uid;
};

export const getRequestContact = async (
  requestId: string
): Promise<RequestContact | null> => {
  const snapshot = await getDoc(doc(db, 'requestContacts', requestId));
  if (!snapshot.exists()) {
    return null;
  }
  return snapshot.data() as RequestContact;
};

export const syncParticipantContact = async (
  request: HelpRequest,
  uid: string,
  fallbackName: string
): Promise<RequestContact | null> => {
  if (!request.id) return null;

  const isOwner = request.userId === uid;
  const isHelper = request.acceptedBy === uid;
  if (!isOwner && !isHelper) {
    throw new Error('You are not authorized to access contact details for this request.');
  }

  const profile = await getUserProfile(uid).catch(() => null);
  const phone = profile?.phone?.trim() || '';
  const name = profile?.name?.trim() || fallbackName || 'NeedMate User';
  const now = new Date().toISOString();

  const contactRef = doc(db, 'requestContacts', request.id);
  const existingSnap = await getDoc(contactRef).catch(() => null);

  if (existingSnap && existingSnap.exists()) {
    if (isOwner) {
      await updateDoc(contactRef, {
        ownerName: name,
        ownerPhone: phone,
        updatedAt: now,
      });
    } else {
      await updateDoc(contactRef, {
        helperId: uid,
        helperName: name,
        helperPhone: phone,
        updatedAt: now,
      });
    }
  } else {
    if (isOwner) {
      await setDoc(contactRef, {
        requestId: request.id,
        ownerId: request.userId,
        ownerName: name,
        ownerPhone: phone,
        updatedAt: now,
      });
    } else if (
      request.status === 'ACCEPTED' ||
      request.status === 'COMPLETED'
    ) {
      await setDoc(contactRef, {
        requestId: request.id,
        ownerId: request.userId,
        ownerName: request.userName,
        helperId: uid,
        helperName: name,
        helperPhone: phone,
        updatedAt: now,
      });
    }
  }

  return getRequestContact(request.id);
};

export const ensureConversation = async (
  request: HelpRequest
): Promise<Conversation> => {
  if (!request.id || !request.acceptedBy) {
    throw new Error('Conversation is only available for accepted requests.');
  }

  if (request.status !== 'ACCEPTED' && request.status !== 'COMPLETED') {
    throw new Error('Conversation is only available for accepted requests.');
  }

  const conversationRef = doc(db, 'conversations', request.id);
  const existing = await getDoc(conversationRef);

  if (existing.exists()) {
    return existing.data() as Conversation;
  }

  const conversation: Conversation = {
    id: request.id,
    requestId: request.id,
    requestTitle: request.title?.trim() || 'Help Request',
    ownerId: request.userId,
    ownerName: request.userName?.trim() || 'Request Owner',
    helperId: request.acceptedBy,
    helperName: request.acceptedByName?.trim() || 'Helper',
    participants: [request.userId, request.acceptedBy],
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(conversationRef, conversation);
    return conversation;
  } catch (error) {
    // Handle concurrent creation by the other participant.
    const retryExisting = await getDoc(conversationRef).catch(() => null);
    if (retryExisting && retryExisting.exists()) {
      return retryExisting.data() as Conversation;
    }
    throw error;
  }
};

export const uploadChatImage = async (
  requestId: string,
  senderId: string,
  imageUri: string
): Promise<string> => {
  const response = await fetch(imageUri);
  if (!response.ok) {
    throw new Error('Unable to read the selected image file.');
  }

  const blob = await response.blob();
  const maxBytes = 10 * 1024 * 1024;
  if (blob.size > maxBytes) {
    (blob as Blob & { close?: () => void }).close?.();
    throw new Error('Image is too large. Please choose an image under 10 MB.');
  }

  const contentType =
    blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
  const extension = contentType.split('/')[1] || 'jpg';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const storageRef = ref(
    storage,
    `chatImages/${requestId}/${senderId}/${fileName}`
  );

  try {
    await uploadBytes(storageRef, blob, { contentType });
    return await getDownloadURL(storageRef);
  } finally {
    (blob as Blob & { close?: () => void }).close?.();
  }
};

export const sendChatMessage = async (
  requestId: string,
  senderId: string,
  senderName: string,
  text: string
): Promise<void> => {
  const trimmedText = text.trim();
  if (!trimmedText) {
    return;
  }

  const now = new Date().toISOString();
  const messagesCollection = collection(
    db,
    'conversations',
    requestId,
    'messages'
  );

  await addDoc(messagesCollection, {
    conversationId: requestId,
    senderId,
    senderName: senderName || 'User',
    type: 'text',
    text: trimmedText,
    createdAt: now,
  });

  await updateDoc(doc(db, 'conversations', requestId), {
    lastMessage: trimmedText,
    lastMessageSenderId: senderId,
    lastMessageAt: now,
  });
};

export const sendImageMessage = async (
  requestId: string,
  senderId: string,
  senderName: string,
  imageUri: string,
  caption = ''
): Promise<void> => {
  const imageUrl = await uploadChatImage(requestId, senderId, imageUri);
  const trimmedCaption = caption.trim();
  const now = new Date().toISOString();
  const messagesCollection = collection(
    db,
    'conversations',
    requestId,
    'messages'
  );

  await addDoc(messagesCollection, {
    conversationId: requestId,
    senderId,
    senderName: senderName || 'User',
    type: 'image',
    text: trimmedCaption,
    imageUrl,
    createdAt: now,
  });

  await updateDoc(doc(db, 'conversations', requestId), {
    lastMessage: trimmedCaption ? `Photo: ${trimmedCaption}` : 'Photo',
    lastMessageSenderId: senderId,
    lastMessageAt: now,
  });
};

export const subscribeToMessages = (
  requestId: string,
  onMessages: (messages: ChatMessage[]) => void,
  onError: (error: Error) => void
): Unsubscribe => {
  const messagesQuery = query(
    collection(db, 'conversations', requestId, 'messages'),
    orderBy('createdAt', 'asc')
  );

  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      const items = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      })) as ChatMessage[];
      onMessages(items);
    },
    (error) => {
      onError(error);
    }
  );
};
