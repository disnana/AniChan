import type {Snapshot} from './model';
import type {NotificationPlan} from './notification-plan';
export type Permission = 'granted' | 'limited' | 'ask' | 'denied' | 'unsupported';
export const notificationsAvailable = false;
export async function readNotificationPermission(): Promise<Permission> {return 'unsupported';}
export async function requestNotificationPermission(): Promise<Permission> {return 'unsupported';}
export async function syncNotifications(_snapshot: Snapshot | undefined): Promise<NotificationPlan & {failed: number}> {
  return {items:[],unknown:0,passed:0,overLimit:0,failed:0};
}
