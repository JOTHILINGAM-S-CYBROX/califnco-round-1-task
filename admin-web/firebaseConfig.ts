/**
 * Firebase Client Configuration for Admin Web Portal
 * Connected to live Firebase Project: web-app-7be70
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyCGttTfA0eptn0jcvR6Pgh9_Kh9P85p41Q",
  authDomain: "web-app-7be70.firebaseapp.com",
  projectId: "web-app-7be70",
  storageBucket: "web-app-7be70.firebasestorage.app",
  messagingSenderId: "651718241499",
  appId: "1:651718241499:web:cce288cd13044e0853f0fe"
};

// Initialize Firebase safely for client & SSR components with IndexedDB persistence in browser
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

let dbInstance: Firestore;
if (typeof window !== 'undefined') {
  try {
    dbInstance = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    dbInstance = getFirestore(app);
  }
} else {
  dbInstance = getFirestore(app);
}
export const db = dbInstance;

export default app;
