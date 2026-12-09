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
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { db, storage } from '@/firebase/config';
import { getUserProfile } from '@/services/authService';
import { createNotification } from '@/services/notificationService';
import type {
  ChatMessage,
  Conversation,
  MessageStatus,
  RequestContact,
} from '@/types/chat';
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

const MAX_CHAT_IMAGE_BYTES = 10 * 1024 * 1024;

const closeBlobSafely = (blob: Blob | null | undefined) => {
  (blob as (Blob & { close?: () => void }) | null | undefined)?.close?.();
};

const readImageAsBlob = async (imageUri: string): Promise<Blob> => {
  try {
    const response = await fetch(imageUri);
    if (response.ok) {
      const blob = await response.blob();
      if (blob && blob.size > 0) {
        return blob;
      }
      closeBlobSafely(blob);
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

const resolveImageFileMeta = (imageUri: string) => {
  const cleanPath = imageUri.split('?')[0].split('#')[0];
  const lastDot = cleanPath.lastIndexOf('.');
  const rawExt = lastDot >= 0 ? cleanPath.slice(lastDot + 1).toLowerCase() : 'jpg';

  if (rawExt === 'png') {
    return { ext: 'png', mimeType: 'image/png' };
  }
  if (rawExt === 'webp') {
    return { ext: 'webp', mimeType: 'image/webp' };
  }
  if (rawExt === 'gif') {
    return { ext: 'gif', mimeType: 'image/gif' };
  }
  return { ext: 'jpg', mimeType: 'image/jpeg' };
};

const CLOUDINARY_UPLOAD_TIMEOUT_MS = 45000;

class CloudinaryTransportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CloudinaryTransportError';
  }
}

const blobToDataUrl = async (
  blob: Blob,
  fallbackMimeType: string
): Promise<string> => {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to encode image data for upload.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Unable to read image data for upload.'));
    };
    reader.readAsDataURL(blob);
  });

  if (dataUrl.startsWith('data:application/octet-stream;')) {
    return dataUrl.replace(
      'data:application/octet-stream;',
      `data:${fallbackMimeType};`
    );
  }
  if (dataUrl.startsWith('data:;')) {
    return dataUrl.replace('data:;', `data:${fallbackMimeType};`);
  }
  return dataUrl;
};

const postFormDataToCloudinary = async (
  endpoint: string,
  formData: FormData
): Promise<string> => {
  const { status, responseText } = await new Promise<{
    status: number;
    responseText: string;
  }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.timeout = CLOUDINARY_UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.onload = () => {
      resolve({
        status: xhr.status,
        responseText: xhr.responseText || '',
      });
    };

    xhr.onerror = () => {
      const detail = xhr.responseText?.trim();
      reject(
        new CloudinaryTransportError(
          detail
            ? `Network error while uploading photo (status ${xhr.status}): ${detail}`
            : `Network error while uploading photo (status ${xhr.status}).`
        )
      );
    };

    xhr.ontimeout = () => {
      reject(
        new CloudinaryTransportError(
          'Photo upload timed out. Please check your internet connection and try again.'
        )
      );
    };

    xhr.send(formData);
  });

  let data: { secure_url?: unknown; error?: { message?: string } } | null = null;
  try {
    data = responseText ? JSON.parse(responseText) : null;
  } catch {
    data = null;
  }

  if (status < 200 || status >= 300) {
    const cloudinaryMessage =
      data?.error?.message ||
      (responseText ? responseText.trim().slice(0, 200) : '');
    throw new Error(
      cloudinaryMessage
        ? `Cloudinary upload failed (HTTP ${status}): ${cloudinaryMessage}`
        : `Cloudinary upload failed (HTTP ${status}). Check your cloud name and unsigned upload preset.`
    );
  }

  const secureUrl =
    typeof data?.secure_url === 'string' ? data.secure_url.trim() : '';
  if (
    !secureUrl ||
    !secureUrl.startsWith('https://') ||
    secureUrl.length > 2048
  ) {
    throw new Error(
      'Cloudinary returned an invalid image URL. Please try uploading again.'
    );
  }

  return secureUrl;
};

