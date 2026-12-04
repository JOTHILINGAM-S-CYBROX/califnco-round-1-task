/**
 * Califnco Push & Local Notifications Service
 * Checks native module availability via requireOptionalNativeModule before loading
 * submodules so missing native modules (e.g. in Expo Go) never trigger Metro fatal errors.
 */
import { Platform } from 'react-native';
import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';

let handlerConfigured = false;

function hasNativeModules(...moduleNames: string[]): boolean {
  try {
    return moduleNames.every((name) => Boolean(requireOptionalNativeModule(name)));
  } catch {
    return false;
  }
}

function safeRequire(moduleNames: string[], loader: () => any): any {
  if (!hasNativeModules(...moduleNames)) {
    return null;
  }
  try {
    return loader();
  } catch {
    return null;
  }
}

function getHandlerModule(): any {
  return safeRequire(['ExpoNotificationsHandlerModule'], () =>
    require('expo-notifications/build/NotificationsHandler')
  );
}

function getPermissionsModule(): any {
  return safeRequire(['ExpoNotificationPermissionsModule'], () =>
    require('expo-notifications/build/NotificationPermissions')
  );
}

function getSchedulerModule(): any {
  return safeRequire(['ExpoNotificationScheduler'], () =>
    require('expo-notifications/build/scheduleNotificationAsync')
  );
}

function getChannelModule(): any {
  return safeRequire(['ExpoNotificationChannelManager'], () =>
    require('expo-notifications/build/setNotificationChannelAsync')
  );
}

function getEmitterModule(): any {
  return safeRequire(['ExpoNotificationsEmitter'], () =>
    require('expo-notifications/build/NotificationsEmitter')
  );
}

const NOTIFICATION_ACCENT_COLOR = '#668B83';

export function configureForegroundNotifications(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;

  try {
    const handlerMod = getHandlerModule();
    if (handlerMod?.setNotificationHandler) {
      handlerMod.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
    }

    if (Platform.OS === 'android') {
      const channelMod = getChannelModule();
      if (channelMod?.setNotificationChannelAsync) {
        channelMod
          .setNotificationChannelAsync('default', {
            name: 'Califnco Updates',
            importance: 5, // MAX
            vibrationPattern: [0, 250, 250, 250],
            lightColor: NOTIFICATION_ACCENT_COLOR,
            color: NOTIFICATION_ACCENT_COLOR,
          } as any)
          .catch(() => {});
      }
    }
  } catch {
    // Graceful no-op if native notification handler is unavailable in current runtime
  }
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  configureForegroundNotifications();

  try {
    const permsMod = getPermissionsModule();
    if (!permsMod?.getPermissionsAsync || !permsMod?.requestPermissionsAsync) {
      return null;
    }

    const { status: existingStatus } = await permsMod.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await permsMod.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const Device = safeRequire(['ExpoDevice'], () => require('expo-device'));
    const isPhysicalDevice = Device ? Boolean(Device.isDevice) : true;
    if (!isPhysicalDevice) {
      return null;
    }

    // Remote push notifications were removed from Android Expo Go in SDK 53+
    if (Platform.OS === 'android' && isRunningInExpoGo()) {
      return null;
    }

    // Attempt Expo / device push token retrieval only when required native modules exist
    const expoTokenMod = safeRequire(
      ['ExpoApplication', 'ExpoPushTokenManager', 'NotificationsServerRegistrationModule'],
      () => require('expo-notifications/build/getExpoPushTokenAsync')
    );
    if (expoTokenMod?.getExpoPushTokenAsync) {
      try {
        const expoToken = await expoTokenMod.getExpoPushTokenAsync();
        if (expoToken?.data) return expoToken.data;
      } catch {
        // Fall through to device push token fallback
      }
    }

    const deviceTokenMod = safeRequire(['ExpoPushTokenManager'], () =>
      require('expo-notifications/build/getDevicePushTokenAsync')
    );
    if (deviceTokenMod?.getDevicePushTokenAsync) {
      try {
        const deviceToken = await deviceTokenMod.getDevicePushTokenAsync();
        if (deviceToken?.data) return String(deviceToken.data);
      } catch {
        // Native push token modules unavailable in current runtime
      }
    }
  } catch (err) {
    console.warn('Push token registration notice:', err);
  }

  return null;
}

export async function sendLocalNotification(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  if (Platform.OS === 'web') return;

  configureForegroundNotifications();

  try {
    const schedulerMod = getSchedulerModule();
    if (!schedulerMod?.scheduleNotificationAsync) return;

    await schedulerMod.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        color: NOTIFICATION_ACCENT_COLOR,
        data: data || {},
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('Local notification notice:', err);
  }
}

export function subscribeToNotificationResponses(
  onResponse: (data: Record<string, unknown>) => void
): () => void {
  if (Platform.OS === 'web') return () => {};

  const emitterMod = getEmitterModule();
  if (!emitterMod) return () => {};

  try {
    if (typeof emitterMod.getLastNotificationResponse === 'function') {
      const lastResponse = emitterMod.getLastNotificationResponse();
      const lastData = lastResponse?.notification?.request?.content?.data;
      if (lastData && typeof lastData === 'object') {
        onResponse(lastData as Record<string, unknown>);
        emitterMod.clearLastNotificationResponse?.();
      }
    }
  } catch {
    // Ignore unavailable cold-start response reader
  }

  let subscription: { remove?: () => void } | null = null;
  try {
    if (typeof emitterMod.addNotificationResponseReceivedListener === 'function') {
      subscription = emitterMod.addNotificationResponseReceivedListener((response: any) => {
        const data = response?.notification?.request?.content?.data;
        if (data && typeof data === 'object') {
          onResponse(data as Record<string, unknown>);
        }
      });
    }
  } catch {
    // Ignore unavailable listener in non-native runtimes
  }

  return () => {
    try {
      subscription?.remove?.();
    } catch {
      // Ignore cleanup errors
    }
  };
}
