/**
 * AuthContext for Mobile App - Customer & Wholesale Dealer Authentication
 * Supports seamless guest browsing, checkout continuation, and live dealer approval updates.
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
  pendingCheckout: boolean;
  setPendingCheckout: (pending: boolean) => void;
  login: (email: string, pass: string) => Promise<User>;
  register: (name: string, email: string, phone: string, role: UserRole, pass: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function buildUserFromSnapshot(
  uid: string,
  email: string,
  displayName: string | null,
  data?: Record<string, any>
): User {
  if (!data) {
    return {
      uid,
      name: displayName || 'Customer',
      email,
      phone: '',
      role: 'customer',
      isApproved: true,
    };
  }
  const role: UserRole = data.role || 'customer';
  const isDealer = role === 'dealer';
  return {
    uid,
    name: data.name || displayName || 'Customer',
    email: email || data.email || '',
    phone: data.phone || '',
    role,
    isApproved: isDealer ? Boolean(data.isApproved) : true,
    referralCode: data.referralCode,
    fcmToken: data.fcmToken,
    createdAt: data.createdAt,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  // Only true during initial auth hydration so login/register never unmount navigation state
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<boolean>(false);
  const prevApprovedRef = useRef<boolean | null>(null);
  const serviceStatusCacheRef = useRef<Map<string, string>>(new Map());
  const serviceInitialLoadedRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    configureForegroundNotifications();

    let unsubscribeDoc: (() => void) | null = null;
    let unsubscribeOrders: (() => void) | null = null;
    let unsubscribeServiceListeners: Array<() => void> = [];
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
          unsubscribeServiceListeners.forEach((unsub) => unsub());
          unsubscribeServiceListeners = [];
          serviceStatusCacheRef.current.clear();
          serviceInitialLoadedRef.current = {};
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
                    const resolved = buildUserFromSnapshot(
                      firebaseUser.uid,
                      firebaseUser.email || '',
                      firebaseUser.displayName,
                      data
                    );

                    // Notify dealer immediately when admin approves their account
                    if (
                      resolved.role === 'dealer' &&
                      prevApprovedRef.current === false &&
                      resolved.isApproved === true
                    ) {
                      sendLocalNotification(
                        'Wholesale Account Approved!',
                        'Your Califnco dealer account is verified. Wholesale bulk pricing is now unlocked.'
                      );
                    }
                    prevApprovedRef.current = resolved.isApproved;
                    setUser(resolved);
                  } else {
                    prevApprovedRef.current = true;
                    setUser(
                      buildUserFromSnapshot(
                        firebaseUser.uid,
                        firebaseUser.email || '',
                        firebaseUser.displayName
                      )
                    );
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
                          { type: 'order', orderId, status: nextStatus }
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

              // Listen to logged-in user's service tickets for live status update notifications
              const SERVICE_COLLECTIONS = ['service_requests', 'serviceRequests'] as const;
              unsubscribeServiceListeners = SERVICE_COLLECTIONS.map((collectionName) => {
                const serviceQuery = query(
                  collection(db, collectionName),
                  where('userId', '==', firebaseUser.uid)
                );

                return onSnapshot(
                  serviceQuery,
                  (snapshot) => {
                    if (!serviceInitialLoadedRef.current[collectionName]) {
                      snapshot.forEach((ticketDoc) => {
                        const st = ticketDoc.data()?.status;
                        if (st) {
                          serviceStatusCacheRef.current.set(
                            `${collectionName}:${ticketDoc.id}`,
                            st
                          );
                        }
                      });
                      serviceInitialLoadedRef.current[collectionName] = true;
                      return;
                    }

                    snapshot.docChanges().forEach((change) => {
                      const ticketId = change.doc.id;
                      const cacheKey = `${collectionName}:${ticketId}`;
                      const nextStatus = change.doc.data()?.status;
                      if (!nextStatus) return;

                      if (change.type === 'modified') {
                        const prevStatus = serviceStatusCacheRef.current.get(cacheKey);
                        if (prevStatus && prevStatus !== nextStatus) {
                          sendLocalNotification(
                            `Service Ticket #${ticketId.slice(-6).toUpperCase()} Updated`,
                            `Your service request status is now: ${nextStatus}`,
                            { type: 'service_ticket', ticketId }
                          );
                        }
                      }
                      serviceStatusCacheRef.current.set(cacheKey, nextStatus);
                    });
                  },
                  (err) => {
                    console.warn(
                      `Service alert listener notice (${collectionName}):`,
                      err.message
                    );
                  }
                );
              });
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
      unsubscribeServiceListeners.forEach((unsub) => unsub());
    };
  }, []);

  const login = async (email: string, pass: string): Promise<User> => {
    setError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, pass);
      const fbUser = cred.user;
      let resolvedUser = buildUserFromSnapshot(
        fbUser.uid,
        fbUser.email || email,
        fbUser.displayName
      );

      try {
        const snapshot = await getDoc(doc(db, 'users', fbUser.uid));
        if (snapshot.exists()) {
          resolvedUser = buildUserFromSnapshot(
            fbUser.uid,
            fbUser.email || email,
            fbUser.displayName,
            snapshot.data()
          );
        }
      } catch {
        // Real-time listener will sync profile once reachable
      }

      prevApprovedRef.current = resolvedUser.isApproved;
      setUser(resolvedUser);
      return resolvedUser;
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code.includes('network-request-failed')) {
        setError('Network connection failed. Please check your internet connection.');
      } else if (code.includes('too-many-requests')) {
        setError('Too many failed attempts. Please try again later.');
      } else {
        setError('Invalid credentials.');
      }
      throw err;
    }
  };

  const register = async (
    name: string,
    email: string,
    phone: string,
    role: UserRole,
    pass: string
  ): Promise<User> => {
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
      prevApprovedRef.current = isApproved;
      setUser(newUserData);
      return newUserData;
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
      throw err;
    }
  };

  const logout = async () => {
    try {
      if (auth && typeof signOut === 'function') {
        try {
          await signOut(auth);
        } catch {
          // Ignore if user session was already cleared
        }
      }
    } finally {
      setPendingCheckout(false);
      setUser(null);
    }
  };

  const refreshUser = async () => {
    if (!user) return;
    try {
      const snapshot = await getDoc(doc(db, 'users', user.uid));
      if (snapshot.exists()) {
        const data = snapshot.data();
        const isDealer = (data.role || user.role) === 'dealer';
        setUser((prev) =>
          prev
            ? {
                ...prev,
                name: data.name || prev.name,
                phone: data.phone || prev.phone,
                role: data.role || prev.role,
                isApproved: isDealer ? Boolean(data.isApproved) : true,
              }
            : null
        );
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
        pendingCheckout,
        setPendingCheckout,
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
