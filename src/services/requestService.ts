
import {
  addDoc,
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
} from 'firebase/firestore';

import { db } from '@/firebase/config';
import { HelpRequest } from '@/types/request';

const requestsCollection = collection(db, 'helpRequests');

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

// Update a help request
export const updateRequest = async (
  id: string,
  data: Partial<HelpRequest>
) => {
  await updateDoc(doc(db, 'helpRequests', id), data);
};

// Delete a help request
export const deleteRequest = async (id: string) => {
  await deleteDoc(doc(db, 'helpRequests', id));
};
