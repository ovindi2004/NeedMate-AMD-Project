import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { auth, db } from '@/firebase/config';
import { User } from '@/types/user';

export const normalizePhoneNumber = (phone: string): string =>
  phone.replace(/[^\d+]/g, '').trim();

export const isValidPhoneNumber = (phone: string): boolean => {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
};

export const registerUser = async (
  name: string,
  email: string,
  password: string,
  phone = ''
) => {
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );

  await updateProfile(userCredential.user, {
    displayName: name,
  });

  const now = new Date().toISOString();
  const profile: User = {
    uid: userCredential.user.uid,
    name,
    email,
    phone: phone.trim(),
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'users', userCredential.user.uid), profile, {
    merge: true,
  });

  return userCredential.user;
};

export const loginUser = async (
  email: string,
  password: string
) => {
  const userCredential = await signInWithEmailAndPassword(
    auth,
    email,
    password
  );

  return userCredential.user;
};

export const logoutUser = async () => {
  await signOut(auth);
};

export const getUserProfile = async (uid: string): Promise<User | null> => {
  const snapshot = await getDoc(doc(db, 'users', uid));
  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data() as User;
};

export const upsertUserPhone = async (
  uid: string,
  name: string,
  email: string,
  phone: string
): Promise<void> => {
  const now = new Date().toISOString();
  await setDoc(
    doc(db, 'users', uid),
    {
      uid,
      name,
      email,
      phone: phone.trim(),
      updatedAt: now,
    },
    { merge: true }
  );
};
