/**
 * Native (Android) phone notifications for reminders.
 *
 * The server stays the source of truth: we fetch the user's reminders and mirror them as local
 * notifications on the device, so they ring even when the app is closed or offline.
 * Timing is inexact (within a few minutes) by design: exact alarms need an extra system permission.
 * On the web this module does nothing.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import api from '../services/api';

export interface ReminderLike {
  id: string; title: string; notes?: string | null; repeatRule: string; nextDueAt: string; active: boolean;
}

const CHANNEL_ID = 'reminders';
const ID_BASE = 1_000_000;          // our notification ids live in [ID_BASE, ID_BASE + 1e9)
let channelReady = false;

export const isNativeApp = () => Capacitor.isNativePlatform();

/** Stable positive int id from the reminder's UUID (Android needs 32-bit ints). */
export function notificationIdFor(reminderId: string): number {
  let h = 0;
  for (let i = 0; i < reminderId.length; i++) h = (Math.imul(31, h) + reminderId.charCodeAt(i)) | 0;
  return ID_BASE + (Math.abs(h) % 1_000_000_000);
}

/** Pure mapping, unit-tested: which local notifications should exist for these reminders. */
export function buildNotifications(reminders: ReminderLike[], now = new Date()) {
  return reminders
    .filter((r) => r.active)
    .map((r) => {
      const at = new Date(r.nextDueAt);
      if (isNaN(at.getTime())) return null;
      const repeating = r.repeatRule === 'DAILY' || r.repeatRule === 'WEEKLY';
      if (!repeating && at <= now) return null;                     // one-off already passed
      return {
        id: notificationIdFor(r.id),
        title: `Reminder: ${r.title}`,
        body: r.notes?.trim() || `It's time: ${r.title}`,
        channelId: CHANNEL_ID,
        extra: { reminderId: r.id, route: 'health-records' },
        schedule: repeating
          ? { at, repeats: true, every: (r.repeatRule === 'DAILY' ? 'day' : 'week') as 'day' | 'week', allowWhileIdle: true }
          : { at, allowWhileIdle: true },
      };
    })
    .filter((n): n is NonNullable<typeof n> => n !== null);
}

async function ensureChannel() {
  if (channelReady) return;
  await LocalNotifications.createChannel({
    id: CHANNEL_ID, name: 'Health reminders', description: 'Medicine, test and appointment reminders',
    importance: 4, visibility: 1, vibration: true,
  });
  channelReady = true;
}

/** Ask for permission (Android 13+). Call only from a user action, e.g. right after adding a reminder. */
export async function requestReminderPermission(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const cur = await LocalNotifications.checkPermissions();
    if (cur.display === 'granted') return true;
    const res = await LocalNotifications.requestPermissions();
    return res.display === 'granted';
  } catch {
    return false;
  }
}

/** Cancel all of our pending reminder notifications. */
export async function clearReminderNotifications() {
  if (!isNativeApp()) return;
  try {
    const { notifications } = await LocalNotifications.getPending();
    const ours = notifications.filter((n) => n.id >= ID_BASE);
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
  } catch { /* plugin unavailable */ }
}

/** Mirror the given reminders onto the device. Never prompts; silently skips if permission isn't granted. */
export async function syncReminderNotifications(reminders: ReminderLike[]) {
  if (!isNativeApp()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;
    await ensureChannel();
    await clearReminderNotifications();
    const list = buildNotifications(reminders);
    if (list.length) await LocalNotifications.schedule({ notifications: list });
  } catch (e) {
    console.warn('Reminder notification sync failed', e);
  }
}

/** Fetch reminders from the server and mirror them. Safe to call often. */
export async function refreshReminderNotifications() {
  if (!isNativeApp()) return;
  try {
    const { reminders } = await api.listReminders();
    await syncReminderNotifications(reminders);
  } catch { /* offline or logged out: keep what is already scheduled */ }
}

/** Tapping a reminder notification opens the Reminders page. */
export function onReminderTapped(navigate: (tab: string) => void) {
  if (!isNativeApp()) return () => {};
  const handle = LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    navigate((e.notification.extra as any)?.route || 'health-records');
  });
  return () => { handle.then((h) => h.remove()).catch(() => {}); };
}
