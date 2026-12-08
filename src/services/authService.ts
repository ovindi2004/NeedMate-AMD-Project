import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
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

export const updateUserProfilePhoto = async (
  uid: string,
  name: string,
  email: string,
  photoUrl: string
): Promise<void> => {
  const trimmedUrl = photoUrl.trim();
  if (!trimmedUrl.startsWith('https://')) {
    throw new Error('Invalid profile photo URL.');
  }

  const now = new Date().toISOString();
  await setDoc(
    doc(db, 'users', uid),
    {
      uid,
      name,
      email,
      photoUrl: trimmedUrl,
      updatedAt: now,
    },
    { merge: true }
  );

  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, { photoURL: trimmedUrl });
  }
};

export const changeUserPassword = async (
  currentPassword: string,
  newPassword: string
): Promise<void> => {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in with an email account to change your password.');
  }

  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  } catch (error: unknown) {
    const code = (error as { code?: string } | null)?.code || '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      throw new Error('Current password is incorrect.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('New password is too weak. Use at least 6 characters.');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('Too many attempts. Please wait a moment and try again.');
    }
    if (code === 'auth/requires-recent-login') {
      throw new Error('Please sign out and sign back in before changing your password.');
    }
    throw new Error('Unable to change password. Please try again.');
  }
};
