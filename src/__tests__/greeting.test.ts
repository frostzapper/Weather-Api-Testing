import { describe, expect, it } from 'vitest';
import {
  getGreetingForHour,
  getHourInTimezone,
  isDaytimeHour,
} from '../greeting';

describe('getGreetingForHour', () => {
  it('returns Good morning from 05:00 through 11:59', () => {
    for (const hour of [5, 6, 8, 11]) {
      expect(getGreetingForHour(hour)).toBe('Good morning');
    }
  });

  it('returns Good afternoon from 12:00 through 16:59', () => {
    for (const hour of [12, 13, 15, 16]) {
      expect(getGreetingForHour(hour)).toBe('Good afternoon');
    }
  });

  it('returns Good evening from 17:00 through 20:59', () => {
    for (const hour of [17, 18, 19, 20]) {
      expect(getGreetingForHour(hour)).toBe('Good evening');
    }
  });

  it('returns Good night from 21:00 through 04:59', () => {
    for (const hour of [21, 22, 23, 0, 1, 2, 3, 4]) {
      expect(getGreetingForHour(hour)).toBe('Good night');
    }
  });

  it('switches cleanly at exact hour boundaries', () => {
    expect(getGreetingForHour(4.99)).toBe('Good night');
    expect(getGreetingForHour(5)).toBe('Good morning');
    expect(getGreetingForHour(11.99)).toBe('Good morning');
    expect(getGreetingForHour(12)).toBe('Good afternoon');
    expect(getGreetingForHour(16.99)).toBe('Good afternoon');
    expect(getGreetingForHour(17)).toBe('Good evening');
    expect(getGreetingForHour(20.99)).toBe('Good evening');
    expect(getGreetingForHour(21)).toBe('Good night');
  });

  it('normalizes negative and overflow hours', () => {
    expect(getGreetingForHour(24)).toBe('Good night');
    expect(getGreetingForHour(29)).toBe('Good morning');
    expect(getGreetingForHour(-1)).toBe('Good night');
  });
});

describe('timezone handling', () => {
  it('resolves exact minute boundaries in UTC', () => {
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T04:59:59Z'), 'UTC'))).toBe('Good night');
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T05:00:00Z'), 'UTC'))).toBe('Good morning');
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T11:59:59Z'), 'UTC'))).toBe('Good morning');
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T12:00:00Z'), 'UTC'))).toBe('Good afternoon');
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T16:59:59Z'), 'UTC'))).toBe('Good afternoon');
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T17:00:00Z'), 'UTC'))).toBe('Good evening');
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T20:59:59Z'), 'UTC'))).toBe('Good evening');
    expect(getGreetingForHour(getHourInTimezone(new Date('2026-06-15T21:00:00Z'), 'UTC'))).toBe('Good night');
  });

  it('respects the displayed location timezone', () => {
    // 2026-01-15 03:00Z is:
    // - 03:00 in UTC (Good night)
    // - 12:00 in Asia/Tokyo (UTC+9, Good afternoon)
    // - 19:00 previous day in America/Los_Angeles (UTC-8, Good evening)
    const instant = new Date('2026-01-15T03:00:00Z');
    expect(getHourInTimezone(instant, 'UTC')).toBe(3);
    expect(getGreetingForHour(getHourInTimezone(instant, 'UTC'))).toBe('Good night');
    expect(getHourInTimezone(instant, 'Asia/Tokyo')).toBe(12);
    expect(getGreetingForHour(getHourInTimezone(instant, 'Asia/Tokyo'))).toBe('Good afternoon');
    expect(getHourInTimezone(instant, 'America/Los_Angeles')).toBe(19);
    expect(getGreetingForHour(getHourInTimezone(instant, 'America/Los_Angeles'))).toBe('Good evening');
  });

  it('handles midnight (00:xx) properly without returning 24', () => {
    const midnightUtc = new Date('2026-06-15T00:15:00Z');
    expect(getHourInTimezone(midnightUtc, 'UTC')).toBe(0);
    expect(getGreetingForHour(getHourInTimezone(midnightUtc, 'UTC'))).toBe('Good night');
  });

  it('falls back safely when timezone is invalid', () => {
    const sample = new Date('2026-06-15T10:00:00');
    expect(getHourInTimezone(sample, 'Not/A_Real_Zone')).toBe(sample.getHours());
  });
});

describe('isDaytimeHour', () => {
  it('treats 06:00–17:59 as daytime fallback', () => {
    expect(isDaytimeHour(5)).toBe(false);
    expect(isDaytimeHour(6)).toBe(true);
    expect(isDaytimeHour(17)).toBe(true);
    expect(isDaytimeHour(18)).toBe(false);
  });
});
