export type GreetingText =
  | 'Good morning'
  | 'Good afternoon'
  | 'Good evening'
  | 'Good night';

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
  * Read the hour in the selected location's time zone.
  * Use the browser's clock if the zone is missing or invalid.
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
  }

  return date.getHours();
}

/** Preview mode assumes daylight from 06:00 until 18:00. */
export function isDaytimeHour(hour: number): boolean {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return normalized >= 6 && normalized < 18;
}
