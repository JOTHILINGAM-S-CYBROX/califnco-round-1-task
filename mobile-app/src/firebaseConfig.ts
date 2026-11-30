/**
 * Firebase Client Configuration for Mobile App
 * Connected to live Firebase Project: web-app-7be70
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth } from 'firebase/auth';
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
let persistence: any = undefined;
try {
  // In React Native / Expo, getReactNativePersistence is bundled inside @firebase/auth/dist/rn
  const rnAuth = require('@firebase/auth/dist/rn/index.js');
  if (typeof rnAuth.getReactNativePersistence === 'function') {
    persistence = rnAuth.getReactNativePersistence(AsyncStorage);
  }
} catch (e) {
  // Non-fatal, fallback to memory persistence
}

let authInstance: any;
try {
  authInstance = persistence ? initializeAuth(app, { persistence }) : initializeAuth(app);
} catch (e: any) {
  // If already initialized (e.g. Metro Fast Refresh), retrieve existing auth instance
  try {
    authInstance = getAuth(app);
  } catch (err: any) {
    authInstance = initializeAuth(app);
  }
}

export const auth = authInstance;
export const db = getFirestore(app);

export default app;
