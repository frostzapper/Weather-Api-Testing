import { describe, expect, it } from 'vitest';
import {
  clampForecastOffset,
  computeSkyState,
  findCurrentHourIndex,
  selectForecastAtOffset,
  selectHourlyWindow,
} from '../forecast';
import type { DailySunTimes, ForecastData, HourlyForecastEntry } from '../types';

function makeHourlySequence(startIso: string, count: number): HourlyForecastEntry[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(startIso);
  if (!match) throw new Error('Invalid start ISO');
  const startMs = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );

  return Array.from({ length: count }, (_, idx) => {
    const dt = new Date(startMs + idx * 3_600_000);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    const h = String(dt.getUTCHours()).padStart(2, '0');
    return {
      timeIso: `${y}-${m}-${d}T${h}:00`,
      temperatureC: 10 + idx,
      humidityPercent: 50 + idx,
      precipitationMm: idx % 3 === 0 ? 1.2 : 0,
      weatherCode: idx < 4 ? 0 : idx < 8 ? 61 : 95,
      cloudCoverPercent: idx * 4,
      windSpeedKmh: 8 + idx,
      windDirectionDeg: (idx * 30) % 360,
      isDay: dt.getUTCHours() >= 6 && dt.getUTCHours() < 18,
    };
  });
}

function makeForecast(observedAtIso: string, hourlyCount = 30): ForecastData {
  const hourly = makeHourlySequence('2026-12-29T00:00', hourlyCount);
  const dailySun: DailySunTimes[] = [
    {
      dateIso: '2026-12-29',
      sunriseIso: '2026-12-29T07:00',
      sunsetIso: '2026-12-29T17:00',
    },
    {
      dateIso: '2026-12-30',
      sunriseIso: '2026-12-30T07:01',
      sunsetIso: '2026-12-30T17:01',
    },
  ];

  return {
    current: {
      temperatureC: 18,
      humidityPercent: 60,
      isDay: true,
      precipitationMm: 0,
      weatherCode: 1,
      cloudCoverPercent: 20,
      windSpeedKmh: 12,
      windDirectionDeg: 180,
      timezone: 'UTC',
      observedAtIso,
    },
    hourly,
    dailySun,
  };
}

describe('clampForecastOffset', () => {
  it('clamps slider offsets to 0..12 hours', () => {
    expect(clampForecastOffset(-3)).toBe(0);
    expect(clampForecastOffset(0)).toBe(0);
    expect(clampForecastOffset(5.4)).toBe(5);
    expect(clampForecastOffset(12)).toBe(12);
    expect(clampForecastOffset(24)).toBe(12);
    expect(clampForecastOffset(Number.NaN)).toBe(0);
  });
});

describe('hourly forecast slider selection', () => {
  it('matches the current hour floor (e.g. 14:45 → 14:00)', () => {
    const hourly = makeHourlySequence('2026-12-29T00:00', 24);
    expect(findCurrentHourIndex(hourly, '2026-12-29T14:45')).toBe(14);
    expect(findCurrentHourIndex(hourly, '2026-12-29T00:05')).toBe(0);
  });

  it('builds a 13-slot window (Now through +12h) across midnight', () => {
    const hourly = makeHourlySequence('2026-12-29T00:00', 48);
    const windowEntries = selectHourlyWindow(hourly, '2026-12-29T20:30');
    expect(windowEntries).toHaveLength(13);
    expect(windowEntries[0]?.timeIso).toBe('2026-12-29T20:00');
    expect(windowEntries[4]?.timeIso).toBe('2026-12-30T00:00');
    expect(windowEntries[12]?.timeIso).toBe('2026-12-30T08:00');
  });

  it('returns live current observation when offset is 0', () => {
    const forecast = makeForecast('2026-12-29T10:15', 36);
    const view = selectForecastAtOffset(forecast, 0, new Date('2026-12-29T10:15:00Z'));

    expect(view.isForecast).toBe(false);
    expect(view.offsetHours).toBe(0);
    expect(view.snapshot.temperatureC).toBe(18);
    expect(view.snapshot.weatherCode).toBe(1);
    expect(view.clockLabel).toBe('10:15');
    expect(view.localHour).toBe(10);
  });

  it('selects exact +N hour forecast entries and rolls cleanly into next day', () => {
    const forecast = makeForecast('2026-12-29T20:15', 40);
    const plus1 = selectForecastAtOffset(forecast, 1, new Date('2026-12-29T20:15:00Z'));
    const plus6 = selectForecastAtOffset(forecast, 6, new Date('2026-12-29T20:15:00Z'));
    const plus12 = selectForecastAtOffset(forecast, 12, new Date('2026-12-29T20:15:00Z'));

    expect(plus1.isForecast).toBe(true);
    // Current time is 20:15, so +1 hour = 21:15. The next available hourly slot is 22:00
    expect(plus1.localIso).toBe('2026-12-29T22:00');
    expect(plus1.localHour).toBe(22);
    expect(plus1.clockLabel).toBe('22:00');
    expect(plus1.snapshot.temperatureC).toBe(32); // hourly[22]

    // +6 hours from 20:15 = 02:15 next day, next slot is 03:00
    expect(plus6.localIso).toBe('2026-12-30T03:00');
    expect(plus6.localHour).toBe(3);
    expect(plus6.clockLabel).toBe('03:00');

    // +12 hours from 20:15 = 08:15 next day, next slot is 09:00
    expect(plus12.localIso).toBe('2026-12-30T09:00');
    expect(plus12.localHour).toBe(9);
    expect(plus12.clockLabel).toBe('09:00');
  });

  it('clamps out-of-range offsets to the nearest valid slot', () => {
    const forecast = makeForecast('2026-12-29T10:00', 36);
    const high = selectForecastAtOffset(forecast, 99, new Date('2026-12-29T10:00:00Z'));
    expect(high.offsetHours).toBe(12);
    expect(high.localIso).toBe('2026-12-29T22:00');

    const low = selectForecastAtOffset(forecast, -5, new Date('2026-12-29T10:00:00Z'));
    expect(low.offsetHours).toBe(0);
    expect(low.isForecast).toBe(false);
  });

  it('falls back safely to current weather when hourly data is missing', () => {
    const forecast = makeForecast('2026-12-29T10:00', 0);
    const view = selectForecastAtOffset(forecast, 5, new Date('2026-12-29T10:00:00Z'));
    expect(view.isForecast).toBe(false);
    expect(view.offsetHours).toBe(0);
    expect(view.snapshot).toBe(forecast.current);
  });
});

