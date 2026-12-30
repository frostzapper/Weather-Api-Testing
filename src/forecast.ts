import { getHourInTimezone } from './greeting';
import type {
  DailySunTimes,
  ForecastData,
  HourlyForecastEntry,
  SkyPeriod,
  SkyState,
  WeatherSnapshot,
} from './types';

export const MIN_FORECAST_OFFSET = 0;
export const MAX_FORECAST_OFFSET = 12;

export function clampForecastOffset(offset: number): number {
  if (!Number.isFinite(offset)) return MIN_FORECAST_OFFSET;
  return Math.max(MIN_FORECAST_OFFSET, Math.min(MAX_FORECAST_OFFSET, Math.round(offset)));
}

export function clampForecastOffsetContinuous(offset: number): number {
  if (!Number.isFinite(offset)) return MIN_FORECAST_OFFSET;
  return Math.max(MIN_FORECAST_OFFSET, Math.min(MAX_FORECAST_OFFSET, offset));
}

/**
 * Parses a local ISO datetime string (e.g. "2026-12-29T20:15") into minutes since
 * an arbitrary UTC epoch without applying the visitor browser's local timezone.
 */
export function parseLocalIsoMinutes(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso.trim());
  if (!match) return null;

  const year = Number.parseInt(match[1] ?? '', 10);
  const month = Number.parseInt(match[2] ?? '', 10);
  const day = Number.parseInt(match[3] ?? '', 10);
  const hour = Number.parseInt(match[4] ?? '', 10);
  const minute = Number.parseInt(match[5] ?? '', 10);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !Number.isFinite(hour) ||
    !Number.isFinite(minute)
  ) {
    return null;
  }

  return Math.floor(Date.UTC(year, month - 1, day, hour, minute) / 60_000);
}

/** Extracts the local hour (0–23) from an ISO datetime string like "2026-12-29T07:00". */
export function extractHourFromLocalIso(iso: string): number | null {
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return null;
  const hour = Number.parseInt(match[1] ?? '', 10);
  return Number.isFinite(hour) ? hour % 24 : null;
}

/** Extracts the local HH:MM string formatted according to a clean 24-hour or locale display. */
export function formatLocalIsoClock(iso: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return '--:--';
  return `${match[1]}:${match[2]}`;
}

