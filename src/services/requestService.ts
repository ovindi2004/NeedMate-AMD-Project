
import {
  addDoc,
  collection,
  getDoc,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  orderBy,
  where,
  runTransaction,
} from 'firebase/firestore';

import { db } from '@/firebase/config';
import { getUserProfile } from '@/services/authService';
import { ensureConversation } from '@/services/contactChatService';
import { createNotification } from '@/services/notificationService';
import { HelpRequest } from '@/types/request';

const requestsCollection = collection(db, 'helpRequests');

const sortByCreatedAtDesc = (requests: HelpRequest[]): HelpRequest[] =>
  requests.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

const hasValidCoordinates = (
  latitude?: number | null,
  longitude?: number | null
): latitude is number =>
  typeof latitude === 'number' &&
  Number.isFinite(latitude) &&
  typeof longitude === 'number' &&
  Number.isFinite(longitude);

// Create a new help request
export const createRequest = async (request: HelpRequest) => {
  const payload: HelpRequest = {
    userId: request.userId,
    userName: request.userName,
    title: request.title,
    description: request.description,
    category: request.category,
    location: request.location,
    neededDate: request.neededDate,
    status: request.status,
    createdAt: request.createdAt,
  };

  if (hasValidCoordinates(request.latitude, request.longitude)) {
    payload.latitude = request.latitude;
    payload.longitude = request.longitude;
  }

  const docRef = await addDoc(requestsCollection, payload);

  try {
    const ownerProfile = await getUserProfile(request.userId).catch(() => null);
    await setDoc(doc(db, 'requestContacts', docRef.id), {
      requestId: docRef.id,
      ownerId: request.userId,
      ownerName: ownerProfile?.name?.trim() || request.userName,
      ownerPhone: ownerProfile?.phone?.trim() || '',
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Contact details can still be synced lazily if initial write is skipped.
  }

  return docRef.id;
};

// Get all help requests
export const getAllRequests = async (): Promise<HelpRequest[]> => {
  const q = query(requestsCollection, orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })) as HelpRequest[];
};

// Get all OPEN help requests (no composite index required)
export const getOpenRequests = async (): Promise<HelpRequest[]> => {
  const q = query(requestsCollection, where('status', '==', 'OPEN'));
  const snapshot = await getDocs(q);

  const items = snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })) as HelpRequest[];

  return sortByCreatedAtDesc(items);
};

// Get help requests created by a specific user
export const getMyRequests = async (userId: string): Promise<HelpRequest[]> => {
  const q = query(requestsCollection, where('userId', '==', userId));
  const snapshot = await getDocs(q);

  const items = snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })) as HelpRequest[];

  return sortByCreatedAtDesc(items);
};

// Get help requests accepted by a specific user
export const getAcceptedRequests = async (
  userId: string
): Promise<HelpRequest[]> => {
  const q = query(requestsCollection, where('acceptedBy', '==', userId));
  const snapshot = await getDocs(q);

  const items = snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })) as HelpRequest[];

  return sortByCreatedAtDesc(items);
};

// Get a single help request by ID
export const getRequestById = async (
  id: string
): Promise<HelpRequest | null> => {
  const snapshot = await getDoc(doc(db, 'helpRequests', id));
  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as HelpRequest;
};

// Accept a help request
export const acceptRequest = async (
  id: string,
  userId: string,
  userName: string
) => {
  const requestRef = doc(db, 'helpRequests', id);

  await runTransaction(db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);

    if (!requestSnapshot.exists()) {
      throw new Error('This request no longer exists.');
    }

    const requestData = requestSnapshot.data();

    if (requestData.userId === userId) {
      throw new Error('You cannot accept your own request.');
    }

    if (requestData.status !== 'OPEN') {
      throw new Error('This request has already been accepted.');
    }

    transaction.update(requestRef, {
      status: 'ACCEPTED',
      acceptedBy: userId,
      acceptedByName: userName,
      acceptedAt: new Date().toISOString(),
    });
  });

  try {
    const helperProfile = await getUserProfile(userId).catch(() => null);
    const contactRef = doc(db, 'requestContacts', id);
    const existingContact = await getDoc(contactRef).catch(() => null);
    const now = new Date().toISOString();

    const updatedReq = await getRequestById(id);

    if (existingContact && existingContact.exists()) {
      await updateDoc(contactRef, {
        helperId: userId,
        helperName: helperProfile?.name?.trim() || userName,
        helperPhone: helperProfile?.phone?.trim() || '',
        updatedAt: now,
      });
    } else if (updatedReq) {
      await setDoc(contactRef, {
        requestId: id,
        ownerId: updatedReq.userId,
        ownerName: updatedReq.userName,
        helperId: userId,
        helperName: helperProfile?.name?.trim() || userName,
        helperPhone: helperProfile?.phone?.trim() || '',
        updatedAt: now,
      });
    }

    if (updatedReq) {
      await ensureConversation(updatedReq).catch(() => {});
      await createNotification({
        id: `accept_${id}_${userId}`,
        recipientUserId: updatedReq.userId,
        title: 'Request Accepted',
        message: `${userName || 'A helper'} accepted your help request "${updatedReq.title}".`,
        type: 'request_accepted',
        relatedRequestId: id,
        senderUserId: userId,
      });
    }
  } catch {
    // Contact details can also be synced when opening Contact Details.
  }
};

