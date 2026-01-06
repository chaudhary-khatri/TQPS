"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { 
    onAuthStateChanged, 
    User, 
    createUserWithEmailAndPassword, 
    sendEmailVerification, 
    signInWithEmailAndPassword, 
    GoogleAuthProvider, 
    signInWithPopup, 
    signOut,
    setPersistence,
    browserLocalPersistence,   
    browserSessionPersistence,
    IdTokenResult
} from 'firebase/auth';
import { auth, db } from '@/lib/firebaseConfig';
import { doc, setDoc, getDoc, onSnapshot } from 'firebase/firestore'; 
import toast from 'react-hot-toast';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isProfileComplete: boolean;
  isAdmin: boolean; // ✅ NEW: Centralized Admin State
  login: (email: string, pass: string, rememberMe: boolean) => Promise<void>;
  signup: (email: string, pass: string) => Promise<boolean>; 
  googleSignIn: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUserClaims: () => Promise<void>; // ✅ NEW: Force token refresh
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ['/login', '/auth', '/contact', '/about', '/terms', '/privacy'];

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isProfileComplete, setIsProfileComplete] = useState(true); 
  const [isAdmin, setIsAdmin] = useState(false); // ✅ State for Role
  
  const router = useRouter();
  const pathname = usePathname();

  // --- 1. AUTH & DATA LISTENER ---
  useEffect(() => {
    let unsubscribeFirestore: () => void;

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        await currentUser.reload();
        
        if (currentUser.emailVerified) {
          setUser(currentUser);
          
          // A. CHECK ADMIN CLAIMS
          try {
            const tokenResult = await currentUser.getIdTokenResult();
            setIsAdmin(!!tokenResult.claims.admin);
          } catch (e) {
            console.error("Error checking admin claim", e);
            setIsAdmin(false);
          }

          // B. CHECK PROFILE COMPLETENESS (Real-time)
          const userDocRef = doc(db, "users", currentUser.uid);
          unsubscribeFirestore = onSnapshot(userDocRef, (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              const hasPhone = !!data.phoneNumber;
              const hasAcademic = data.academic && data.academic.university && data.academic.course; 
              const isComplete = Boolean(hasPhone && hasAcademic);
              
              setIsProfileComplete(isComplete);

              // 🎯 INTELLIGENT REDIRECT:
              // If profile just became complete, and we have a saved URL, go there.
              if (isComplete) {
                const redirectUrl = sessionStorage.getItem('redirectAfterProfile');
                if (redirectUrl) {
                  sessionStorage.removeItem('redirectAfterProfile'); // Clear it
                  router.push(redirectUrl);
                }
              }

            } else {
              setIsProfileComplete(false);
            }
            setLoading(false); 
          });

        } else {
          setUser(null);
          setIsAdmin(false);
          setLoading(false);
        }
      } else {
        setUser(null);
        setIsProfileComplete(false);
        setIsAdmin(false);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, [router]);

  // --- 2. STRICT REDIRECT ENFORCER ---
  useEffect(() => {
    if (loading) return;

    if (user && !isProfileComplete) {
      const isOnProfilePage = pathname === '/profile/manage';
      const isPublicPage = PUBLIC_PATHS.includes(pathname);

      if (!isOnProfilePage && !isPublicPage) {
        // 💾 SAVE INTENDED URL
        // Before kicking them out, remember where they wanted to go
        if (pathname !== '/') {
            sessionStorage.setItem('redirectAfterProfile', pathname);
        }

        if (!window.location.search.includes("redirected")) {
            toast.error("Please complete your profile to continue.");
        }
        router.push('/profile/manage');
      }
    }
  }, [user, isProfileComplete, loading, pathname, router]);

  const updateUserDocument = async (user: User) => {
    const userRef = doc(db, "users", user.uid);
    const docSnap = await getDoc(userRef);
    if (!docSnap.exists()) {
      await setDoc(userRef, {
        email: user.email,
        createdAt: new Date().toISOString(),
      });
    }
  };

  // ✅ Force refresh of Custom Claims (Admin status, Premium plans, etc)
  const refreshUserClaims = async () => {
    if (!auth.currentUser) return;
    try {
        await auth.currentUser.getIdToken(true); // Force refresh
        const tokenResult = await auth.currentUser.getIdTokenResult();
        setIsAdmin(!!tokenResult.claims.admin);
    } catch (error) {
        console.error("Failed to refresh token", error);
    }
  };

  const login = async (email: string, pass: string, rememberMe: boolean) => {
        const persistence = rememberMe ? browserLocalPersistence : browserSessionPersistence;
        await setPersistence(auth, persistence);
        const userCredential = await signInWithEmailAndPassword(auth, email, pass);
        if (!userCredential.user.emailVerified) {
          await sendEmailVerification(userCredential.user);
          await signOut(auth);
          throw new Error("Please verify your email to log in.");
        }
  };

  const signup = async (email: string, pass: string): Promise<boolean> => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
    await updateUserDocument(userCredential.user);
    await sendEmailVerification(userCredential.user);
    await signOut(auth);
    return true; 
  };

  const googleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    const userCredential = await signInWithPopup(auth, provider);
    await updateUserDocument(userCredential.user);
  };

  const logout = async () => {
    await signOut(auth);
    router.push('/login'); 
  };

  const value = { user, loading, isProfileComplete, isAdmin, login, signup, googleSignIn, logout, refreshUserClaims };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context as AuthContextType;
};