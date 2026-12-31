/** @vitest-environment jsdom */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('../effects', () => ({
  WeatherEffectsEngine: class {
    setAnimationsEnabled() {}
    update() {}
  },
}));

const byId = (id: string) => document.getElementById(id)!;
const request = vi.fn<typeof fetch>();
const locate = vi.fn<Geolocation['getCurrentPosition']>();
const motion = { matches: false };

beforeAll(async () => {
  vi.useFakeTimers();
  document.body.innerHTML = new DOMParser().parseFromString(
    readFileSync('index.html', 'utf8'), 'text/html',
  ).body.innerHTML;
  vi.stubGlobal('matchMedia', () => motion);
  vi.stubGlobal('fetch', request);
  Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: locate } });
  await import('../main');
});

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function search(query: string) {
  (byId('city-search-input') as HTMLInputElement).value = query;
  byId('city-search-submit').click();
}

async function selectCity(name: string, latitude: number, forecast: Response) {
  request.mockResolvedValueOnce(Response.json({ results: [{ name, latitude, longitude: 1 }] }));
  search(name);
  await vi.advanceTimersByTimeAsync(0);
  request.mockResolvedValueOnce(forecast);
  document.querySelector<HTMLButtonElement>('#city-search-results button')!.click();
  await vi.advanceTimersByTimeAsync(0);
}

it('cancels pending results even when the next search is too short', () => {
  request.mockImplementationOnce(() => new Promise(() => {}));
  search('Paris');
  const signal = request.mock.lastCall![1]!.signal!;
  search('P');
  expect(signal.aborted).toBe(true);
});

it('keeps a manual selection when a pending location request completes', async () => {
  byId('use-location-btn').click();
  const success = locate.mock.lastCall![0];
  await selectCity('Paris', 49, Response.json({ current: { temperature_2m: 17, weather_code: 0 } }));
  expect(byId('location-label').textContent).toBe('Paris');
  request.mockImplementation(() => new Promise(() => {}));
  success({ coords: { latitude: 1, longitude: 2 } } as GeolocationPosition);
  await vi.advanceTimersByTimeAsync(0);
  expect(byId('location-label').textContent).toBe('Paris');
});

it('clears the previous reading if the new city fails to load', async () => {
  await selectCity('Paris', 49, Response.json({ current: { temperature_2m: 17, weather_code: 0 } }));
  expect(byId('temperature-button').textContent).toContain('17');
  await selectCity('London', 51, new Response(null, { status: 500 }));
  expect(byId('location-label').textContent).toBe('London');
  expect(byId('temperature-button').textContent).toContain('--');
});

it('fades after inactivity and respects focus, open panels and reduced motion', () => {
  const faded = () => document.body.classList.contains('idle-fade');
  const move = () => document.dispatchEvent(new MouseEvent('mousemove'));
  byId('temperature-button').focus();
  vi.advanceTimersByTime(3000);
  expect(faded()).toBe(false);
  byId('temperature-button').blur();
  move();
  vi.advanceTimersByTime(2999);
  expect(faded()).toBe(false);
  vi.advanceTimersByTime(1);
  expect(faded()).toBe(true);
  byId('settings-panel').hidden = false;
  move();
  expect(faded()).toBe(false);
  vi.advanceTimersByTime(3000);
  expect(faded()).toBe(false);
  byId('settings-panel').hidden = true;
  motion.matches = true;
  move();
  vi.advanceTimersByTime(3000);
  expect(faded()).toBe(false);
});
