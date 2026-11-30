/**
 * AuthContext for Mobile App - Customer & Wholesale Dealer Authentication
 * Strictly gates unapproved dealers until admin approves.
 */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { User, UserRole } from '../types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, pass: string) => Promise<void>;
  register: (name: string, email: string, phone: string, role: UserRole, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  mockLoginAsDealer: (approved?: boolean) => void;
  mockLoginAsCustomer: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribeDoc: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;

    if (auth && typeof onAuthStateChanged === 'function') {
      try {
        unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
          if (firebaseUser) {
            try {
              const userDocRef = doc(db, 'users', firebaseUser.uid);
              
              // Listen in real-time to user document changes (especially isApproved changes)
              unsubscribeDoc = onSnapshot(userDocRef, (snapshot) => {
                if (snapshot.exists()) {
                  const data = snapshot.data();
                  setUser({
                    uid: firebaseUser.uid,
                    name: data.name || 'User',
                    email: firebaseUser.email || '',
                    phone: data.phone || '',
                    role: data.role || 'customer',
                    isApproved: data.role === 'dealer' ? Boolean(data.isApproved) : true,
                    referralCode: data.referralCode,
                    fcmToken: data.fcmToken,
                    createdAt: data.createdAt
                  });
                } else {
                  // Document doesn't exist yet, construct base customer profile
                  setUser({
                    uid: firebaseUser.uid,
                    name: firebaseUser.displayName || 'Customer',
                    email: firebaseUser.email || '',
                    phone: '',
                    role: 'customer',
                    isApproved: true
                  });
                }
                setLoading(false);
              }, (err) => {
                console.warn("Firestore snapshot listener notice:", err.message);
                setLoading(false);
              });
            } catch (err: any) {
              console.warn("Auth initialization notice:", err.message);
              setLoading(false);
            }
          } else {
            if (unsubscribeDoc) unsubscribeDoc();
            setUser(null);
            setLoading(false);
          }
        });
      } catch (err: any) {
        console.warn("onAuthStateChanged setup notice:", err.message);
        setLoading(false);
      }
    } else {
      setLoading(false);
    }

    return () => {
      if (unsubscribeAuth) unsubscribeAuth();
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, []);

  const login = async (email: string, pass: string) => {
    setLoading(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err: any) {
      setError(err.message || "Failed to sign in");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (name: string, email: string, phone: string, role: UserRole, pass: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      const isApproved = role === 'customer'; // Dealers start as false, customers as true
      const referralCode = `CALIF-${name.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'REF'}${Math.floor(100 + Math.random() * 900)}`;

      const newUserData: User = {
        uid: res.user.uid,
        name,
        email,
        phone,
        role,
        isApproved,
        referralCode,
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'users', res.user.uid), newUserData);
      setUser(newUserData);
    } catch (err: any) {
      setError(err.message || "Failed to create account");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      if (auth && typeof signOut === 'function') {
        try {
          await signOut(auth);
        } catch (authErr) {
          // Ignore if user session was already cleared or using demo login
        }
      }
    } catch (err: any) {
      // Prevent any unhandled logout errors
    } finally {
      setUser(null);
      setLoading(false);
    }
  };

  const refreshUser = async () => {
    if (!user) return;
    try {
      const snapshot = await getDoc(doc(db, 'users', user.uid));
      if (snapshot.exists()) {
        const data = snapshot.data();
        setUser((prev) => prev ? ({ ...prev, isApproved: Boolean(data.isApproved) }) : null);
      }
    } catch (err) {
      console.warn("Refresh user error:", err);
    }
  };

  // Mock dev helpers for instant testing
  const mockLoginAsDealer = (approved: boolean = false) => {
    setUser({
      uid: 'dealer_test_uid_123',
      name: 'South Water Tech Dealers',
      email: 'dealer@califnco.com',
      phone: '+91 98765 43210',
      role: 'dealer',
      isApproved: approved,
      createdAt: new Date().toISOString()
    });
  };

  const mockLoginAsCustomer = () => {
    setUser({
      uid: 'customer_test_uid_456',
      name: 'Ramesh Kumar',
      email: 'customer@califnco.com',
      phone: '+91 91234 56789',
      role: 'customer',
      isApproved: true,
      createdAt: new Date().toISOString()
    });
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      error,
      login,
      register,
      logout,
      refreshUser,
      mockLoginAsDealer,
      mockLoginAsCustomer
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
