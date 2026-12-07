import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  getUserMembershipAndPayments,
  syncUserProfile,
} from '../lib/platformService';
import {
  isMembershipCurrentlyActive,
  MembershipPaymentDoc,
  UserMembershipDoc,
  UserProfileRecord,
} from '../types/invitation';

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfileRecord | null;
  membership: UserMembershipDoc | null;
  membershipPayments: MembershipPaymentDoc[];
  membershipLoading: boolean;
  hasActiveMembership: boolean;
  refreshMembership: () => Promise<void>;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isEmbeddedInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function formatAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const host =
    typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Please complete or close it and try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in pop-up. Please allow pop-ups for this site (or open the app in a new tab) and try again.';
    case 'auth/unauthorized-domain':
      return `Sign-in is not authorized for "${host}". Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is currently disabled in Firebase Console. Enable Google under Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google Sign-In. Check your internet connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    default:
      return code
        ? `Unable to sign in (${code}). Please try again.`
        : 'Unable to sign in right now. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [membership, setMembership] = useState<UserMembershipDoc | null>(null);
  const [membershipPayments, setMembershipPayments] = useState<MembershipPaymentDoc[]>([]);
  const [membershipLoading, setMembershipLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadMembershipForUser = useCallback(async (targetUser: User | null) => {
    if (!targetUser) {
      setMembership(null);
      setMembershipPayments([]);
      setMembershipLoading(false);
      return;
    }
    setMembershipLoading(true);
    try {
      const res = await getUserMembershipAndPayments(targetUser);
      setMembership(res.membership);
      setMembershipPayments(res.payments);
    } finally {
      setMembershipLoading(false);
    }
  }, []);

  const refreshMembership = useCallback(async () => {
    await loadMembershipForUser(auth.currentUser);
  }, [loadMembershipForUser]);

  useEffect(() => {
    // Complete any standalone redirect sign-in result if the browser used redirect fallback
    void getRedirectResult(auth).catch((error) => {
      console.error('Firebase redirect sign-in error:', error);
      setAuthError(formatAuthErrorMessage(error));
    });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
        void syncUserProfile(nextUser).then((profile) => {
          setUserProfile(profile);
        });
        void loadMembershipForUser(nextUser);
      } else {
        setUserProfile(null);
        setMembership(null);
        setMembershipPayments([]);
        setMembershipLoading(false);
      }
    });
    return unsubscribe;
  }, [loadMembershipForUser]);

  const signInWithGoogle = async (): Promise<User | null> => {
    if (signingIn) return null;
    setSigningIn(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      console.error('Firebase Google sign-in error:', error);
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';

      // Outside an iframe (e.g., mobile standalone browser), fall back to redirect when popups are blocked
      if (
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment') &&
        !isEmbeddedInIframe()
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return null;
        } catch (redirectErr) {
          console.error('Firebase redirect fallback error:', redirectErr);
          setAuthError(formatAuthErrorMessage(redirectErr));
          return null;
        }
      }

      setAuthError(formatAuthErrorMessage(error));
      return null;
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const hasActiveMembership = isMembershipCurrentlyActive(membership);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        membership,
        membershipPayments,
        membershipLoading,
        hasActiveMembership,
        refreshMembership,
        authReady,
        signingIn,
        authError,
        clearAuthError,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