export type EditableRequestData = Pick<
  HelpRequest,
  'title' | 'description' | 'category' | 'location' | 'neededDate'
> & {
  latitude?: number | null;
  longitude?: number | null;
};

// Update editable details of an OPEN help request owned by userId
export const updateRequestDetails = async (
  id: string,
  userId: string,
  data: EditableRequestData
) => {
  const requestRef = doc(db, 'helpRequests', id);

  await runTransaction(db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);

    if (!requestSnapshot.exists()) {
      throw new Error('This request no longer exists.');
    }

    const requestData = requestSnapshot.data();

    if (requestData.userId !== userId) {
      throw new Error('You can only edit your own requests.');
    }

    if (requestData.status !== 'OPEN') {
      throw new Error('Only open requests can be edited.');
    }

    const updatePayload: Record<string, unknown> = {
      title: data.title,
      description: data.description,
      category: data.category,
      location: data.location,
      neededDate: data.neededDate,
      updatedAt: new Date().toISOString(),
    };

    if (hasValidCoordinates(data.latitude, data.longitude)) {
      updatePayload.latitude = data.latitude;
      updatePayload.longitude = data.longitude;
    } else if (data.latitude === null || data.longitude === null) {
      updatePayload.latitude = deleteField();
      updatePayload.longitude = deleteField();
    }

    transaction.update(requestRef, updatePayload);
  });
};

// Mark an ACCEPTED help request as COMPLETED by the request owner
export const completeRequest = async (id: string, userId: string) => {
  const requestRef = doc(db, 'helpRequests', id);
  let completedSummary: {
    acceptedBy?: string;
    title: string;
    ownerName: string;
  } | null = null;

  await runTransaction(db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);

    if (!requestSnapshot.exists()) {
      throw new Error('This request no longer exists.');
    }

    const requestData = requestSnapshot.data();

    if (requestData.userId !== userId) {
      throw new Error('Only the request owner can complete this request.');
    }

    if (requestData.status !== 'ACCEPTED') {
      throw new Error('Only accepted requests can be marked as completed.');
    }

    completedSummary = {
      acceptedBy: requestData.acceptedBy,
      title: requestData.title || 'Help Request',
      ownerName: requestData.userName || 'Request Owner',
    };

    transaction.update(requestRef, {
      status: 'COMPLETED',
      completedAt: new Date().toISOString(),
    });
  });

  if (completedSummary && (completedSummary as { acceptedBy?: string }).acceptedBy) {
    const summary = completedSummary as {
      acceptedBy: string;
      title: string;
      ownerName: string;
    };
    await createNotification({
      id: `complete_${id}_${userId}`,
      recipientUserId: summary.acceptedBy,
      title: 'Request Completed',
      message: `${summary.ownerName} marked "${summary.title}" as completed.`,
      type: 'request_completed',
      relatedRequestId: id,
      senderUserId: userId,
    });
  }
};

// Update a help request
export const updateRequest = async (
  id: string,
  data: Partial<HelpRequest>
) => {
  await updateDoc(doc(db, 'helpRequests', id), data);
};

// Delete a help request
export const deleteRequest = async (id: string, userId?: string) => {
  const requestRef = doc(db, 'helpRequests', id);

  if (!userId) {
    await deleteDoc(requestRef);
    return;
  }

  // Remove linked contact record first while the helpRequest document still exists for rules check.
  await deleteDoc(doc(db, 'requestContacts', id)).catch(() => {});

  await runTransaction(db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);

    if (!requestSnapshot.exists()) {
      throw new Error('This request no longer exists.');
    }

    const requestData = requestSnapshot.data();
    if (requestData.userId !== userId) {
      throw new Error('You can only delete your own requests.');
    }

    transaction.delete(requestRef);
  });
};
