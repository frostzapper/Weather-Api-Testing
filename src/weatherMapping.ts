import type { WeatherVisualSpec } from './types';

interface WmoDefinition {
  category: WeatherVisualSpec['category'];
  intensity: WeatherVisualSpec['intensity'];
  label: string;
  dayIcon: WeatherVisualSpec['icon'];
  nightIcon: WeatherVisualSpec['icon'];
  particleDensity: number;
  particleSpeed: number;
  skyDarkness: number;
  clouds: number;
  fogOpacity: number;
  lightning: boolean;
  hail: boolean;
  freezing: boolean;
}

const WMO_DEFINITIONS: Record<number, WmoDefinition> = {
  0: {
    category: 'clear',
    intensity: 'none',
    label: 'Clear sky',
    dayIcon: 'sun',
    nightIcon: 'moon',
    particleDensity: 0.35,
    particleSpeed: 0.35,
    skyDarkness: 0,
    clouds: 0,
    fogOpacity: 0,
    lightning: false,
    hail: false,
    freezing: false,
  },
  1: {
    category: 'mainly-clear',
    intensity: 'light',
    label: 'Mainly clear',
    dayIcon: 'partly-cloudy-day',
    nightIcon: 'partly-cloudy-night',
    particleDensity: 0.25,
    particleSpeed: 0.3,
    skyDarkness: 0.08,
    clouds: 0.28,
    fogOpacity: 0,
    lightning: false,
    hail: false,
    freezing: false,
  },
  2: {
    category: 'partly-cloudy',
    intensity: 'moderate',
    label: 'Partly cloudy',
    dayIcon: 'partly-cloudy-day',
    nightIcon: 'partly-cloudy-night',
    particleDensity: 0.18,
    particleSpeed: 0.28,
    skyDarkness: 0.2,
    clouds: 0.58,
    fogOpacity: 0,
    lightning: false,
    hail: false,
    freezing: false,
  },
  3: {
    category: 'overcast',
    intensity: 'heavy',
    label: 'Overcast',
    dayIcon: 'cloud',
    nightIcon: 'cloud',
    particleDensity: 0,
    particleSpeed: 0.25,
    skyDarkness: 0.38,
    clouds: 1,
    fogOpacity: 0.12,
    lightning: false,
    hail: false,
    freezing: false,
  },
  45: {
    category: 'fog',
    intensity: 'moderate',
    label: 'Fog',
    dayIcon: 'fog',
    nightIcon: 'fog',
    particleDensity: 0.24,
    particleSpeed: 0.22,
    skyDarkness: 0.32,
    clouds: 0.48,
    fogOpacity: 0.72,
    lightning: false,
    hail: false,
    freezing: false,
  },
  48: {
    category: 'fog',
    intensity: 'heavy',
    label: 'Depositing rime fog',
    dayIcon: 'fog',
    nightIcon: 'fog',
    particleDensity: 0.34,
    particleSpeed: 0.25,
    skyDarkness: 0.4,
    clouds: 0.58,
    fogOpacity: 0.88,
    lightning: false,
    hail: false,
    freezing: true,
  },
  51: {
    category: 'drizzle',
    intensity: 'light',
    label: 'Light drizzle',
    dayIcon: 'drizzle',
    nightIcon: 'drizzle',
    particleDensity: 0.34,
    particleSpeed: 0.65,
    skyDarkness: 0.28,
    clouds: 0.6,
    fogOpacity: 0.12,
    lightning: false,
    hail: false,
    freezing: false,
  },
  53: {
    category: 'drizzle',
    intensity: 'moderate',
    label: 'Moderate drizzle',
    dayIcon: 'drizzle',
    nightIcon: 'drizzle',
    particleDensity: 0.54,
    particleSpeed: 0.78,
    skyDarkness: 0.36,
    clouds: 0.74,
    fogOpacity: 0.16,
    lightning: false,
    hail: false,
    freezing: false,
  },
  55: {
    category: 'drizzle',
    intensity: 'heavy',
    label: 'Dense drizzle',
    dayIcon: 'drizzle',
    nightIcon: 'drizzle',
    particleDensity: 0.78,
    particleSpeed: 0.92,
    skyDarkness: 0.46,
    clouds: 0.86,
    fogOpacity: 0.22,
    lightning: false,
    hail: false,
    freezing: false,
  },
  56: {
    category: 'freezing-drizzle',
    intensity: 'light',
    label: 'Light freezing drizzle',
    dayIcon: 'freezing-rain',
    nightIcon: 'freezing-rain',
    particleDensity: 0.4,
    particleSpeed: 0.72,
    skyDarkness: 0.34,
    clouds: 0.7,
    fogOpacity: 0.18,
    lightning: false,
    hail: false,
    freezing: true,
  },
  57: {
    category: 'freezing-drizzle',
    intensity: 'heavy',
    label: 'Dense freezing drizzle',
    dayIcon: 'freezing-rain',
    nightIcon: 'freezing-rain',
    particleDensity: 0.72,
    particleSpeed: 0.95,
    skyDarkness: 0.46,
    clouds: 0.86,
    fogOpacity: 0.26,
    lightning: false,
    hail: false,
    freezing: true,
  },
  61: {
    category: 'rain',
    intensity: 'light',
    label: 'Light rain',
    dayIcon: 'rain',
    nightIcon: 'rain',
    particleDensity: 0.48,
    particleSpeed: 1.0,
    skyDarkness: 0.38,
    clouds: 0.7,
    fogOpacity: 0.08,
    lightning: false,
    hail: false,
    freezing: false,
  },
  63: {
    category: 'rain',
    intensity: 'moderate',
    label: 'Moderate rain',
    dayIcon: 'rain',
    nightIcon: 'rain',
    particleDensity: 0.84,
    particleSpeed: 1.35,
    skyDarkness: 0.54,
    clouds: 0.85,
    fogOpacity: 0.12,
    lightning: false,
    hail: false,
    freezing: false,
  },
  65: {
    category: 'rain',
    intensity: 'heavy',
    label: 'Heavy rain',
    dayIcon: 'rain',
    nightIcon: 'rain',
    particleDensity: 1.24,
    particleSpeed: 1.75,
    skyDarkness: 0.7,
    clouds: 0.96,
    fogOpacity: 0.18,
    lightning: false,
    hail: false,
    freezing: false,
  },
  66: {
    category: 'freezing-rain',
    intensity: 'light',
    label: 'Light freezing rain',
    dayIcon: 'freezing-rain',
    nightIcon: 'freezing-rain',
    particleDensity: 0.56,
    particleSpeed: 1.15,
    skyDarkness: 0.44,
    clouds: 0.78,
    fogOpacity: 0.15,
    lightning: false,
    hail: false,
    freezing: true,
  },
  67: {
    category: 'freezing-rain',
    intensity: 'heavy',
    label: 'Heavy freezing rain',
    dayIcon: 'freezing-rain',
    nightIcon: 'freezing-rain',
    particleDensity: 1.12,
    particleSpeed: 1.6,
    skyDarkness: 0.66,
    clouds: 0.96,
    fogOpacity: 0.22,
    lightning: false,
    hail: false,
    freezing: true,
  },
  71: {
    category: 'snow',
    intensity: 'light',
    label: 'Light snow',
    dayIcon: 'snow',
    nightIcon: 'snow',
    particleDensity: 0.44,
    particleSpeed: 0.55,
    skyDarkness: 0.24,
    clouds: 0.65,
    fogOpacity: 0.1,
    lightning: false,
    hail: false,
    freezing: true,
  },
  73: {
    category: 'snow',
    intensity: 'moderate',
    label: 'Moderate snow',
    dayIcon: 'snow',
    nightIcon: 'snow',
    particleDensity: 0.82,
    particleSpeed: 0.85,
    skyDarkness: 0.36,
    clouds: 0.8,
    fogOpacity: 0.18,
    lightning: false,
    hail: false,
    freezing: true,
  },
  75: {
    category: 'snow',
    intensity: 'heavy',
    label: 'Heavy snow',
    dayIcon: 'snow',
    nightIcon: 'snow',
    particleDensity: 1.28,
    particleSpeed: 1.25,
    skyDarkness: 0.5,
    clouds: 0.95,
    fogOpacity: 0.26,
    lightning: false,
    hail: false,
    freezing: true,
  },
  77: {
    category: 'snow-grains',
    intensity: 'light',
    label: 'Snow grains',
    dayIcon: 'snow',
    nightIcon: 'snow',
    particleDensity: 0.68,
    particleSpeed: 1.05,
    skyDarkness: 0.34,
    clouds: 0.78,
    fogOpacity: 0.16,
    lightning: false,
    hail: false,
    freezing: true,
  },
  80: {
    category: 'rain-showers',
    intensity: 'light',
    label: 'Slight rain showers',
    dayIcon: 'rain',
    nightIcon: 'rain',
    particleDensity: 0.58,
    particleSpeed: 1.15,
    skyDarkness: 0.36,
    clouds: 0.62,
    fogOpacity: 0.06,
    lightning: false,
    hail: false,
    freezing: false,
  },
  81: {
    category: 'rain-showers',
    intensity: 'moderate',
    label: 'Moderate rain showers',
    dayIcon: 'rain',
    nightIcon: 'rain',
    particleDensity: 0.98,
    particleSpeed: 1.55,
    skyDarkness: 0.56,
    clouds: 0.82,
    fogOpacity: 0.12,
    lightning: false,
    hail: false,
    freezing: false,
  },
  82: {
    category: 'rain-showers',
    intensity: 'violent',
    label: 'Violent rain showers',
    dayIcon: 'rain',
    nightIcon: 'rain',
    particleDensity: 1.48,
    particleSpeed: 2.05,
    skyDarkness: 0.78,
    clouds: 1,
    fogOpacity: 0.2,
    lightning: false,
    hail: false,
    freezing: false,
  },
  85: {
    category: 'snow-showers',
    intensity: 'light',
    label: 'Slight snow showers',
    dayIcon: 'snow',
    nightIcon: 'snow',
    particleDensity: 0.62,
    particleSpeed: 0.78,
    skyDarkness: 0.32,
    clouds: 0.68,
    fogOpacity: 0.14,
    lightning: false,
    hail: false,
    freezing: true,
  },
  86: {
    category: 'snow-showers',
    intensity: 'heavy',
    label: 'Heavy snow showers',
    dayIcon: 'snow',
    nightIcon: 'snow',
    particleDensity: 1.35,
    particleSpeed: 1.38,
    skyDarkness: 0.54,
    clouds: 0.92,
    fogOpacity: 0.24,
    lightning: false,
    hail: false,
    freezing: true,
  },
  95: {
    category: 'thunderstorm',
    intensity: 'heavy',
    label: 'Thunderstorm',
    dayIcon: 'thunderstorm',
    nightIcon: 'thunderstorm',
    particleDensity: 1.25,
    particleSpeed: 1.85,
    skyDarkness: 0.86,
    clouds: 1,
    fogOpacity: 0.18,
    lightning: true,
    hail: false,
    freezing: false,
  },
  96: {
    category: 'thunderstorm-hail',
    intensity: 'heavy',
    label: 'Thunderstorm with slight hail',
    dayIcon: 'hail',
    nightIcon: 'hail',
    particleDensity: 1.36,
    particleSpeed: 1.95,
    skyDarkness: 0.92,
    clouds: 1,
    fogOpacity: 0.2,
    lightning: true,
    hail: true,
    freezing: true,
  },
  99: {
    category: 'thunderstorm-hail',
    intensity: 'violent',
    label: 'Thunderstorm with heavy hail',
    dayIcon: 'hail',
    nightIcon: 'hail',
    particleDensity: 1.5,
    particleSpeed: 2.2,
    skyDarkness: 1,
    clouds: 1,
    fogOpacity: 0.24,
    lightning: true,
    hail: true,
    freezing: true,
  },
};

