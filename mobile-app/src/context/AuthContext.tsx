/**
 * AuthContext for Mobile App - Customer & Wholesale Dealer Authentication
 * Strictly gates unapproved dealers until admin approves.
 * Registers push tokens and dispatches local alerts on live order & approval updates.
 */
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  query,
  where,
} from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { User, UserRole } from '../types';
import {
  configureForegroundNotifications,
  registerForPushNotificationsAsync,
  sendLocalNotification,
} from '../services/pushService';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, pass: string) => Promise<void>;
  register: (name: string, email: string, phone: string, role: UserRole, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const prevApprovedRef = useRef<boolean | null>(null);

  useEffect(() => {
    configureForegroundNotifications();

    let unsubscribeDoc: (() => void) | null = null;
    let unsubscribeOrders: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;

    if (auth && typeof onAuthStateChanged === 'function') {
      try {
        unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
          if (unsubscribeDoc) {
            unsubscribeDoc();
            unsubscribeDoc = null;
          }
          if (unsubscribeOrders) {
            unsubscribeOrders();
            unsubscribeOrders = null;
          }
          prevApprovedRef.current = null;

          if (firebaseUser) {
            try {
              const userDocRef = doc(db, 'users', firebaseUser.uid);

              // Register push notification token and persist to users/{uid}.fcmToken
              registerForPushNotificationsAsync()
                .then((token) => {
                  if (token) {
                    setDoc(userDocRef, { fcmToken: token }, { merge: true }).catch(() => {});
                  }
                })
                .catch(() => {});

              // Listen in real-time to user document changes (especially isApproved changes)
              unsubscribeDoc = onSnapshot(
                userDocRef,
                (snapshot) => {
                  if (snapshot.exists()) {
                    const data = snapshot.data();
                    const isDealer = data.role === 'dealer';
                    const nextApproved = isDealer ? Boolean(data.isApproved) : true;

                    // Notify dealer immediately when admin approves their account
                    if (isDealer && prevApprovedRef.current === false && nextApproved === true) {
                      sendLocalNotification(
                        'Wholesale Account Approved!',
                        'Your Califnco dealer account is verified. Wholesale bulk pricing is now unlocked.'
                      );
                    }
                    prevApprovedRef.current = nextApproved;

                    setUser({
                      uid: firebaseUser.uid,
                      name: data.name || 'User',
                      email: firebaseUser.email || '',
                      phone: data.phone || '',
                      role: data.role || 'customer',
                      isApproved: nextApproved,
                      referralCode: data.referralCode,
                      fcmToken: data.fcmToken,
                      createdAt: data.createdAt,
                    });
                  } else {
                    prevApprovedRef.current = true;
                    setUser({
                      uid: firebaseUser.uid,
                      name: firebaseUser.displayName || 'Customer',
                      email: firebaseUser.email || '',
                      phone: '',
                      role: 'customer',
                      isApproved: true,
                    });
                  }
                  setLoading(false);
                },
                (err) => {
                  console.warn('User snapshot listener notice:', err.message);
                  setLoading(false);
                }
              );

              // Listen to logged-in user's orders for live status update notifications
              const orderStatusCache = new Map<string, string>();
              let initialOrdersLoaded = false;
              const ordersQuery = query(
                collection(db, 'orders'),
                where('userId', '==', firebaseUser.uid)
              );

              unsubscribeOrders = onSnapshot(
                ordersQuery,
                (snapshot) => {
                  if (!initialOrdersLoaded) {
                    snapshot.forEach((orderDoc) => {
                      const st = orderDoc.data()?.status;
                      if (st) orderStatusCache.set(orderDoc.id, st);
                    });
                    initialOrdersLoaded = true;
                    return;
                  }

                  snapshot.docChanges().forEach((change) => {
                    const orderId = change.doc.id;
                    const nextStatus = change.doc.data()?.status;
                    if (!nextStatus) return;

                    if (change.type === 'modified') {
                      const prevStatus = orderStatusCache.get(orderId);
                      if (prevStatus && prevStatus !== nextStatus) {
                        sendLocalNotification(
                          `Order #${orderId.slice(-6).toUpperCase()} Updated`,
                          `Your order status is now: ${nextStatus}`,
                          { orderId, status: nextStatus }
                        );
                      }
                    }
                    orderStatusCache.set(orderId, nextStatus);
                  });
                },
                (err) => {
                  console.warn('Order alert listener notice:', err.message);
                }
              );
            } catch (err: any) {
              console.warn('Auth initialization notice:', err.message);
              setLoading(false);
            }
          } else {
            setUser(null);
            setLoading(false);
          }
        });
      } catch (err: any) {
        console.warn('onAuthStateChanged setup notice:', err.message);
        setLoading(false);
      }
    } else {
      setLoading(false);
    }

    return () => {
      if (unsubscribeAuth) unsubscribeAuth();
      if (unsubscribeDoc) unsubscribeDoc();
      if (unsubscribeOrders) unsubscribeOrders();
    };
  }, []);

  const login = async (email: string, pass: string) => {
    setLoading(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err: any) {
      setError(err.message || 'Failed to sign in');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (
    name: string,
    email: string,
    phone: string,
    role: UserRole,
    pass: string
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      const isApproved = role === 'customer';
      const referralCode = `CALIF-${name.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'REF'}${Math.floor(100 + Math.random() * 900)}`;

      const newUserData: User = {
        uid: res.user.uid,
        name,
        email,
        phone,
        role,
        isApproved,
        referralCode,
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'users', res.user.uid), newUserData);
      setUser(newUserData);
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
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
        } catch {
          // Ignore if user session was already cleared
        }
      }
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
        setUser((prev) => (prev ? { ...prev, isApproved: Boolean(data.isApproved) } : null));
      }
    } catch (err) {
      console.warn('Refresh user error:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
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
