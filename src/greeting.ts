export type GreetingText =
  | 'Good morning'
  | 'Good afternoon'
  | 'Good evening'
  | 'Good night';

/**
 * Returns the greeting for a local hour (0–23):
 * - 05:00–11:59 → Good morning
 * - 12:00–16:59 → Good afternoon
 * - 17:00–20:59 → Good evening
 * - 21:00–04:59 → Good night
 */
export function getGreetingForHour(hour: number): GreetingText {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;

  if (normalized >= 5 && normalized < 12) {
    return 'Good morning';
  }
  if (normalized >= 12 && normalized < 17) {
    return 'Good afternoon';
  }
  if (normalized >= 17 && normalized < 21) {
    return 'Good evening';
  }
  return 'Good night';
}

/**
 * Extracts the 24-hour clock hour (0–23) for a given Date in an IANA timezone.
 * Falls back to the visitor's local timezone if the supplied timezone is missing or invalid.
 */
export function getHourInTimezone(date: Date, timeZone?: string): number {
  if (!timeZone) {
    return date.getHours();
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      hourCycle: 'h23',
    });
    const hourPart = formatter.formatToParts(date).find((part) => part.type === 'hour');
    const parsed = hourPart ? Number.parseInt(hourPart.value, 10) : Number.NaN;
    if (Number.isFinite(parsed)) {
      return parsed % 24;
    }
  } catch {
    // Invalid IANA timezone; fall back to local clock
  }

  return date.getHours();
}

export function getGreetingForDate(date: Date, timeZone?: string): GreetingText {
  return getGreetingForHour(getHourInTimezone(date, timeZone));
}

export function formatLocalTime(date: Date, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timeZone || undefined,
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
}

/** Returns true during conventional daytime hours (06:00–17:59) for pre-weather fallback theming. */
export function isDaytimeHour(hour: number): boolean {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return normalized >= 6 && normalized < 18;
}
