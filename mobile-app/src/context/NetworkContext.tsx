/**
 * NetworkContext - Real-Time Connectivity Monitor & Graceful Offline Fallback
 * Uses @react-native-community/netinfo (isConnected && isInternetReachable !== false)
 * and emits a "Back online" ToastBanner when connectivity returns after an outage.
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { showAppToast } from '../components/ToastBanner';

export const OFFLINE_ACTION_MESSAGE = 'No internet connection. Please reconnect to continue.';

interface NetworkContextValue {
  isOnline: boolean;
  isOffline: boolean;
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  checkIsOnline: () => Promise<boolean>;
}

const NetworkContext = createContext<NetworkContextValue>({
  isOnline: true,
  isOffline: false,
  isConnected: true,
  isInternetReachable: true,
  checkIsOnline: async () => true,
});

function resolveIsOnline(state: NetInfoState): boolean {
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  if (state.isConnected === true) return true;
  // Treat initial unknown state as online until NetInfo reports disconnected
  return true;
}

export const NetworkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isConnected, setIsConnected] = useState<boolean | null>(true);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(true);
  const wasOfflineRef = useRef<boolean>(false);

  const applyNetState = useCallback((state: NetInfoState) => {
    const online = resolveIsOnline(state);
    setIsConnected(state.isConnected);
    setIsInternetReachable(state.isInternetReachable);
    setIsOnline(online);

    if (!online) {
      wasOfflineRef.current = true;
    } else if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      showAppToast({
        type: 'success',
        title: 'Back online',
        message: 'Live updates have resumed.',
        duration: 2600,
      });
    }
  }, []);

  useEffect(() => {
    let active = true;

    NetInfo.fetch()
      .then((state) => {
        if (active) applyNetState(state);
      })
      .catch(() => {});

    const unsubscribe = NetInfo.addEventListener((state) => {
      if (active) applyNetState(state);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [applyNetState]);

  const checkIsOnline = useCallback(async (): Promise<boolean> => {
    try {
      const state = await NetInfo.fetch();
      applyNetState(state);
      return resolveIsOnline(state);
    } catch {
      return isOnline;
    }
  }, [applyNetState, isOnline]);

  return (
    <NetworkContext.Provider
      value={{
        isOnline,
        isOffline: !isOnline,
        isConnected,
        isInternetReachable,
        checkIsOnline,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
};

export const useNetwork = () => useContext(NetworkContext);