/** Returns a local ISO date string "YYYY-MM-DDTHH:MM" for a Date in a given IANA timezone. */
export function getLocalIsoForTimezone(date: Date, timeZone?: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '00';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
  } catch {
    const y = String(date.getFullYear()).padStart(4, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d}T${h}:${min}`;
  }
}

/**
 * Finds the index in `hourly` that corresponds to the current local hour
 * (matching the hour containing `referenceIso`, falling back to the nearest future slot).
 */
export function findCurrentHourIndex(
  hourly: readonly HourlyForecastEntry[],
  referenceIso: string,
): number {
  if (hourly.length === 0) return -1;

  const refMinutes = parseLocalIsoMinutes(referenceIso);
  if (refMinutes === null) return 0;

  // Floor to the start of the current hour so e.g. 20:45 maps to 20:00
  const refHourStart = Math.floor(refMinutes / 60) * 60;

  let exactIdx = -1;
  let closestIdx = 0;
  let closestDiff = Number.POSITIVE_INFINITY;

  for (let i = 0; i < hourly.length; i++) {
    const entry = hourly[i];
    if (!entry) continue;
    const mins = parseLocalIsoMinutes(entry.timeIso);
    if (mins === null) continue;

    if (mins === refHourStart) {
      exactIdx = i;
      break;
    }

    const diff = Math.abs(mins - refHourStart);
    if (diff < closestDiff) {
      closestDiff = diff;
      closestIdx = i;
    }
  }

  return exactIdx >= 0 ? exactIdx : closestIdx;
}

/**
 * Builds the ordered list of forecast slots from "Now" (index 0) through
 * "+12h" (index 12) when available in Open-Meteo's hourly forecast array.
 */
export function selectHourlyWindow(
  hourly: readonly HourlyForecastEntry[],
  referenceIso: string,
  hoursAhead = MAX_FORECAST_OFFSET,
): HourlyForecastEntry[] {
  const startIdx = findCurrentHourIndex(hourly, referenceIso);
  if (startIdx < 0) return [];

  const maxSlots = Math.max(0, Math.round(hoursAhead)) + 1;
  return hourly.slice(startIdx, startIdx + maxSlots);
}

export interface SelectedForecastView {
  offsetHours: number;
  isForecast: boolean;
  snapshot: WeatherSnapshot;
  localIso: string;
  localHour: number;
  clockLabel: string;
}

/**
 * Resolves the weather snapshot & displayed local time for a slider offset (0..12).
 * Offset 0 always returns the live current observation; offsets 1..12 select the
 * matching hourly Open-Meteo forecast entry, counting forward from the current time.
 */
export function selectForecastAtOffset(
  forecast: ForecastData,
  requestedOffset: number,
  now: Date = new Date(),
): SelectedForecastView {
  const offset = clampForecastOffset(requestedOffset);
  const currentIso = getLocalIsoForTimezone(now, forecast.current.timezone);

  if (offset === 0) {
    return {
      offsetHours: 0,
      isForecast: false,
      snapshot: forecast.current,
      localIso: currentIso,
      localHour: getHourInTimezone(now, forecast.current.timezone),
      clockLabel: formatLocalIsoClock(currentIso),
    };
  }

  // Use the current observation time as the reference, ensuring "Now" is the true starting point
  const referenceIso = forecast.current.observedAtIso || currentIso;
  const refMinutes = parseLocalIsoMinutes(referenceIso);
  
  if (refMinutes === null) {
    // Fallback to current observation if parsing fails
    return {
      offsetHours: 0,
      isForecast: false,
      snapshot: forecast.current,
      localIso: currentIso,
      localHour: getHourInTimezone(now, forecast.current.timezone),
      clockLabel: formatLocalIsoClock(currentIso),
    };
  }

  // Find the first hourly entry that is AFTER the current time
  // This ensures we always move forward, never backwards
  const targetMinutes = refMinutes + offset * 60;
  
  let chosen: HourlyForecastEntry | undefined;
  let minDistance = Number.POSITIVE_INFINITY;
  
  for (const entry of forecast.hourly) {
    const entryMinutes = parseLocalIsoMinutes(entry.timeIso);
    if (entryMinutes === null) continue;
    
    // Only consider entries that are at or after the target time
    if (entryMinutes >= targetMinutes) {
      const distance = entryMinutes - targetMinutes;
      if (distance < minDistance) {
        minDistance = distance;
        chosen = entry;
      }
    }
  }

  if (!chosen) {
    // No future entries found, use the last available entry
    chosen = forecast.hourly[forecast.hourly.length - 1];
  }

  if (!chosen) {
    return {
      offsetHours: 0,
      isForecast: false,
      snapshot: forecast.current,
      localIso: currentIso,
      localHour: getHourInTimezone(now, forecast.current.timezone),
      clockLabel: formatLocalIsoClock(currentIso),
    };
  }

  const hour = extractHourFromLocalIso(chosen.timeIso) ?? getHourInTimezone(now, forecast.current.timezone);

  return {
    offsetHours: offset,
    isForecast: true,
    localIso: chosen.timeIso,
    localHour: hour,
    clockLabel: formatLocalIsoClock(chosen.timeIso),
    snapshot: {
      temperatureC: chosen.temperatureC,
      humidityPercent: chosen.humidityPercent,
      isDay: chosen.isDay,
      precipitationMm: chosen.precipitationMm,
      weatherCode: chosen.weatherCode,
      cloudCoverPercent: chosen.cloudCoverPercent,
      windSpeedKmh: chosen.windSpeedKmh,
      windDirectionDeg: chosen.windDirectionDeg,
      timezone: forecast.current.timezone,
      observedAtIso: chosen.timeIso,
    },
  };
}

function findSunTimesForDate(dailySun: readonly DailySunTimes[], localIso: string): DailySunTimes | null {
  const datePart = localIso.slice(0, 10);
  const exact = dailySun.find((d) => d.dateIso === datePart);
  return exact ?? dailySun[0] ?? null;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes a smooth sky phase using the displayed location's real sunrise and sunset.
 * Twilight spans 45 minutes before to 45 minutes after sunrise/sunset.
 */
export function computeSkyState(
  localIso: string,
  dailySun: readonly DailySunTimes[],
  fallbackIsDay: boolean,
  skyDarkness = 0,
): SkyState {
  const TWILIGHT_HALF_WINDOW_MIN = 45;
  const nowMinutes = parseLocalIsoMinutes(localIso);
  const sunTimes = findSunTimesForDate(dailySun, localIso);

  if (nowMinutes === null || !sunTimes) {
    const daylight = fallbackIsDay ? 1 : 0;
    const useLightText = !fallbackIsDay || skyDarkness >= 0.62;
    return {
      period: fallbackIsDay ? 'day' : 'night',
      daylight,
      twilight: 0,
      useLightText,
    };
  }

  const sunriseMin = parseLocalIsoMinutes(sunTimes.sunriseIso);
  const sunsetMin = parseLocalIsoMinutes(sunTimes.sunsetIso);

  if (sunriseMin === null || sunsetMin === null) {
    const daylight = fallbackIsDay ? 1 : 0;
    return {
      period: fallbackIsDay ? 'day' : 'night',
      daylight,
      twilight: 0,
      useLightText: !fallbackIsDay || skyDarkness >= 0.62,
    };
  }

  const distSunrise = Math.abs(nowMinutes - sunriseMin);
  const distSunset = Math.abs(nowMinutes - sunsetMin);

  let daylight: number;
  let twilight = 0;
  let period: SkyPeriod;

  if (nowMinutes < sunriseMin - TWILIGHT_HALF_WINDOW_MIN || nowMinutes > sunsetMin + TWILIGHT_HALF_WINDOW_MIN) {
    daylight = 0;
    period = 'night';
  } else if (distSunrise <= TWILIGHT_HALF_WINDOW_MIN) {
    daylight = smoothstep(sunriseMin - TWILIGHT_HALF_WINDOW_MIN, sunriseMin + TWILIGHT_HALF_WINDOW_MIN, nowMinutes);
    twilight = 1 - distSunrise / TWILIGHT_HALF_WINDOW_MIN;
    period = 'sunrise';
  } else if (distSunset <= TWILIGHT_HALF_WINDOW_MIN) {
    daylight = 1 - smoothstep(sunsetMin - TWILIGHT_HALF_WINDOW_MIN, sunsetMin + TWILIGHT_HALF_WINDOW_MIN, nowMinutes);
    twilight = 1 - distSunset / TWILIGHT_HALF_WINDOW_MIN;
    period = 'sunset';
  } else {
    daylight = 1;
    period = 'day';
  }

  // Account for storm/overcast darkness when picking dark vs light UI ink for high contrast
  // (keeps heavy rain/overcast safely readable with dark ink on light grey OR light ink on deep slate)
  const perceivedBrightness = daylight * (1 - skyDarkness * 0.62);
  const useLightText = perceivedBrightness < 0.42;

  return {
    period,
    daylight: Number(daylight.toFixed(3)),
    twilight: Number(twilight.toFixed(3)),
    useLightText,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export interface CelestialPosition {
  x: number;
  y: number;
  opacity: number;
}

export interface ContinuousForecastView {
  offsetHours: number;
  isForecast: boolean;
  /** Snapped to the nearest hour for weather readings */
  snapshot: WeatherSnapshot;
  /** Interpolated sky state for smooth visual transitions */
  skyState: SkyState;
  localIso: string;
  localHour: number;
  clockLabel: string;
  /** Sun position and visibility for interpolated rendering */
  sunPosition: CelestialPosition | null;
  /** Moon position and visibility for interpolated rendering */
  moonPosition: CelestialPosition | null;
}

/**
 * Computes sun position based on time of day relative to sunrise/sunset.
 * Returns null if sun should not be visible.
 */
function computeSunPosition(
  localIso: string,
  dailySun: readonly DailySunTimes[],
  width: number,
  height: number,
): CelestialPosition | null {
  const nowMinutes = parseLocalIsoMinutes(localIso);
  const sunTimes = findSunTimesForDate(dailySun, localIso);
  
  if (nowMinutes === null || !sunTimes) return null;
  
  const sunriseMin = parseLocalIsoMinutes(sunTimes.sunriseIso);
  const sunsetMin = parseLocalIsoMinutes(sunTimes.sunsetIso);
  
  if (sunriseMin === null || sunsetMin === null) return null;
  
  // Sun is visible from sunrise to sunset
  if (nowMinutes < sunriseMin || nowMinutes > sunsetMin) return null;
  
  // Compute position along arc from east (sunrise) → south (noon) → west (sunset)
  const dayProgress = (nowMinutes - sunriseMin) / (sunsetMin - sunriseMin);
  
  // Arc from east (left ~0.22) → overhead (center, ~0.5) → west (right ~0.78)
  // Using a sine arc for realistic solar path
  const arcAngle = dayProgress * Math.PI; // 0 to π
  const xRatio = 0.22 + (1 - Math.cos(arcAngle)) * 0.28; // East to west
  const yRatio = 0.52 - Math.sin(arcAngle) * 0.32; // Peak at noon
  
  // Fade in/out during twilight (45 minutes before/after sunrise/sunset)
  const TWILIGHT_MIN = 45;
  const fadeIn = Math.min(1, (nowMinutes - sunriseMin) / TWILIGHT_MIN);
  const fadeOut = Math.min(1, (sunsetMin - nowMinutes) / TWILIGHT_MIN);
  const opacity = Math.min(fadeIn, fadeOut);
  
  return {
    x: width * xRatio,
    y: height * yRatio,
    opacity: Math.max(0, Math.min(1, opacity)),
  };
}

/**
 * Computes moon position (opposite to sun, approximate).
 * Returns null if moon should not be visible.
 */
function computeMoonPosition(
  localIso: string,
  dailySun: readonly DailySunTimes[],
  width: number,
  height: number,
): CelestialPosition | null {
  const nowMinutes = parseLocalIsoMinutes(localIso);
  const sunTimes = findSunTimesForDate(dailySun, localIso);
  
  if (nowMinutes === null || !sunTimes) return null;
  
  const sunriseMin = parseLocalIsoMinutes(sunTimes.sunriseIso);
  const sunsetMin = parseLocalIsoMinutes(sunTimes.sunsetIso);
  
  if (sunriseMin === null || sunsetMin === null) return null;
  
  // Moon is visible from sunset to sunrise (next day)
  const isNight = nowMinutes < sunriseMin || nowMinutes > sunsetMin;
  if (!isNight) return null;
  
  // Compute night progress
  let nightProgress: number;
  if (nowMinutes > sunsetMin) {
    // Evening to midnight
    const nightLength = (24 * 60 - sunsetMin) + sunriseMin;
    nightProgress = (nowMinutes - sunsetMin) / nightLength;
  } else {
    // Midnight to morning
    const nightLength = (24 * 60 - sunsetMin) + sunriseMin;
    nightProgress = ((24 * 60 - sunsetMin) + nowMinutes) / nightLength;
  }
  
  // Moon follows similar arc, east to west
  const arcAngle = nightProgress * Math.PI;
  const xRatio = 0.22 + (1 - Math.cos(arcAngle)) * 0.28;
  const yRatio = 0.52 - Math.sin(arcAngle) * 0.32;
  
  // Fade in/out during twilight
  const TWILIGHT_MIN = 45;
  let fadeIn = 1;
  let fadeOut = 1;
  
  if (nowMinutes > sunsetMin) {
    fadeIn = Math.min(1, (nowMinutes - sunsetMin) / TWILIGHT_MIN);
  }
  if (nowMinutes < sunriseMin) {
    fadeOut = Math.min(1, (sunriseMin - nowMinutes) / TWILIGHT_MIN);
  }
  
  const opacity = Math.min(fadeIn, fadeOut);
  
  return {
    x: width * xRatio,
    y: height * yRatio,
    opacity: Math.max(0, Math.min(1, opacity)),
  };
}

/**
 * Selects forecast with continuous interpolation for smooth sky/celestial transitions.
 * Weather readings (temp, humidity, etc.) are snapped to nearest hour.
 * Sky state, sun/moon positions are interpolated for smooth dragging.
 */
export function selectForecastAtOffsetContinuous(
  forecast: ForecastData,
  requestedOffset: number,
  now: Date = new Date(),
  screenWidth = 1920,
  screenHeight = 1080,
): ContinuousForecastView {
  const offset = clampForecastOffsetContinuous(requestedOffset);
  
  // Snap to nearest hour for data readings
  const snappedOffset = Math.round(offset);
  const snappedView = selectForecastAtOffset(forecast, snappedOffset, now);
  
  if (offset === 0 || Math.abs(offset - snappedOffset) < 0.01) {
    // At exact hour, no interpolation needed
    const skyState = computeSkyState(
      snappedView.localIso,
      forecast.dailySun,
      snappedView.snapshot.isDay,
      0,
    );
    
    const sunPosition = computeSunPosition(snappedView.localIso, forecast.dailySun, screenWidth, screenHeight);
    const moonPosition = computeMoonPosition(snappedView.localIso, forecast.dailySun, screenWidth, screenHeight);
    
    return {
      ...snappedView,
      skyState,
      sunPosition,
      moonPosition,
    };
  }
  
  // Interpolate between hours for smooth visual transitions
  const lowerHour = Math.floor(offset);
  const upperHour = Math.ceil(offset);
  const t = offset - lowerHour; // Fractional part (0 to 1)
  
  // Get the views for both hours
  const lowerView = selectForecastAtOffset(forecast, lowerHour, now);
  const upperView = selectForecastAtOffset(forecast, upperHour, now);
  
  // Parse times to compute the interpolated ISO
  const lowerMinutes = parseLocalIsoMinutes(lowerView.localIso);
  const upperMinutes = parseLocalIsoMinutes(upperView.localIso);
  
  if (lowerMinutes === null || upperMinutes === null) {
    // Fallback to snapped view
    const skyState = computeSkyState(
      snappedView.localIso,
      forecast.dailySun,
      snappedView.snapshot.isDay,
      0,
    );
    
    const sunPosition = computeSunPosition(snappedView.localIso, forecast.dailySun, screenWidth, screenHeight);
    const moonPosition = computeMoonPosition(snappedView.localIso, forecast.dailySun, screenWidth, screenHeight);
    
    return {
      ...snappedView,
      skyState,
      sunPosition,
      moonPosition,
    };
  }
  
  // Interpolate time between the two entries
  const interpolatedMinutes = Math.round(lowerMinutes + (upperMinutes - lowerMinutes) * t);
  
  // Convert back to ISO format
  const interpolatedDate = new Date(interpolatedMinutes * 60_000);
  const y = interpolatedDate.getUTCFullYear();
  const m = String(interpolatedDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(interpolatedDate.getUTCDate()).padStart(2, '0');
  const h = String(interpolatedDate.getUTCHours()).padStart(2, '0');
  const min = String(interpolatedDate.getUTCMinutes()).padStart(2, '0');
  const interpolatedIso = `${y}-${m}-${d}T${h}:${min}`;
  
  // Compute interpolated sky state
  const lowerSky = computeSkyState(lowerView.localIso, forecast.dailySun, lowerView.snapshot.isDay, 0);
  const upperSky = computeSkyState(upperView.localIso, forecast.dailySun, upperView.snapshot.isDay, 0);
  
  const interpolatedSky: SkyState = {
    period: t < 0.5 ? lowerSky.period : upperSky.period,
    daylight: Number(lerp(lowerSky.daylight, upperSky.daylight, t).toFixed(3)),
    twilight: Number(lerp(lowerSky.twilight, upperSky.twilight, t).toFixed(3)),
    useLightText: t < 0.5 ? lowerSky.useLightText : upperSky.useLightText,
  };
  
  // Compute celestial positions at interpolated time
  const sunPosition = computeSunPosition(interpolatedIso, forecast.dailySun, screenWidth, screenHeight);
  const moonPosition = computeMoonPosition(interpolatedIso, forecast.dailySun, screenWidth, screenHeight);
  
  // Use snapped time for data display
  const clockLabel = snappedView.clockLabel;
  
  return {
    offsetHours: offset,
    isForecast: offset > 0,
    snapshot: snappedView.snapshot, // Snapped to nearest hour
    skyState: interpolatedSky, // Interpolated
    localIso: interpolatedIso,
    localHour: snappedView.localHour,
    clockLabel,
    sunPosition,
    moonPosition,
  };
}
