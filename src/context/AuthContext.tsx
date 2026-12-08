import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';

import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '@/firebase/config';
import { getUserProfile } from '@/services/authService';

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  profilePhotoUrl: string | null;
  setProfilePhotoUrl: (url: string | null) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  profilePhotoUrl: null,
  setProfilePhotoUrl: () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [, setProfileRevision] = useState(0);

  const syncProfilePhoto = useCallback(async (currentUser: FirebaseUser | null) => {
    if (!currentUser) {
      setProfilePhotoUrl(null);
      return;
    }

    try {
      const profile = await getUserProfile(currentUser.uid);
      setProfilePhotoUrl(profile?.photoUrl || currentUser.photoURL || null);
    } catch {
      setProfilePhotoUrl(currentUser.photoURL || null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      void syncProfilePhoto(currentUser);
    });

    return unsubscribe;
  }, [syncProfilePhoto]);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) {
      setUser(null);
      setProfilePhotoUrl(null);
      return;
    }

    await auth.currentUser.reload();
    setUser(auth.currentUser);
    await syncProfilePhoto(auth.currentUser);
    // Bump revision because reload() mutates the FirebaseUser instance in place.
    setProfileRevision((prev) => prev + 1);
  }, [syncProfilePhoto]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        profilePhotoUrl,
        setProfilePhotoUrl,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}