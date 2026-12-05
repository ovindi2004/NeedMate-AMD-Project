
import {
  addDoc,
  collection,
  getDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  where,
  runTransaction,
} from 'firebase/firestore';

import { db } from '@/firebase/config';
import { HelpRequest } from '@/types/request';

const requestsCollection = collection(db, 'helpRequests');

const sortByCreatedAtDesc = (requests: HelpRequest[]): HelpRequest[] =>
  requests.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

// Create a new help request
export const createRequest = async (request: HelpRequest) => {
  const docRef = await addDoc(requestsCollection, request);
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
};

// Update editable details of an OPEN help request owned by userId
export const updateRequestDetails = async (
  id: string,
  userId: string,
  data: Pick<
    HelpRequest,
    'title' | 'description' | 'category' | 'location' | 'neededDate'
  >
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

    transaction.update(requestRef, {
      title: data.title,
      description: data.description,
      category: data.category,
      location: data.location,
      neededDate: data.neededDate,
      updatedAt: new Date().toISOString(),
    });
  });
};

// Mark an ACCEPTED help request as COMPLETED by the request owner
export const completeRequest = async (id: string, userId: string) => {
  const requestRef = doc(db, 'helpRequests', id);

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

    transaction.update(requestRef, {
      status: 'COMPLETED',
      completedAt: new Date().toISOString(),
    });
  });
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
