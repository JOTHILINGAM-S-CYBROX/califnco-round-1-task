/**
 * Califnco Water Purifier - Mobile Application Entry Point
 * Strict clean light theme, pure white cards, sky-blue / emerald accents.
 */
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/context/ThemeContext';
import { NetworkProvider } from './src/context/NetworkContext';
import { ModalProvider } from './src/context/ModalContext';
import { AuthProvider } from './src/context/AuthContext';
import { CartProvider } from './src/context/CartContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <NetworkProvider>
          <ModalProvider>
            <AuthProvider>
              <CartProvider>
                <RootNavigator />
              </CartProvider>
            </AuthProvider>
          </ModalProvider>
        </NetworkProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
