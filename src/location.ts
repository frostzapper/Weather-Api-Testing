import { reverseGeocode, searchCities, type FetchOptions } from './api';
import type {
  BigDataCloudReverseGeocodeResponse,
  Coordinates,
  GeolocationOutcome,
  OpenMeteoGeocodingResult,
  ResolvedLocation,
} from './types';

const GEOLOCATION_TIMEOUT_MS = 10_000;

export function requestBrowserLocation(): Promise<GeolocationOutcome> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      resolve({ status: 'unavailable' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          status: 'granted',
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          resolve({ status: 'denied' });
        } else if (error.code === error.TIMEOUT) {
          resolve({ status: 'timeout' });
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          resolve({ status: 'unavailable' });
        } else {
          resolve({
            status: 'error',
            message: error.message || 'Unable to determine your location.',
          });
        }
      },
      {
        enableHighAccuracy: false,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: 10 * 60 * 1000,
      },
    );
  });
}

export function formatReverseGeocodeLabel(data: BigDataCloudReverseGeocodeResponse): string {
  const place = data.city?.trim() || data.locality?.trim() || data.principalSubdivision?.trim();
  const country = data.countryCode?.trim() || data.countryName?.trim();

  if (place && country) {
    return `${place}, ${country}`;
  }
  return place || country || 'Your location';
}

export function formatCityResultLabel(result: OpenMeteoGeocodingResult): string {
  const parts = [result.name.trim()];
  if (result.admin1 && result.admin1.trim() !== result.name.trim()) {
    parts.push(result.admin1.trim());
  }
  if (result.country_code?.trim()) {
    parts.push(result.country_code.trim());
  } else if (result.country?.trim()) {
    parts.push(result.country.trim());
  }
  return parts.join(', ');
}

export async function resolveLocationLabel(
  coords: Coordinates,
  options: FetchOptions = {},
): Promise<string> {
  try {
    const data = await reverseGeocode(coords, { ...options, timeoutMs: 6_000 });
    return formatReverseGeocodeLabel(data);
  } catch {
    // Gracefully fall back if reverse geocoding is slow or fails; weather still works
    return `${coords.latitude.toFixed(2)}°, ${coords.longitude.toFixed(2)}°`;
  }
}

export interface CitySearchResultItem {
  label: string;
  location: ResolvedLocation;
}

export async function findCities(
  query: string,
  options: FetchOptions = {},
): Promise<CitySearchResultItem[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const response = await searchCities(trimmed, options);
  const results = response.results ?? [];

  return results.map((entry) => ({
    label: formatCityResultLabel(entry),
    location: {
      latitude: entry.latitude,
      longitude: entry.longitude,
      label: entry.country_code ? `${entry.name}, ${entry.country_code}` : entry.name,
      timezone: entry.timezone,
      source: 'search',
    },
  }));
}