export const SUPPORTED_WEATHER_CODES: readonly number[] = Object.keys(WMO_DEFINITIONS)
  .map((key) => Number.parseInt(key, 10))
  .sort((a, b) => a - b);

export interface WeatherOption {
  code: number;
  label: string;
}

export const WEATHER_OPTIONS: readonly WeatherOption[] = SUPPORTED_WEATHER_CODES.map((code) => ({
  code,
  label: WMO_DEFINITIONS[code]?.label ?? 'Variable conditions',
}));

const UNKNOWN_DEFINITION: WmoDefinition = {
  category: 'partly-cloudy',
  intensity: 'light',
  label: 'Variable conditions',
  dayIcon: 'cloud',
  nightIcon: 'cloud',
  particleDensity: 0,
  particleSpeed: 0.25,
  skyDarkness: 0.2,
  clouds: 0.4,
  fogOpacity: 0,
  lightning: false,
  hail: false,
  freezing: false,
};

export function mapWeatherCode(code: number, isDay: boolean): WeatherVisualSpec {
  const normalizedCode = Number.isFinite(code) ? Math.round(code) : -1;
  const def = WMO_DEFINITIONS[normalizedCode] ?? UNKNOWN_DEFINITION;

  return {
    code: normalizedCode,
    category: def.category,
    intensity: def.intensity,
    isDay,
    label: def.label,
    icon: isDay ? def.dayIcon : def.nightIcon,
    particleDensity: def.particleDensity,
    particleSpeed: def.particleSpeed,
    skyDarkness: def.skyDarkness,
    clouds: def.clouds,
    fogOpacity: def.fogOpacity,
    lightning: def.lightning,
    hail: def.hail,
    freezing: def.freezing,
  };
}

