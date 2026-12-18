import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, FIREBASE_PROJECT_ID } from '../firebase';
import {
  ensureUserProfile,
  getUserProfile,
  updateUserPreferredLanguage,
  updateUserProfileDetails,
} from '../services/firestoreUserService';
import { EmploymentType, LanguageCode, UserProfileRecord } from '../types/card';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfileRecord | null;
  isAuthenticated: boolean;
  isEmailPasswordProvider: boolean;
  registerWithEmail: (params: {
    fullName: string;
    email: string;
    password: string;
    preferredLanguage: LanguageCode;
  }) => Promise<User>;
  loginWithEmail: (params: { email: string; password: string }) => Promise<User>;
  loginWithGoogle: () => Promise<User>;
  sendResetEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  saveProfileDetails: (updates: {
    fullName: string;
    occupation: string;
    employmentType: EmploymentType;
    monthlyIncome: number;
    preferredLanguage: LanguageCode;
  }) => Promise<void>;
  syncPreferredLanguage: (lang: LanguageCode) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatFirebaseAuthError(error: unknown, language: LanguageCode): string {
  const isTe = language === 'te';
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return isTe
        ? 'ఈ ఇమెయిల్ చిరునామాతో ఇప్పటికే ఖాతా ఉంది. దయచేసి లాగిన్ చేయండి.'
        : 'An account already exists with this email address. Please log in instead.';
    case 'auth/invalid-email':
      return isTe
        ? 'దయచేసి సరైన ఇమెయిల్ చిరునామాను నమోదు చేయండి.'
        : 'Please enter a valid email address.';
    case 'auth/weak-password':
      return isTe
        ? 'పాస్‌వర్డ్ బలహీనంగా ఉంది. కనీసం 8 అక్షరాలు, పెద్ద అక్షరం, చిన్న అక్షరం మరియు సంఖ్య ఉండాలి.'
        : 'Password is too weak. Use at least 8 characters with uppercase, lowercase, and a number.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return isTe
        ? 'ఇమెయిల్ లేదా పాస్‌వర్డ్ తప్పుగా ఉంది. దయచేసి సరిచూసి మళ్లీ ప్రయత్నించండి.'
        : 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return isTe
        ? 'చాలా సార్లు ప్రయత్నించారు. దయచేసి కొద్దిసేపు ఆగి మళ్లీ ప్రయత్నించండి.'
        : 'Too many attempts detected. Please wait a few minutes before trying again.';
    case 'auth/operation-not-allowed':
      return isTe
        ? `Firebase Console (Project: ${FIREBASE_PROJECT_ID}) లో Authentication -> Sign-in method -> Email/Password ను Enable చేయండి, లేదా Google ద్వారా సైన్ ఇన్ చేయండి.`
        : `Email/Password sign-in is not enabled yet in Firebase Console (Project: ${FIREBASE_PROJECT_ID} -> Authentication -> Sign-in method -> Enable Email/Password). You can enable it there or use Google Sign-In.`;
    case 'auth/popup-closed-by-user':
      return isTe ? 'సైన్-ఇన్ పాప్‌అప్ మూసివేయబడింది.' : 'Sign-in popup was closed before completing.';
    case 'auth/requires-recent-login':
      return isTe
        ? 'భద్రతా కారణాల వల్ల దయచేసి మళ్లీ లాగిన్ చేసి పాస్‌వర్డ్ మార్చండి.'
        : 'For your security, please log out and log back in before changing your password.';
    default:
      if (error instanceof Error && error.message) return error.message;
      return isTe ? 'ప్రామాణీకరణ లోపం ఏర్పడింది.' : 'Authentication failed. Please try again.';
  }
}

