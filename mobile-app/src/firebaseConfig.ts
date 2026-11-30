/**
 * Firebase Client Configuration for Mobile App
 * Connected to live Firebase Project: web-app-7be70
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const firebaseConfig = {
  apiKey: "AIzaSyCGttTfA0eptn0jcvR6Pgh9_Kh9P85p41Q",
  authDomain: "web-app-7be70.firebaseapp.com",
  projectId: "web-app-7be70",
  storageBucket: "web-app-7be70.firebasestorage.app",
  messagingSenderId: "651718241499",
  appId: "1:651718241499:web:cce288cd13044e0853f0fe"
};

// Initialize Firebase safely
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// React Native AsyncStorage persistence for Auth
const storage = (AsyncStorage as any)?.default || AsyncStorage;
const getReactNativePersistence = (firebaseAuth as any).getReactNativePersistence;

let authInstance: any = null;
try {
  if (typeof getReactNativePersistence === 'function') {
    authInstance = firebaseAuth.initializeAuth(app, {
      persistence: getReactNativePersistence(storage),
    });
  } else {
    authInstance = firebaseAuth.initializeAuth(app);
  }
} catch (e: any) {
  try {
    authInstance = firebaseAuth.getAuth(app);
  } catch (err: any) {
    authInstance = {
      currentUser: null,
      onAuthStateChanged: (cb: any) => {
        cb(null);
        return () => {};
      },
    };
  }
}

export const auth = authInstance;
export const db = getFirestore(app);

export default app;
