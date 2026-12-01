/**
 * Califnco Push & Local Notifications Service
 * Uses expo-notifications and expo-device for permission handling, push token retrieval,
 * foreground presentation, and instant local alerts on order/approval updates.
 */
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

let handlerConfigured = false;

export function configureForegroundNotifications(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'Califnco Updates',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0284C7',
    }).catch(() => {});
  }
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  configureForegroundNotifications();

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    if (!Device.isDevice) {
      return null;
    }

    // Try Expo push token first; fallback to native device push token (FCM/APNs) if no EAS projectId is configured
    try {
      const expoToken = await Notifications.getExpoPushTokenAsync();
      if (expoToken?.data) {
        return expoToken.data;
      }
    } catch {
      const deviceToken = await Notifications.getDevicePushTokenAsync();
      if (deviceToken?.data) {
        return String(deviceToken.data);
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
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: data || {},
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('Local notification schedule notice:', err);
  }
}
