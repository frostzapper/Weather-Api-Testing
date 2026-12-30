import type {
  ApiErrorKind,
  BigDataCloudReverseGeocodeResponse,
  Coordinates,
  DailySunTimes,
  ForecastData,
  HourlyForecastEntry,
  OpenMeteoForecastResponse,
  OpenMeteoGeocodingResponse,
  WeatherSnapshot,
} from './types';

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE_GEOCODE_ENDPOINT = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const CURRENT_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'is_day',
  'precipitation',
  'weather_code',
  'cloud_cover',
  'wind_speed_10m',
  'wind_direction_10m',
].join(',');

const HOURLY_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'precipitation',
  'weather_code',
  'cloud_cover',
  'wind_speed_10m',
  'wind_direction_10m',
  'is_day',
].join(',');

const DAILY_FIELDS = ['sunrise', 'sunset'].join(',');

const DEFAULT_TIMEOUT_MS = 10_000;
const SLOW_NOTICE_MS = 3_500;

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number | undefined;

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

export interface FetchOptions {
  signal?: AbortSignal | undefined;
  onSlow?: (() => void) | undefined;
  timeoutMs?: number | undefined;
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function fetchJson<T>(url: string, options: FetchOptions = {}): Promise<T> {
  if (isOffline()) {
    throw new ApiError('offline', 'You appear to be offline. Check your connection and try again.');
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timedOut = false;

  const externalAbort = (): void => {
    controller.abort();
  };

  if (options.signal) {
    if (options.signal.aborted) {
      throw new DOMException('Request aborted', 'AbortError');
    }
    options.signal.addEventListener('abort', externalAbort, { once: true });
  }

  const slowTimer = options.onSlow
    ? window.setTimeout(() => {
        options.onSlow?.();
      }, SLOW_NOTICE_MS)
    : undefined;

  const timeoutTimer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      throw new ApiError(
        'http',
        `The weather service returned an error (HTTP ${response.status}).`,
        response.status,
      );
    }

    const data: unknown = await response.json();
    if (typeof data !== 'object' || data === null) {
      throw new ApiError('invalid', 'Received an unexpected response from the server.');
    }

    return data as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    if (timedOut) {
      throw new ApiError(
        'timeout',
        'The request took too long to respond. Please try again.',
      );
    }

    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }

    if (isOffline()) {
      throw new ApiError('offline', 'You appear to be offline. Check your connection and try again.');
    }

    throw new ApiError(
      'network',
      'Could not reach the weather service. Please check your connection and retry.',
    );
  } finally {
    window.clearTimeout(timeoutTimer);
    if (slowTimer !== undefined) {
      window.clearTimeout(slowTimer);
    }
    options.signal?.removeEventListener('abort', externalAbort);
  }
}

export function buildForecastUrl(coords: Coordinates): string {
  const params = new URLSearchParams({
    latitude: coords.latitude.toFixed(4),
    longitude: coords.longitude.toFixed(4),
    timezone: 'auto',
    forecast_days: '2',
    current: CURRENT_FIELDS,
    hourly: HOURLY_FIELDS,
    daily: DAILY_FIELDS,
  });
  return `${FORECAST_ENDPOINT}?${params.toString()}`;
}

export function buildGeocodingUrl(query: string, count = 5): string {
  const params = new URLSearchParams({
    name: query.trim(),
    count: String(count),
    language: 'en',
    format: 'json',
  });
  return `${GEOCODING_ENDPOINT}?${params.toString()}`;
}

