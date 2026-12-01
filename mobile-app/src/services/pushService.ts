/**
 * Califnco Push & Local Notifications Service
 * Uses lazy module loading so missing native modules in Expo Go never crash startup.
 */
import { Platform } from 'react-native';

let handlerConfigured = false;

function getHandlerModule(): any {
  try {
    return require('expo-notifications/build/NotificationsHandler');
  } catch {
    return null;
  }
}

function getPermissionsModule(): any {
  try {
    return require('expo-notifications/build/NotificationPermissions');
  } catch {
    return null;
  }
}

function getSchedulerModule(): any {
  try {
    return require('expo-notifications/build/scheduleNotificationAsync');
  } catch {
    return null;
  }
}

function getChannelModule(): any {
  try {
    return require('expo-notifications/build/setNotificationChannelAsync');
  } catch {
    return null;
  }
}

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
            lightColor: '#0284C7',
          })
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

    let isPhysicalDevice = true;
    try {
      const Device = require('expo-device');
      isPhysicalDevice = Boolean(Device?.isDevice);
    } catch {
      isPhysicalDevice = true;
    }
    if (!isPhysicalDevice) {
      return null;
    }

    // Attempt Expo / device push token retrieval only if native ExpoApplication is available
    try {
      const expoTokenMod = require('expo-notifications/build/getExpoPushTokenAsync');
      if (expoTokenMod?.getExpoPushTokenAsync) {
        const expoToken = await expoTokenMod.getExpoPushTokenAsync();
        if (expoToken?.data) return expoToken.data;
      }
    } catch {
      try {
        const deviceTokenMod = require('expo-notifications/build/getDevicePushTokenAsync');
        if (deviceTokenMod?.getDevicePushTokenAsync) {
          const deviceToken = await deviceTokenMod.getDevicePushTokenAsync();
          if (deviceToken?.data) return String(deviceToken.data);
        }
      } catch {
        // ExpoApplication native module unavailable in current Expo Go client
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
        data: data || {},
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('Local notification notice:', err);
  }
}