export const AuthProvider: React.FC<{
  preferredLanguage: LanguageCode;
  children: React.ReactNode;
}> = ({ preferredLanguage, children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);

  // Deduplicates concurrent profile creation during registration/login vs onAuthStateChanged
  const inFlightProfileRef = useRef<{
    uid: string;
    promise: Promise<UserProfileRecord>;
  } | null>(null);
  const registrationInProgressRef = useRef(false);

  const ensureProfileOnce = useCallback(
    async (
      user: User,
      defaults?: { fullName?: string; preferredLanguage?: LanguageCode }
    ): Promise<UserProfileRecord> => {
      if (inFlightProfileRef.current?.uid === user.uid) {
        return inFlightProfileRef.current.promise;
      }
      const promise = ensureUserProfile(user, defaults).finally(() => {
        if (inFlightProfileRef.current?.uid === user.uid) {
          inFlightProfileRef.current = null;
        }
      });
      inFlightProfileRef.current = { uid: user.uid, promise };
      return promise;
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      // If registerWithEmail is actively setting displayName & creating the initial profile,
      // let registerWithEmail commit firebaseUser + userProfile together once profile creation finishes.
      if (registrationInProgressRef.current) {
        return;
      }

      try {
        const profile = await ensureProfileOnce(user, { preferredLanguage });
        setUserProfile(profile);
        setFirebaseUser(user);
      } catch (err) {
        console.error('Failed loading user profile:', err);
        setUserProfile(null);
        setFirebaseUser(user);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setUserProfile(null);
      return;
    }
    const profile = await getUserProfile(auth.currentUser.uid);
    setUserProfile(profile);
  }, []);

  const registerWithEmail = useCallback(
    async ({
      fullName,
      email,
      password,
      preferredLanguage: lang,
    }: {
      fullName: string;
      email: string;
      password: string;
      preferredLanguage: LanguageCode;
    }) => {
      registrationInProgressRef.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = fullName.trim().slice(0, 100);
        await updateProfile(cred.user, { displayName: cleanName });
        const profile = await ensureProfileOnce(cred.user, {
          fullName: cleanName,
          preferredLanguage: lang,
        });
        setUserProfile(profile);
        setFirebaseUser(cred.user);
        setAuthReady(true);
        return cred.user;
      } finally {
        registrationInProgressRef.current = false;
      }
    },
    [ensureProfileOnce]
  );

  const loginWithEmail = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await ensureProfileOnce(cred.user, { preferredLanguage });
      setUserProfile(profile);
      setFirebaseUser(cred.user);
      setAuthReady(true);
      return cred.user;
    },
    [ensureProfileOnce, preferredLanguage]
  );

  const loginWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const profile = await ensureProfileOnce(cred.user, { preferredLanguage });
    setUserProfile(profile);
    setFirebaseUser(cred.user);
    setAuthReady(true);
    return cred.user;
  }, [ensureProfileOnce, preferredLanguage]);

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setUserProfile(null);
  }, []);

  const saveProfileDetails = useCallback(
    async (updates: {
      fullName: string;
      occupation: string;
      employmentType: EmploymentType;
      monthlyIncome: number;
      preferredLanguage: LanguageCode;
    }) => {
      const user = auth.currentUser;
      if (!user) throw new Error('Not signed in');
      await updateUserProfileDetails(user.uid, updates);
      if (updates.fullName.trim() && updates.fullName.trim() !== user.displayName) {
        await updateProfile(user, { displayName: updates.fullName.trim().slice(0, 100) });
      }
      await refreshProfile();
    },
    [refreshProfile]
  );

  const syncPreferredLanguage = useCallback(async (lang: LanguageCode) => {
    const user = auth.currentUser;
    if (!user) return;
    await updateUserPreferredLanguage(user.uid, lang);
    setUserProfile((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error('Password changes apply to email/password accounts.');
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  }, []);

  const isEmailPasswordProvider = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === 'password')
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        isAuthenticated: Boolean(firebaseUser && userProfile),
        isEmailPasswordProvider,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        sendResetEmail,
        logout,
        saveProfileDetails,
        syncPreferredLanguage,
        changePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
