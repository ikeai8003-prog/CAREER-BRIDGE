import { describe, it, expect } from 'vitest';
import { buildNotifications, notificationIdFor } from './native/reminderNotifications';
import { decideBack } from './native/backButton';

const now = new Date('2026-11-18T06:00:00Z');
const base = { notes: null, active: true };

describe('reminder -> phone notification mapping', () => {
  it('maps daily, weekly and future one-off reminders; skips paused and past one-offs', () => {
    const list = buildNotifications([
      { ...base, id: 'a', title: 'Iron tablet', repeatRule: 'DAILY', nextDueAt: '2026-11-18T08:30:00Z' },
      { ...base, id: 'b', title: 'Vitamin D', repeatRule: 'WEEKLY', nextDueAt: '2026-11-17T08:00:00Z' },
      { ...base, id: 'c', title: 'Repeat CBC', repeatRule: 'NONE', nextDueAt: '2026-12-16T03:30:00Z' },
      { ...base, id: 'd', title: 'Old one-off', repeatRule: 'NONE', nextDueAt: '2026-11-01T03:30:00Z' },
      { ...base, id: 'e', title: 'Paused', repeatRule: 'DAILY', nextDueAt: '2026-11-19T08:00:00Z', active: false },
      { ...base, id: 'f', title: 'Bad date', repeatRule: 'NONE', nextDueAt: 'not-a-date' },
    ], now);
    expect(list.map((n) => n.extra.reminderId)).toEqual(['a', 'b', 'c']);
    expect(list[0].schedule).toMatchObject({ repeats: true, every: 'day', allowWhileIdle: true });
    expect(list[1].schedule).toMatchObject({ repeats: true, every: 'week' });
    expect(list[2].schedule).not.toHaveProperty('repeats');
    expect(list[0].title).toBe('Reminder: Iron tablet');
    expect(list[0].body).toBe("It's time: Iron tablet");
    expect(list[0].channelId).toBe('reminders');
  });

  it('gives each reminder a stable 32-bit id in our range', () => {
    const id = notificationIdFor('3f2c9a10-1111-4b8e-9c3a-abcdef012345');
    expect(id).toBe(notificationIdFor('3f2c9a10-1111-4b8e-9c3a-abcdef012345'));
    expect(id).toBeGreaterThanOrEqual(1_000_000);
    expect(id).toBeLessThan(2 ** 31);
    expect(notificationIdFor('a')).not.toBe(notificationIdFor('b'));
  });
});

describe('Android back button', () => {
  it('goes back on inner screens and asks twice before exiting on home', () => {
    expect(decideBack('/finance', 0, 10_000)).toBe('back');
    expect(decideBack('/dashboard', 0, 10_000)).toBe('hint');
    expect(decideBack('/dashboard', 9_000, 10_000)).toBe('exit');
    expect(decideBack('/dashboard', 7_000, 10_000)).toBe('hint');
    expect(decideBack('/', 9_500, 10_000)).toBe('exit');
  });
});