const uploadToCloudinary = async (
  imageUri: string,
  cloudName: string,
  uploadPreset: string,
  folder = 'needmate/chat'
): Promise<string> => {
  const trimmedUri = imageUri.trim();
  if (!trimmedUri) {
    throw new Error('No image selected. Please choose or capture a photo.');
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const isWebDataOrBlobUri =
    trimmedUri.startsWith('data:') || trimmedUri.startsWith('blob:');

  if (isWebDataOrBlobUri) {
    const formData = new FormData();
    const blob = await readImageAsBlob(trimmedUri);
    try {
      if (blob.size > MAX_CHAT_IMAGE_BYTES) {
        throw new Error(
          'Image is too large. Please choose an image under 10 MB.'
        );
      }
      formData.append('file', blob, `chat-${Date.now()}.jpg`);
    } finally {
      closeBlobSafely(blob);
    }

    formData.append('upload_preset', uploadPreset);
    formData.append('folder', folder);
    return postFormDataToCloudinary(endpoint, formData);
  }

  const { ext, mimeType } = resolveImageFileMeta(trimmedUri);
  const nativeFormData = new FormData();
  nativeFormData.append('file', {
    uri: trimmedUri,
    type: mimeType,
    name: `chat-${Date.now()}.${ext}`,
  } as unknown as Blob);
  nativeFormData.append('upload_preset', uploadPreset);
  nativeFormData.append('folder', folder);

  try {
    return await postFormDataToCloudinary(endpoint, nativeFormData);
  } catch (error) {
    if (!(error instanceof CloudinaryTransportError)) {
      throw error;
    }

    // Fallback for Android URIs (e.g. content://) that OkHttp FormData cannot stream directly.
    const blob = await readImageAsBlob(trimmedUri).catch(() => null);
    if (!blob) {
      throw error;
    }

    let dataUrl: string;
    try {
      if (blob.size > MAX_CHAT_IMAGE_BYTES) {
        throw new Error(
          'Image is too large. Please choose an image under 10 MB.'
        );
      }
      dataUrl = await blobToDataUrl(blob, mimeType);
    } finally {
      closeBlobSafely(blob);
    }

    const fallbackFormData = new FormData();
    fallbackFormData.append('file', dataUrl);
    fallbackFormData.append('upload_preset', uploadPreset);
    fallbackFormData.append('folder', folder);
    return postFormDataToCloudinary(endpoint, fallbackFormData);
  }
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

export const uploadImageToCloudinary = async (
  imageUri: string,
  folder = 'needmate/chat'
): Promise<string> => {
  const trimmedUri = imageUri?.trim() || '';
  if (!trimmedUri) {
    throw new Error('No image selected. Please choose or capture a photo.');
  }

  const cloudinaryCloudName =
    process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() || '';
  const cloudinaryUploadPreset =
    process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim() || '';

  if (!cloudinaryCloudName || !cloudinaryUploadPreset) {
    throw new Error(
      'Image upload is not configured. Missing Cloudinary credentials in .env.'
    );
  }

  return uploadToCloudinary(
    trimmedUri,
    cloudinaryCloudName,
    cloudinaryUploadPreset,
    folder
  );
};

export const uploadChatImage = async (
  requestId: string,
  senderId: string,
  imageUri: string
): Promise<string> => {
  const trimmedUri = imageUri?.trim() || '';
  if (!trimmedUri) {
    throw new Error('No image selected. Please choose or capture a photo.');
  }

  const cloudinaryCloudName =
    process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() || '';
  const cloudinaryUploadPreset =
    process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim() || '';

  if (cloudinaryCloudName && cloudinaryUploadPreset) {
    return uploadToCloudinary(
      trimmedUri,
      cloudinaryCloudName,
      cloudinaryUploadPreset
    );
  }

  if (cloudinaryCloudName || cloudinaryUploadPreset) {
    throw new Error(
      'Cloudinary configuration is incomplete. Set both EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME and EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET in .env.'
    );
  }

  const blob = await readImageAsBlob(trimmedUri);
  if (blob.size > MAX_CHAT_IMAGE_BYTES) {
    closeBlobSafely(blob);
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
    closeBlobSafely(blob);
  }
};

const notifyChatRecipient = async (
  requestId: string,
  messageId: string,
  senderId: string,
  senderName: string,
  previewText: string
): Promise<void> => {
  try {
    const convSnap = await getDoc(doc(db, 'conversations', requestId));
    if (!convSnap.exists()) return;
    const conv = convSnap.data() as Conversation;
    const recipientUserId =
      conv.ownerId === senderId ? conv.helperId : conv.ownerId;
    if (!recipientUserId || recipientUserId === senderId) return;

    const trimmedPreview =
      previewText.length > 100
        ? `${previewText.slice(0, 97)}...`
        : previewText;

    await createNotification({
      id: `msg_${requestId}_${messageId}`,
      recipientUserId,
      title: `New message from ${senderName || 'NeedMate User'}`,
      message: trimmedPreview,
      type: 'new_message',
      relatedRequestId: requestId,
      senderUserId: senderId,
    });
  } catch {
    // Notification creation is best-effort and must not block chat sending.
  }
};

export const sendChatMessage = async (
  requestId: string,
  senderId: string,
  senderName: string,
  text: string,
  clientId?: string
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

  const messageRef = await addDoc(messagesCollection, {
    conversationId: requestId,
    senderId,
    senderName: senderName || 'User',
    type: 'text',
    text: trimmedText,
    status: 'sent',
    ...(clientId ? { clientId } : {}),
    createdAt: now,
  });

  await updateDoc(doc(db, 'conversations', requestId), {
    lastMessage: trimmedText,
    lastMessageSenderId: senderId,
    lastMessageAt: now,
  });

  void notifyChatRecipient(
    requestId,
    messageRef.id,
    senderId,
    senderName,
    trimmedText
  );
};

export const sendImageMessage = async (
  requestId: string,
  senderId: string,
  senderName: string,
  imageUri: string,
  caption = '',
  clientId?: string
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

  const messageRef = await addDoc(messagesCollection, {
    conversationId: requestId,
    senderId,
    senderName: senderName || 'User',
    type: 'image',
    text: trimmedCaption,
    imageUrl,
    status: 'sent',
    ...(clientId ? { clientId } : {}),
    createdAt: now,
  });

  await updateDoc(doc(db, 'conversations', requestId), {
    lastMessage: trimmedCaption ? `Photo: ${trimmedCaption}` : 'Photo',
    lastMessageSenderId: senderId,
    lastMessageAt: now,
  });

  void notifyChatRecipient(
    requestId,
    messageRef.id,
    senderId,
    senderName,
    trimmedCaption ? `Photo: ${trimmedCaption}` : 'Sent a photo in chat'
  );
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
    { includeMetadataChanges: true },
    (snapshot) => {
      const items = snapshot.docs.map((document) => {
        const raw = document.data() as ChatMessage;
        const resolvedStatus: MessageStatus = document.metadata.hasPendingWrites
          ? 'sending'
          : raw.status || 'sent';

        return {
          ...raw,
          id: document.id,
          status: resolvedStatus,
        };
      });
      onMessages(items);
    },
    (error) => {
      onError(error);
    }
  );
};

const commitMessageReceiptUpdates = async (
  requestId: string,
  updates: { id: string; data: Record<string, string> }[]
): Promise<void> => {
  if (updates.length === 0) return;

  // Firestore batches support up to 500 operations per commit.
  for (let i = 0; i < updates.length; i += 450) {
    const chunk = updates.slice(i, i + 450);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.update(
        doc(db, 'conversations', requestId, 'messages', item.id),
        item.data
      );
    }
    await batch.commit();
  }
};

export const markConversationMessagesDelivered = async (
  requestId: string,
  currentUserId: string,
  messages: ChatMessage[]
): Promise<void> => {
  const now = new Date().toISOString();
  const updates = messages
    .filter(
      (msg) =>
        Boolean(msg.id) &&
        msg.senderId !== currentUserId &&
        (!msg.status || msg.status === 'sent')
    )
    .map((msg) => ({
      id: msg.id!,
      data: {
        status: 'delivered',
        deliveredAt: now,
      },
    }));

  await commitMessageReceiptUpdates(requestId, updates).catch(() => null);
};

export const markConversationMessagesRead = async (
  requestId: string,
  currentUserId: string,
  messages: ChatMessage[]
): Promise<void> => {
  const now = new Date().toISOString();
  const updates = messages
    .filter(
      (msg) =>
        Boolean(msg.id) &&
        msg.senderId !== currentUserId &&
        msg.status !== 'read'
    )
    .map((msg) => ({
      id: msg.id!,
      data: {
        status: 'read',
        readAt: now,
        ...(!msg.deliveredAt ? { deliveredAt: now } : {}),
      },
    }));

  await commitMessageReceiptUpdates(requestId, updates).catch(() => null);
};
