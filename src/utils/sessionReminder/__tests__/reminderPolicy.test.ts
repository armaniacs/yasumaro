import { describe, it, expect } from 'vitest';
import {
  REMINDER_MAX_CANDIDATES,
  UNREAD_SCROLL_RATIO,
  shouldFireReminderToday,
} from '../reminderPolicy.js';

describe('reminderPolicy', () => {
  it('owns the existing unread threshold and candidate cap', () => {
    expect(UNREAD_SCROLL_RATIO).toBe(0.9);
    expect(REMINDER_MAX_CANDIDATES).toBe(3);
  });

  it('opens the daily gate unless the last-fired day is today', () => {
    expect(shouldFireReminderToday(null, '2027-01-01')).toBe(true);
    expect(shouldFireReminderToday('2026-12-31', '2027-01-01')).toBe(true);
    expect(shouldFireReminderToday('2027-01-01', '2027-01-01')).toBe(false);
  });
});
