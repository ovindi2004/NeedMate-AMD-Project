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

const readImageAsBlob = async (imageUri: string): Promise<Blob> => {
  try {
    const response = await fetch(imageUri);
    if (response.ok) {
      const blob = await response.blob();
      if (blob && blob.size > 0) {
        return blob;
      }
      (blob as Blob & { close?: () => void }).close?.();
    }
  } catch {
    // Fall back to XMLHttpRequest for local file:// or content:// URIs on React Native.
  }

  return await new Promise<Blob>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      if (xhr.response && xhr.response.size > 0) {
        resolve(xhr.response as Blob);
      } else {
        reject(new Error('Unable to read the selected image file.'));
      }
    };
    xhr.onerror = () => {
      reject(new Error('Unable to read the selected image file.'));
    };
    xhr.responseType = 'blob';
    xhr.open('GET', imageUri, true);
    xhr.send(null);
  });
};

const uploadToCloudinary = async (
  imageUri: string,
  cloudName: string,
  uploadPreset: string
): Promise<string> => {
  const formData = new FormData();
  const isWebDataOrBlobUri =
    imageUri.startsWith('data:') || imageUri.startsWith('blob:');

  if (isWebDataOrBlobUri) {
    const blob = await readImageAsBlob(imageUri);
    formData.append('file', blob, `chat-${Date.now()}.jpg`);
  } else {
    const uriParts = imageUri.split('.');
    const rawExt =
      uriParts.length > 1
        ? uriParts[uriParts.length - 1].split('?')[0].toLowerCase()
        : 'jpg';
    const ext = rawExt === 'png' || rawExt === 'webp' ? rawExt : 'jpg';
    const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

    formData.append('file', {
      uri: imageUri,
      type: mimeType,
      name: `chat-${Date.now()}.${ext}`,
    } as unknown as Blob);
  }

  formData.append('upload_preset', uploadPreset);
  formData.append('folder', 'needmate/chat');

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  const data = (await response.json().catch(() => null)) as
    | { secure_url?: string; error?: { message?: string } }
    | null;

  if (!response.ok || !data?.secure_url) {
    throw new Error(
      data?.error?.message ||
        'Image upload failed on Cloudinary. Check your cloud name and unsigned upload preset.'
    );
  }

  return data.secure_url;
};

const mapFirebaseStorageError = (error: unknown): Error => {
  const err = error as { code?: string; message?: string } | null;
  const code = err?.code || '';

  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return new Error(
      'Photo upload was blocked by Firebase Storage rules. Deploy storage.rules or configure Cloudinary in .env.'
    );
  }

  if (
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/unknown'
  ) {
    return new Error(
      'Firebase Storage is not provisioned (requires Blaze billing plan in Firebase Console). Enable Firebase Storage or configure Cloudinary in .env for free image uploads.'
    );
  }

  if (code === 'storage/quota-exceeded') {
    return new Error('Firebase Storage quota exceeded.');
  }

  if (code === 'storage/canceled') {
    return new Error('Photo upload was canceled.');
  }

  return new Error(
    err?.message || 'Unable to upload photo. Please check your connection and storage configuration.'
  );
};

export const uploadChatImage = async (
  requestId: string,
  senderId: string,
  imageUri: string
): Promise<string> => {
  const cloudinaryCloudName =
    process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() || '';
  const cloudinaryUploadPreset =
    process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim() || '';

  if (cloudinaryCloudName && cloudinaryUploadPreset) {
    return uploadToCloudinary(
      imageUri,
      cloudinaryCloudName,
      cloudinaryUploadPreset
    );
  }

  const blob = await readImageAsBlob(imageUri);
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
  } catch (error) {
    throw mapFirebaseStorageError(error);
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
