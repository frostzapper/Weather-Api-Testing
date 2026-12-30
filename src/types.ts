/** Open-Meteo current forecast response for the requested variables. */
export interface OpenMeteoCurrent {
  time: string;
  interval: number;
  temperature_2m: number;
  relative_humidity_2m: number;
  is_day: 0 | 1;
  precipitation: number;
  weather_code: number;
  cloud_cover: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
}

export interface OpenMeteoHourly {
  time: string[];
  temperature_2m: number[];
  relative_humidity_2m: number[];
  precipitation: number[];
  weather_code: number[];
  cloud_cover: number[];
  wind_speed_10m: number[];
  wind_direction_10m: number[];
  is_day: number[];
}

export interface OpenMeteoDaily {
  time: string[];
  sunrise: string[];
  sunset: string[];
}

export interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  generationtime_ms: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation: string;
  elevation: number;
  current: OpenMeteoCurrent;
  hourly?: OpenMeteoHourly;
  daily?: OpenMeteoDaily;
}

/** Open-Meteo Geocoding API (/v1/search) result entry. */
export interface OpenMeteoGeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  feature_code?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
  timezone?: string;
  population?: number;
}

export interface OpenMeteoGeocodingResponse {
  results?: OpenMeteoGeocodingResult[];
  generationtime_ms?: number;
}

/** BigDataCloud client-side reverse geocoding response. */
export interface BigDataCloudReverseGeocodeResponse {
  latitude: number;
  longitude: number;
  lookupSource?: string;
  localityLanguageRequested?: string;
  continent?: string;
  continentCode?: string;
  countryName?: string;
  countryCode?: string;
  principalSubdivision?: string;
  principalSubdivisionCode?: string;
  city?: string;
  locality?: string;
  postcode?: string;
}

export type TemperatureUnit = 'C' | 'F';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ResolvedLocation extends Coordinates {
  label: string;
  timezone?: string | undefined;
  source: 'geolocation' | 'search' | 'preview';
}

export interface WeatherSnapshot {
  temperatureC: number;
  humidityPercent: number;
  isDay: boolean;
  precipitationMm: number;
  weatherCode: number;
  cloudCoverPercent: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  timezone: string;
  observedAtIso: string;
}

export interface HourlyForecastEntry {
  /** Local ISO string from Open-Meteo (e.g. "2026-12-29T20:00"). */
  timeIso: string;
  temperatureC: number;
  humidityPercent: number;
  precipitationMm: number;
  weatherCode: number;
  cloudCoverPercent: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  isDay: boolean;
}

export interface DailySunTimes {
  dateIso: string;
  sunriseIso: string;
  sunsetIso: string;
}

export interface ForecastData {
  current: WeatherSnapshot;
  hourly: HourlyForecastEntry[];
  dailySun: DailySunTimes[];
}

export type SkyPeriod = 'day' | 'sunrise' | 'sunset' | 'night';

export interface SkyState {
  period: SkyPeriod;
  /** 0 = full night, 1 = full daylight. Smoothly interpolated through sunrise & sunset. */
  daylight: number;
  /** 0 = no twilight glow, 1 = peak sunrise/sunset horizon glow. */
  twilight: number;
  /** Whether foreground UI ink should be light (true for dark/twilight skies) or dark (true for bright day skies). */
  useLightText: boolean;
}

export type WeatherCategory =
  | 'clear'
  | 'mainly-clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'freezing-drizzle'
  | 'rain'
  | 'freezing-rain'
  | 'rain-showers'
  | 'snow'
  | 'snow-grains'
  | 'snow-showers'
  | 'thunderstorm'
  | 'thunderstorm-hail';

export type WeatherIntensity = 'none' | 'light' | 'moderate' | 'heavy' | 'violent';

export type WeatherIconId =
  | 'sun'
  | 'moon'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'freezing-rain'
  | 'snow'
  | 'thunderstorm'
  | 'hail';

export interface WeatherVisualSpec {
  code: number;
  category: WeatherCategory;
  intensity: WeatherIntensity;
  isDay: boolean;
  label: string;
  icon: WeatherIconId;
  particleDensity: number;
  particleSpeed: number;
  skyDarkness: number;
  clouds: number;
  fogOpacity: number;
  lightning: boolean;
  hail: boolean;
  freezing: boolean;
}

export interface PreviewSettings {
  code: number;
  temperatureC: number;
  isDay: boolean;
  windSpeedKmh: number;
  windDirectionDeg: number;
  hour: number;
}

export type ApiErrorKind = 'offline' | 'timeout' | 'http' | 'network' | 'invalid';

export type GeolocationOutcome =
  | { status: 'granted'; coords: Coordinates }
  | { status: 'denied' }
  | { status: 'unavailable' }
  | { status: 'timeout' }
  | { status: 'error'; message: string };
