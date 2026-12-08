import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';

import { db } from '@/firebase/config';
import type {
  AppNotification,
  CreateNotificationInput,
} from '@/types/notification';

const notificationsCollection = collection(db, 'notifications');

const sortByCreatedAtDesc = (items: AppNotification[]): AppNotification[] =>
  [...items].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );

/**
 * Create a notification using a deterministic document ID so duplicate events
 * are prevented both client-side and by Firestore security rules.
 */
export const createNotification = async (
  input: CreateNotificationInput
): Promise<void> => {
  if (
    !input.id ||
    !input.recipientUserId ||
    !input.senderUserId ||
    input.recipientUserId === input.senderUserId
  ) {
    return;
  }

  const notificationRef = doc(db, 'notifications', input.id);
  const payload = {
    recipientUserId: input.recipientUserId,
    title: input.title.trim(),
    message: input.message.trim(),
    type: input.type,
    relatedRequestId: input.relatedRequestId,
    senderUserId: input.senderUserId,
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(notificationRef, payload);
  } catch {
    // Ignore duplicate creation attempts or best-effort notification failures
    // so primary request/chat actions are never blocked.
  }
};

export const subscribeToNotifications = (
  recipientUserId: string,
  onNotifications: (notifications: AppNotification[]) => void,
  onError: (error: Error) => void
): Unsubscribe => {
  const q = query(
    notificationsCollection,
    where('recipientUserId', '==', recipientUserId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((document) => ({
        id: document.id,
        ...(document.data() as Omit<AppNotification, 'id'>),
      }));
      onNotifications(sortByCreatedAtDesc(items));
    },
    (error) => {
      onError(error);
    }
  );
};

export const markNotificationAsRead = async (
  notificationId: string
): Promise<void> => {
  if (!notificationId) return;
  await updateDoc(doc(db, 'notifications', notificationId), {
    isRead: true,
  });
};

export const markAllNotificationsAsRead = async (
  notifications: AppNotification[]
): Promise<void> => {
  const unread = notifications.filter((item) => !item.isRead && item.id);
  if (unread.length === 0) return;

  const batch = writeBatch(db);
  for (const item of unread) {
    batch.update(doc(db, 'notifications', item.id), { isRead: true });
  }
  await batch.commit();
};
