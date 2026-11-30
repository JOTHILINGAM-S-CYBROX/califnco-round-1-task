/**
 * Firebase Client Configuration for Mobile App
 * Connected to live Firebase Project: web-app-7be70
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
// @ts-ignore - getReactNativePersistence is present in React Native @firebase/auth runtime
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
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

// Initialize Firebase App singleton
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// React Native AsyncStorage persistence for Auth
let authInstance: any;
try {
  if (typeof getReactNativePersistence === 'function') {
    authInstance = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } else {
    authInstance = initializeAuth(app);
  }
} catch (e: any) {
  // If already initialized (e.g. Metro Fast Refresh), get existing auth instance
  try {
    authInstance = getAuth(app);
  } catch (err: any) {
    authInstance = initializeAuth(app);
  }
}

export const auth = authInstance;
export const db = getFirestore(app);

export default app;
