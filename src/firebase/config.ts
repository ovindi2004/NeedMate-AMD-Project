
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
} from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';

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

export const auth = (() => {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(ReactNativeAsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
})();

export const db = getFirestore(app);

export default app;
