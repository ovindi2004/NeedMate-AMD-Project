
import { Platform } from 'react-native';
import { initializeApp, getApps, getApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyApkSPPXaOB5WMS0QSwWus-TUXhGxJ6vbg",
  authDomain: "needmate-15396.firebaseapp.com",
  projectId: "needmate-15396",
  storageBucket: "needmate-15396.firebasestorage.app",
  messagingSenderId: "41520471990",
  appId: "1:41520471990:web:83c387acaecacfff2e6b17"
};

const app = getApps().length === 0
  ? initializeApp(firebaseConfig)
  : getApp();

type GetReactNativePersistenceFn = (
  storage: typeof ReactNativeAsyncStorage
) => FirebaseAuth.Persistence;

// @firebase/auth provides getReactNativePersistence in its React Native bundle,
// though its root TypeScript entrypoint points to the browser declaration file.
const getReactNativePersistence = (
  FirebaseAuth as typeof FirebaseAuth & {
    getReactNativePersistence?: GetReactNativePersistenceFn;
  }
).getReactNativePersistence;

export const auth = (() => {
  if (Platform.OS !== 'web' && getReactNativePersistence) {
    try {
      return FirebaseAuth.initializeAuth(app, {
        persistence: getReactNativePersistence(ReactNativeAsyncStorage),
      });
    } catch {
      return FirebaseAuth.getAuth(app);
    }
  }

  return FirebaseAuth.getAuth(app);
})();

export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