describe('computeSkyState (sunrise / sunset / day / night)', () => {
  const dailySun: DailySunTimes[] = [
    {
      dateIso: '2026-12-29',
      sunriseIso: '2026-12-29T07:00',
      sunsetIso: '2026-12-29T17:00',
    },
  ];

  it('identifies full day, full night, sunrise, and sunset transitions', () => {
    const noon = computeSkyState('2026-12-29T12:00', dailySun, true, 0);
    expect(noon.period).toBe('day');
    expect(noon.daylight).toBe(1);
    expect(noon.useLightText).toBe(false);

    const sunrise = computeSkyState('2026-12-29T07:00', dailySun, true, 0);
    expect(sunrise.period).toBe('sunrise');
    expect(sunrise.twilight).toBe(1);
    expect(sunrise.daylight).toBeCloseTo(0.5, 2);

    const sunset = computeSkyState('2026-12-29T17:00', dailySun, true, 0);
    expect(sunset.period).toBe('sunset');
    expect(sunset.twilight).toBe(1);
    expect(sunset.daylight).toBeCloseTo(0.5, 2);

    const night = computeSkyState('2026-12-29T22:00', dailySun, false, 0);
    expect(night.period).toBe('night');
    expect(night.daylight).toBe(0);
    expect(night.useLightText).toBe(true);
  });

  it('switches to light text during very dark daytime thunderstorms', () => {
    const storm = computeSkyState('2026-12-29T12:00', dailySun, true, 0.96);
    expect(storm.useLightText).toBe(true);
  });
});

describe('forecast slider time progression (bug fix)', () => {
  it('time moves forward only - never jumps backwards when slider increases', () => {
    // Simulate the bug scenario: current time is 20:45, but hourly data starts at 20:00
    // The slider should start at the ACTUAL current time (20:45), not jump back to 20:00
    const forecast = makeForecast('2026-12-29T20:45', 48);
    const now = new Date('2026-12-29T20:45:00Z');
    
    // Get the "Now" (offset=0) state
    const offset0 = selectForecastAtOffset(forecast, 0, now);
    
    // Get offset +1 hour
    const offset1 = selectForecastAtOffset(forecast, 1, now);
    
    // Parse times as minutes for comparison
    const parseTime = (iso: string): number => {
      const match = /T(\d{2}):(\d{2})/.exec(iso);
      if (!match) return 0;
      return Number(match[1]) * 60 + Number(match[2]);
    };
    
    const time0 = parseTime(offset0.localIso);
    const time1 = parseTime(offset1.localIso);
    
    // Time must NEVER go backwards
    expect(time1).toBeGreaterThanOrEqual(time0);
    
    // Specifically, offset=0 should show 20:45 (current time), not 20:00
    expect(offset0.localIso).toContain('T20:45');
    
    // And offset=1 should be at least 1 hour ahead: 21:45 or later
    expect(time1).toBeGreaterThanOrEqual(time0 + 60);
  });

  it('time progresses monotonically through midnight boundary', () => {
    // Start at 23:30 on Dec 29 and verify progression through midnight
    const forecast = makeForecast('2026-12-29T23:30', 48);
    const now = new Date('2026-12-29T23:30:00Z');
    
    const times: number[] = [];
    const isos: string[] = [];
    
    // Check offsets 0 through 5 (which will cross midnight)
    for (let offset = 0; offset <= 5; offset++) {
      const view = selectForecastAtOffset(forecast, offset, now);
      isos.push(view.localIso);
      
      // Convert to comparable time value (handling day wrap)
      const match = /(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(view.localIso);
      if (match) {
        const day = Number(match[3]);
        const hour = Number(match[4]);
        const minute = Number(match[5]);
        // Convert to minutes from start of Dec 29
        const totalMinutes = (day - 29) * 24 * 60 + hour * 60 + minute;
        times.push(totalMinutes);
      }
    }
    
    // Verify monotonic increase (each time >= previous time)
    for (let i = 1; i < times.length; i++) {
      const current = times[i];
      const previous = times[i - 1];
      if (current !== undefined && previous !== undefined) {
        expect(current).toBeGreaterThanOrEqual(previous);
      }
    }
    
    // First offset should be current time (23:30), not floored to 23:00
    expect(isos[0]).toContain('T23:30');
  });
});
