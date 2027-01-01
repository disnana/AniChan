import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Snapshot } from './model';
import { NOTIFICATION_OWNER, reconcileNotificationPlan } from './notification-plan';
export type Permission = 'granted' | 'limited' | 'ask' | 'denied' | 'unsupported';
export const notificationsAvailable = Platform.OS === 'ios';

if (notificationsAvailable) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
    }),
  });
}

function permissionOf(preference: Notifications.NotificationPermissionsStatus): Permission {
  if (preference.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL || preference.ios?.status === Notifications.IosAuthorizationStatus.EPHEMERAL) return 'limited';
  if (preference.ios?.status === Notifications.IosAuthorizationStatus.DENIED || !preference.canAskAgain && !preference.granted) return 'denied';
  return preference.granted ? 'granted' : 'ask';
}
export async function readNotificationPermission(): Promise<Permission> {
  return notificationsAvailable ? permissionOf(await Notifications.getPermissionsAsync()) : 'unsupported';
}
export async function requestNotificationPermission(): Promise<Permission> {
  return notificationsAvailable
    ? permissionOf(await Notifications.requestPermissionsAsync({ios:{allowAlert:true,allowBadge:false,allowSound:false}}))
    : 'unsupported';
}
export async function syncNotifications(snapshot: Snapshot | undefined) {
  if (!notificationsAvailable) return {items:[],unknown:0,passed:0,overLimit:0,failed:0};
  return reconcileNotificationPlan({
    list: async () => (await Notifications.getAllScheduledNotificationsAsync())
      .map(({identifier,content}) => ({identifier,data:content.data})),
    cancel: Notifications.cancelScheduledNotificationAsync,
    schedule: async item => {
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: {title:item.title, body:item.body, data:{owner:NOTIFICATION_OWNER,version:item.version}},
        trigger: {type: Notifications.SchedulableTriggerInputTypes.DATE, date:item.at},
      });
    },
  }, snapshot);
}