/**
 * Computes a horizontal drift factor (in pixels per frame baseline) from meteorological
 * wind speed (km/h) and direction (degrees the wind is blowing FROM, 0 = North).
 * Wind blowing from the West (270°) pushes precipitation to the East (+x);
 * wind from the East (90°) pushes precipitation to the West (-x).
 */
export function computeWindHorizontalFactor(windSpeedKmh: number, windDirectionDeg: number): number {
  const speed = Math.max(0, Math.min(Number.isFinite(windSpeedKmh) ? windSpeedKmh : 0, 120));
  if (speed === 0) {
    return 0;
  }

  const directionRad = (windDirectionDeg * Math.PI) / 180;
  const horizontalBias = -Math.sin(directionRad);
  const effectiveBias =
    Math.abs(horizontalBias) < 0.15 ? (horizontalBias >= 0 ? 0.15 : -0.15) : horizontalBias;
  const strength = (speed / 40) * 3.8;
  return Number((effectiveBias * strength).toFixed(3));
}

/** Converts Open-Meteo's "blowing FROM" bearing into the bearing the wind blows TOWARD (deg + 180°). */
export function getWindDestinationDegrees(fromDegrees: number): number {
  const normalized = Number.isFinite(fromDegrees) ? fromDegrees : 0;
  return (((normalized + 180) % 360) + 360) % 360;
}

const COMPASS_LABELS = [
  'north',
  'northeast',
  'east',
  'southeast',
  'south',
  'southwest',
  'west',
  'northwest',
] as const;

export function getCompassLabel(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return COMPASS_LABELS[index] ?? 'north';
}

export function isPrecipitationCategory(category: WeatherVisualSpec['category']): boolean {
  return (
    category === 'drizzle' ||
    category === 'freezing-drizzle' ||
    category === 'rain' ||
    category === 'freezing-rain' ||
    category === 'rain-showers' ||
    category === 'snow' ||
    category === 'snow-grains' ||
    category === 'snow-showers' ||
    category === 'thunderstorm' ||
    category === 'thunderstorm-hail'
  );
}
