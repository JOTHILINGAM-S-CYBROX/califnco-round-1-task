/**
 * Firebase Client Service for Expo React Native
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "AIzaSyMockKeyForDevEnvironment123456",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "califnco-water-purifiers.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "califnco-water-purifiers",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "califnco-water-purifiers.appspot.com",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "109876543210",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "1:109876543210:web:abcdef1234567890"
};

// Initialize Firebase safely
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// In React Native Expo, Firebase Auth requires getReactNativePersistence(AsyncStorage)
let authInstance: any;
try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
  });
} catch (e) {
  try {
    const { getAuth } = require('firebase/auth');
    authInstance = getAuth(app);
  } catch (err) {
    console.warn('Firebase auth initialization fallback:', err);
  }
}

export const auth = authInstance;
export const db = getFirestore(app);
export default app;
