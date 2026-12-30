import { describe, expect, it } from 'vitest';
import {
  SUPPORTED_WEATHER_CODES,
  computeWindHorizontalFactor,
  getCompassLabel,
  getWindDestinationDegrees,
  isPrecipitationCategory,
  mapWeatherCode,
} from '../weatherMapping';

const REQUIRED_CODES = [
  0, 1, 2, 3,
  45, 48,
  51, 53, 55, 56, 57,
  61, 63, 65, 66, 67,
  71, 73, 75, 77,
  80, 81, 82,
  85, 86,
  95, 96, 99,
];

describe('mapWeatherCode', () => {
  it('supports every required WMO weather code', () => {
    for (const code of REQUIRED_CODES) {
      expect(SUPPORTED_WEATHER_CODES).toContain(code);
      const spec = mapWeatherCode(code, true);
      expect(spec.code).toBe(code);
      expect(spec.label.length).toBeGreaterThan(0);
    }
  });

  it('switches clear, mainly clear, and partly cloudy icons between day and night', () => {
    expect(mapWeatherCode(0, true).icon).toBe('sun');
    expect(mapWeatherCode(0, false).icon).toBe('moon');
    expect(mapWeatherCode(1, true).icon).toBe('partly-cloudy-day');
    expect(mapWeatherCode(1, false).icon).toBe('partly-cloudy-night');
    expect(mapWeatherCode(2, true).icon).toBe('partly-cloudy-day');
    expect(mapWeatherCode(2, false).icon).toBe('partly-cloudy-night');
  });

  it('maps fog and rime fog accurately', () => {
    const fog = mapWeatherCode(45, true);
    const rime = mapWeatherCode(48, true);
    expect(fog.category).toBe('fog');
    expect(rime.category).toBe('fog');
    expect(rime.freezing).toBe(true);
    expect(rime.fogOpacity).toBeGreaterThan(fog.fogOpacity);
  });

  it('scales drizzle, rain, rain showers, and snow with intensity', () => {
    const dLight = mapWeatherCode(51, true);
    const dMod = mapWeatherCode(53, true);
    const dDense = mapWeatherCode(55, true);
    expect(dLight.particleDensity).toBeLessThan(dMod.particleDensity);
    expect(dMod.particleDensity).toBeLessThan(dDense.particleDensity);
    expect(dLight.skyDarkness).toBeLessThan(dDense.skyDarkness);

    const rLight = mapWeatherCode(61, true);
    const rMod = mapWeatherCode(63, true);
    const rHeavy = mapWeatherCode(65, true);
    expect(rLight.particleDensity).toBeLessThan(rMod.particleDensity);
    expect(rMod.particleDensity).toBeLessThan(rHeavy.particleDensity);
    expect(rLight.particleSpeed).toBeLessThan(rMod.particleSpeed);
    expect(rMod.particleSpeed).toBeLessThan(rHeavy.particleSpeed);
    expect(rLight.skyDarkness).toBeLessThan(rHeavy.skyDarkness);

    const shLight = mapWeatherCode(80, true);
    const shMod = mapWeatherCode(81, true);
    const shViolent = mapWeatherCode(82, true);
    expect(shLight.particleDensity).toBeLessThan(shMod.particleDensity);
    expect(shMod.particleDensity).toBeLessThan(shViolent.particleDensity);
    expect(shViolent.intensity).toBe('violent');

    const sLight = mapWeatherCode(71, true);
    const sMod = mapWeatherCode(73, true);
    const sHeavy = mapWeatherCode(75, true);
    expect(sLight.particleDensity).toBeLessThan(sMod.particleDensity);
    expect(sMod.particleDensity).toBeLessThan(sHeavy.particleDensity);
    expect(sLight.particleSpeed).toBeLessThan(sHeavy.particleSpeed);

    const ssLight = mapWeatherCode(85, true);
    const ssHeavy = mapWeatherCode(86, true);
    expect(ssLight.particleDensity).toBeLessThan(ssHeavy.particleDensity);
  });

  it('marks freezing drizzle, freezing rain, and snow grains properly', () => {
    for (const code of [56, 57, 66, 67]) {
      const spec = mapWeatherCode(code, true);
      expect(spec.freezing).toBe(true);
      expect(spec.icon).toBe('freezing-rain');
    }

    const grains = mapWeatherCode(77, true);
    expect(grains.category).toBe('snow-grains');
    expect(grains.freezing).toBe(true);
  });

  it('enables lightning for thunderstorms and hail for codes 96 and 99', () => {
    const t95 = mapWeatherCode(95, false);
    const t96 = mapWeatherCode(96, false);
    const t99 = mapWeatherCode(99, false);

    expect(t95.lightning).toBe(true);
    expect(t95.hail).toBe(false);
    expect(t96.lightning).toBe(true);
    expect(t96.hail).toBe(true);
    expect(t99.lightning).toBe(true);
    expect(t99.hail).toBe(true);
    expect(t99.skyDarkness).toBe(1);
    expect(t99.particleDensity).toBeGreaterThan(t96.particleDensity);
  });

  it('returns a safe fallback for unknown WMO codes', () => {
    const unknown = mapWeatherCode(999, true);
    expect(unknown.label).toBe('Variable conditions');
    expect(unknown.icon).toBe('cloud');
    expect(unknown.particleDensity).toBe(0);
  });
});

describe('computeWindHorizontalFactor', () => {
  it('returns 0 when wind is calm', () => {
    expect(computeWindHorizontalFactor(0, 270)).toBe(0);
  });

  it('slants precipitation East (+x) for wind from the West (270°)', () => {
    expect(computeWindHorizontalFactor(30, 270)).toBeGreaterThan(0);
  });

  it('slants precipitation West (-x) for wind from the East (90°)', () => {
    expect(computeWindHorizontalFactor(30, 90)).toBeLessThan(0);
  });

  it('increases magnitude with stronger wind speed', () => {
    expect(Math.abs(computeWindHorizontalFactor(40, 270))).toBeGreaterThan(
      Math.abs(computeWindHorizontalFactor(10, 270)),
    );
  });
  it('computes wind destination bearing (API direction + 180°)', () => {
    expect(getWindDestinationDegrees(0)).toBe(180);
    expect(getWindDestinationDegrees(90)).toBe(270);
    expect(getWindDestinationDegrees(180)).toBe(0);
    expect(getWindDestinationDegrees(270)).toBe(90);
    expect(getWindDestinationDegrees(350)).toBe(170);
    expect(getCompassLabel(getWindDestinationDegrees(270))).toBe('east');
    expect(getCompassLabel(getWindDestinationDegrees(0))).toBe('south');
  });
});

describe('isPrecipitationCategory', () => {
  it('distinguishes precipitation from clear/cloud/fog states', () => {
    expect(isPrecipitationCategory('clear')).toBe(false);
    expect(isPrecipitationCategory('overcast')).toBe(false);
    expect(isPrecipitationCategory('fog')).toBe(false);
    expect(isPrecipitationCategory('rain')).toBe(true);
    expect(isPrecipitationCategory('snow')).toBe(true);
    expect(isPrecipitationCategory('thunderstorm-hail')).toBe(true);
  });
});