export function buildReverseGeocodeUrl(coords: Coordinates): string {
  const params = new URLSearchParams({
    latitude: coords.latitude.toFixed(4),
    longitude: coords.longitude.toFixed(4),
    localityLanguage: 'en',
  });
  return `${REVERSE_GEOCODE_ENDPOINT}?${params.toString()}`;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseHourlyEntries(data: OpenMeteoForecastResponse): HourlyForecastEntry[] {
  const hourly = data.hourly;
  if (!hourly || !Array.isArray(hourly.time)) return [];

  const entries: HourlyForecastEntry[] = [];
  for (let i = 0; i < hourly.time.length; i++) {
    const timeIso = hourly.time[i];
    const temp = hourly.temperature_2m[i];
    const code = hourly.weather_code[i];
    if (typeof timeIso !== 'string' || !isFiniteNumber(temp) || !isFiniteNumber(code)) {
      continue;
    }

    const humidity = hourly.relative_humidity_2m[i];
    const precipitation = hourly.precipitation[i];
    const cloudCover = hourly.cloud_cover[i];
    const windSpeed = hourly.wind_speed_10m[i];
    const windDir = hourly.wind_direction_10m[i];
    const isDay = hourly.is_day[i];

    entries.push({
      timeIso,
      temperatureC: temp,
      humidityPercent: isFiniteNumber(humidity) ? humidity : 0,
      precipitationMm: isFiniteNumber(precipitation) ? precipitation : 0,
      weatherCode: Math.round(code),
      cloudCoverPercent: isFiniteNumber(cloudCover) ? cloudCover : 0,
      windSpeedKmh: isFiniteNumber(windSpeed) ? windSpeed : 0,
      windDirectionDeg: isFiniteNumber(windDir) ? windDir : 0,
      isDay: isDay === 1,
    });
  }

  return entries;
}

function parseDailySunTimes(data: OpenMeteoForecastResponse): DailySunTimes[] {
  const daily = data.daily;
  if (!daily || !Array.isArray(daily.time)) return [];

  const result: DailySunTimes[] = [];
  for (let i = 0; i < daily.time.length; i++) {
    const dateIso = daily.time[i];
    const sunriseIso = daily.sunrise[i];
    const sunsetIso = daily.sunset[i];
    if (
      typeof dateIso === 'string' &&
      typeof sunriseIso === 'string' &&
      typeof sunsetIso === 'string'
    ) {
      result.push({ dateIso, sunriseIso, sunsetIso });
    }
  }
  return result;
}

export async function fetchForecastData(
  coords: Coordinates,
  options: FetchOptions = {},
): Promise<ForecastData> {
  const data = await fetchJson<OpenMeteoForecastResponse>(buildForecastUrl(coords), options);
  const current = data.current;

  if (
    !current ||
    !isFiniteNumber(current.temperature_2m) ||
    !isFiniteNumber(current.weather_code)
  ) {
    throw new ApiError('invalid', 'Weather data was incomplete. Please try again.');
  }

  const snapshot: WeatherSnapshot = {
    temperatureC: current.temperature_2m,
    humidityPercent: isFiniteNumber(current.relative_humidity_2m)
      ? current.relative_humidity_2m
      : 0,
    isDay: current.is_day === 1,
    precipitationMm: isFiniteNumber(current.precipitation) ? current.precipitation : 0,
    weatherCode: Math.round(current.weather_code),
    cloudCoverPercent: isFiniteNumber(current.cloud_cover) ? current.cloud_cover : 0,
    windSpeedKmh: isFiniteNumber(current.wind_speed_10m) ? current.wind_speed_10m : 0,
    windDirectionDeg: isFiniteNumber(current.wind_direction_10m) ? current.wind_direction_10m : 0,
    timezone: typeof data.timezone === 'string' && data.timezone.length > 0 ? data.timezone : 'UTC',
    observedAtIso: typeof current.time === 'string' ? current.time : new Date().toISOString(),
  };

  return {
    current: snapshot,
    hourly: parseHourlyEntries(data),
    dailySun: parseDailySunTimes(data),
  };
}

export async function searchCities(
  query: string,
  options: FetchOptions = {},
): Promise<OpenMeteoGeocodingResponse> {
  return fetchJson<OpenMeteoGeocodingResponse>(buildGeocodingUrl(query), options);
}

export async function reverseGeocode(
  coords: Coordinates,
  options: FetchOptions = {},
): Promise<BigDataCloudReverseGeocodeResponse> {
  return fetchJson<BigDataCloudReverseGeocodeResponse>(buildReverseGeocodeUrl(coords), options);
}
