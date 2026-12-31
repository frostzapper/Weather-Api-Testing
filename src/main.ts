import './style.css';
import { ApiError, fetchForecastData } from './api';
import { WeatherAudioEngine } from './audio';
import { WeatherEffectsEngine } from './effects';
import {
  MAX_FORECAST_OFFSET,
  computeSkyState,
  formatLocalIsoClock,
  getLocalIsoForTimezone,
  selectForecastAtOffsetContinuous,
  selectHourlyWindow,
} from './forecast';
import { getGreetingForHour, isDaytimeHour } from './greeting';
import {
  findCities,
  requestBrowserLocation,
  resolveLocationLabel,
} from './location';
import type {
  ForecastData,
  PreviewSettings,
  ResolvedLocation,
  TemperatureUnit,
  WeatherSnapshot,
} from './types';
import { WeatherUI } from './ui';
import { mapWeatherCode } from './weatherMapping';

const WEATHER_REFRESH_MS = 15 * 60 * 1000;
const GREETING_REFRESH_MS = 60 * 1000;
const UNIT_STORAGE_KEY = 'atmosphere-temp-unit';
const ANIM_STORAGE_KEY = 'atmosphere-animations';
const SOUND_STORAGE_KEY = 'atmosphere-sound-enabled';

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Preferences still work for this session if storage is blocked.
  }
}

function parseFiniteParam(params: URLSearchParams, key: string): number | undefined {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

function parseUrlPreview(): PreviewSettings | null {
  const params = new URLSearchParams(window.location.search);
  const code = parseFiniteParam(params, 'code');
  if (code === undefined) return null;

  const roundedCode = Math.round(code);
  const hourParam = parseFiniteParam(params, 'hour');
  const isDayParam = params.get('is_day');
  
  const hour = hourParam !== undefined ? Math.max(0, Math.min(23, Math.round(hourParam))) : 14;
  
  // An explicit is_day overrides the preview hour.
  const isDay =
    isDayParam === '0' || isDayParam === 'false'
      ? false
      : isDayParam === '1' || isDayParam === 'true'
        ? true
        : isDaytimeHour(hour);

  const isCold =
    roundedCode === 48 ||
    roundedCode === 56 ||
    roundedCode === 57 ||
    roundedCode === 66 ||
    roundedCode === 67 ||
    roundedCode === 71 ||
    roundedCode === 73 ||
    roundedCode === 75 ||
    roundedCode === 77 ||
    roundedCode === 85 ||
    roundedCode === 86;

  return {
    code: roundedCode,
    temperatureC: parseFiniteParam(params, 'temp') ?? (isCold ? -1 : roundedCode === 0 ? 21 : 14),
    isDay,
    windSpeedKmh: parseFiniteParam(params, 'wind') ?? (roundedCode >= 80 ? 32 : 14),
    windDirectionDeg: parseFiniteParam(params, 'wind_dir') ?? 250,
    hour,
  };
}

function initialUnit(): TemperatureUnit {
  const saved = readStorage(UNIT_STORAGE_KEY);
  return saved === 'F' ? 'F' : 'C';
}

function initialAnimationsEnabled(): boolean {
  const saved = readStorage(ANIM_STORAGE_KEY);
  if (saved === 'on') return true;
  if (saved === 'off') return false;
  if (typeof window.matchMedia === 'function') {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return true;
}

function initialSoundEnabled(): boolean {
  const saved = readStorage(SOUND_STORAGE_KEY);
  if (saved === 'off') return false;
  return true;
}

function bootstrap(): void {
  let currentUnit: TemperatureUnit = initialUnit();
  let animationsEnabled = initialAnimationsEnabled();
  let soundEnabled = initialSoundEnabled();

  let currentLocation: ResolvedLocation | null = null;
  let liveForecast: ForecastData | null = null;
  let forecastOffsetHours = 0;
  let previewSettings: PreviewSettings | null = parseUrlPreview();

  let activeFetchController: AbortController | null = null;
  let searchController: AbortController | null = null;
  let weatherRefreshTimer: number | null = null;

  let locationRequest = 0;
  let currentSpec = mapWeatherCode(0, true);
  const audio = new WeatherAudioEngine();

  // Idle fade
  const IDLE_FADE_DELAY_MS = 3000;
  let idleFadeTimer: number | null = null;
  
  const fadeableControls = Array.from(document.querySelectorAll<HTMLElement>(
    '#location-toggle, #time-slider-toggle, #settings-toggle, #temperature-button',
  ));
  const panels = Array.from(document.querySelectorAll<HTMLElement>(
    '#city-search-panel, #time-slider-panel, #settings-panel',
  ));

  function isPanelOpen(): boolean {
    return panels.some(panel => !panel.hidden);
  }

  function isFadeable(target: EventTarget | null): boolean {
    return target instanceof Node && fadeableControls.some(control => control.contains(target));
  }

  function startIdleFade(): void {
    if (isPanelOpen() || isFadeable(document.activeElement)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    document.body.classList.add('idle-fade');
  }

  function resetIdleFade(): void {
    document.body.classList.remove('idle-fade');
    if (idleFadeTimer !== null) {
      window.clearTimeout(idleFadeTimer);
      idleFadeTimer = null;
    }
    if (isPanelOpen() || isFadeable(document.activeElement)) return;
    idleFadeTimer = window.setTimeout(startIdleFade, IDLE_FADE_DELAY_MS);
  }

  // Moving focus between unrelated elements shouldn't restart the timer.
  function handleFocusChange(event: FocusEvent): void {
    if (isFadeable(event.target) || isFadeable(event.relatedTarget)) {
      resetIdleFade();
    }
  }

  document.addEventListener('mousemove', resetIdleFade, { passive: true });
  document.addEventListener('touchstart', resetIdleFade, { passive: true });
  document.addEventListener('keydown', resetIdleFade, { passive: true });

  document.addEventListener('focusin', handleFocusChange);
  document.addEventListener('focusout', handleFocusChange);

  resetIdleFade();

  // Browsers may block audio until the first user interaction.
  const handleFirstGesture = (): void => {
    audio.notifyUserGesture();
    if (soundEnabled) {
      void audio.setEnabled(true);
      updateAudioForCurrentWeather();
    }
    document.removeEventListener('click', handleFirstGesture);
    document.removeEventListener('touchstart', handleFirstGesture);
    document.removeEventListener('keydown', handleFirstGesture);
  };
  
  document.addEventListener('click', handleFirstGesture);
  document.addEventListener('touchstart', handleFirstGesture);
  document.addEventListener('keydown', handleFirstGesture);

  const ui = new WeatherUI({
    onToggleUnit: () => {
      currentUnit = currentUnit === 'C' ? 'F' : 'C';
      writeStorage(UNIT_STORAGE_KEY, currentUnit);
      ui.syncPreferences(currentUnit, animationsEnabled, soundEnabled);
      renderCurrentState();
    },
    onToggleAnimations: () => {
      animationsEnabled = !animationsEnabled;
      writeStorage(ANIM_STORAGE_KEY, animationsEnabled ? 'on' : 'off');
      effects.setAnimationsEnabled(animationsEnabled);
      ui.syncPreferences(currentUnit, animationsEnabled, soundEnabled);
    },
    onToggleSound: () => {
      void (async () => {
        const next = !soundEnabled;
        const active = await audio.setEnabled(next);
        soundEnabled = active;
        writeStorage(SOUND_STORAGE_KEY, soundEnabled ? 'on' : 'off');
        ui.syncPreferences(currentUnit, animationsEnabled, soundEnabled);
        
        if (soundEnabled) {
          updateAudioForCurrentWeather();
        } else {
          audio.stopAllAudio();
        }
      })();
    },
    onSearchSubmit: (query) => {
      void runCitySearch(query);
    },
    onSelectCity: (location) => {
      locationRequest++;
      clearLocationWeather();
      previewSettings = null;
      forecastOffsetHours = 0;
      void loadLocationWeather(location);
    },
    onUseMyLocation: () => {
      previewSettings = null;
      forecastOffsetHours = 0;
      void detectBrowserLocation();
    },
    onRetry: () => {
      if (currentLocation) {
        void loadLocationWeather(currentLocation);
      } else {
        void detectBrowserLocation();
      }
    },
    onForecastOffsetChange: (offset) => {
      // The slider needs live forecast data.
      if (previewSettings) return;
      forecastOffsetHours = Math.max(0, Math.min(MAX_FORECAST_OFFSET, offset));
      renderCurrentState();
    },
    onBackToNow: () => {
      forecastOffsetHours = 0;
      renderCurrentState();
    },
    onPreviewChange: (settings) => {
      forecastOffsetHours = 0;
      previewSettings = { ...settings };
      ui.hideStatus();
      renderCurrentState();
    },
    onBackToLive: () => {
      previewSettings = null;
      forecastOffsetHours = 0;
      // Refreshing the page should stay in live mode.
      if (window.location.search.includes('code=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      if (liveForecast && currentLocation) {
        ui.setLocationLabel(currentLocation.label);
        renderCurrentState();
      } else {
        void detectBrowserLocation();
      }
    },
    onPanelStateChange: () => {
      resetIdleFade();
    },
  });

  const effects = new WeatherEffectsEngine({
    ...ui.elements,
    onLightningFlash: (intensity) => {
      if (soundEnabled && animationsEnabled) {
        audio.scheduleThunder(intensity);
      }
    },
  });

  effects.setAnimationsEnabled(animationsEnabled);
  ui.syncPreferences(currentUnit, animationsEnabled, soundEnabled);

  function updateAudioForCurrentWeather(): void {
    if (!soundEnabled || !audio.hasUserGesture()) {
      return;
    }

    let rainIntensity = 0;
    const spec = currentSpec;

    // Rain levels run from 0 (silent) to 3 (heavy).
    if (spec.category === 'drizzle' || spec.category === 'freezing-drizzle') {
      rainIntensity = 1; // Light rain sound for drizzle
    } else if (spec.category === 'rain' || spec.category === 'freezing-rain') {
      if (spec.intensity === 'light') {
        rainIntensity = 1;
      } else if (spec.intensity === 'moderate') {
        rainIntensity = 2;
      } else {
        rainIntensity = 3;
      }
    } else if (
      spec.category === 'rain-showers' ||
      spec.category === 'thunderstorm' ||
      spec.category === 'thunderstorm-hail'
    ) {
      rainIntensity = spec.intensity === 'violent' ? 3 : 2;
    }

    audio.setRainIntensity(rainIntensity);
  }

  function renderPreview(): void {
    const cfg = previewSettings;
    if (!cfg) return;

    if (currentLocation) {
      ui.setLocationLabel(currentLocation.label);
    }

    const spec = mapWeatherCode(cfg.code, cfg.isDay);
    const localIso = getLocalIsoForTimezone(new Date());
    const hourStr = String(cfg.hour).padStart(2, '0');
    const clockLabel = `${hourStr}:00`;

    const snapshot: WeatherSnapshot = {
      temperatureC: cfg.temperatureC,
      humidityPercent: spec.category === 'clear' ? 42 : 76,
      isDay: cfg.isDay,
      weatherCode: cfg.code,
      windSpeedKmh: cfg.windSpeedKmh,
      windDirectionDeg: cfg.windDirectionDeg,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      observedAtIso: localIso,
    };

    const skyState = computeSkyState(localIso, [], cfg.isDay, spec.skyDarkness);

    ui.syncPreviewState(cfg);
    ui.syncTimeSlider(0, clockLabel, false, MAX_FORECAST_OFFSET);
    ui.showPreviewMode(cfg.code, spec.label, cfg.isDay, cfg.hour);
    ui.updateGreeting(getGreetingForHour(cfg.hour));
    ui.applySkyInk(skyState);
    ui.renderWeather(snapshot, spec, currentUnit, clockLabel);

    effects.update(spec, skyState, snapshot.windSpeedKmh, snapshot.windDirectionDeg);
    
    currentSpec = spec;
    updateAudioForCurrentWeather();
  }

  function renderLive(): void {
    if (!liveForecast) return;

    const view = selectForecastAtOffsetContinuous(
      liveForecast,
      forecastOffsetHours,
      new Date(),
      window.innerWidth,
      window.innerHeight,
    );
    const spec = mapWeatherCode(view.snapshot.weatherCode, view.snapshot.isDay);

    const availableWindow = selectHourlyWindow(
      liveForecast.hourly,
      liveForecast.current.observedAtIso || view.localIso,
    );
    const maxOffset = Math.max(0, Math.min(MAX_FORECAST_OFFSET, availableWindow.length - 1));

    if (currentLocation) {
      ui.setLocationLabel(currentLocation.label);
    }

    ui.syncTimeSlider(view.offsetHours, view.clockLabel, maxOffset > 0, maxOffset || MAX_FORECAST_OFFSET);

    if (view.isForecast) {
      ui.showForecastMode(view.offsetHours, view.clockLabel);
    } else {
      ui.hideModeBanner();
    }

    ui.updateGreeting(getGreetingForHour(view.localHour));
    ui.applySkyInk(view.skyState);
    ui.renderWeather(view.snapshot, spec, currentUnit, view.clockLabel);

    effects.update(
      spec,
      view.skyState,
      view.snapshot.windSpeedKmh,
      view.snapshot.windDirectionDeg,
      view.sunPosition,
      view.moonPosition,
    );

    // Start the preview controls at the conditions currently on screen.
    ui.syncPreviewState({
      code: view.snapshot.weatherCode,
      temperatureC: view.snapshot.temperatureC,
      isDay: view.snapshot.isDay,
      windSpeedKmh: view.snapshot.windSpeedKmh,
      windDirectionDeg: view.snapshot.windDirectionDeg,
      hour: view.localHour,
    });

    currentSpec = spec;
    updateAudioForCurrentWeather();
  }

  function renderCurrentState(): void {
    if (previewSettings) {
      renderPreview();
    } else if (liveForecast) {
      renderLive();
    } else {
      const localIso = getLocalIsoForTimezone(new Date());
      const hour = new Date().getHours();
      ui.updateGreeting(getGreetingForHour(hour));
      ui.syncTimeSlider(0, formatLocalIsoClock(localIso), false, MAX_FORECAST_OFFSET);
      ui.hideModeBanner();
    }
  }

  function scheduleWeatherRefresh(): void {
    if (weatherRefreshTimer !== null) {
      window.clearInterval(weatherRefreshTimer);
      weatherRefreshTimer = null;
    }

    weatherRefreshTimer = window.setInterval(() => {
      if (!previewSettings && currentLocation) {
        void loadLocationWeather(currentLocation, true);
      }
    }, WEATHER_REFRESH_MS);
  }

  async function runCitySearch(rawQuery: string): Promise<void> {
    searchController?.abort();
    const query = rawQuery.trim();
    if (query.length < 2) {
      ui.renderSearchResults([]);
      ui.setSearchFeedback('Type at least 2 characters.');
      return;
    }

    searchController = new AbortController();
    ui.setSearchFeedback('Searching…');
    ui.renderSearchResults([]);

    try {
      const results = await findCities(query, {
        signal: searchController.signal,
        onSlow: () => ui.setSearchFeedback('Still searching…'),
      });

      if (results.length === 0) {
        ui.setSearchFeedback(`No city found for “${query}”.`);
        ui.renderSearchResults([]);
        return;
      }

      ui.setSearchFeedback(`${results.length} found`);
      ui.renderSearchResults(results);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      ui.setSearchFeedback(
        err instanceof ApiError ? err.message : 'Search failed. Please try again.',
      );
    }
  }

  function clearLocationWeather(): void {
    activeFetchController?.abort();
    if (weatherRefreshTimer !== null) {
      window.clearInterval(weatherRefreshTimer);
      weatherRefreshTimer = null;
    }
    liveForecast = null;
    currentLocation = null;
    currentSpec = mapWeatherCode(0, true);
    updateAudioForCurrentWeather();
    ui.clearWeatherReadout();
    ui.hideModeBanner();
    ui.syncTimeSlider(0, '', false, MAX_FORECAST_OFFSET);
  }

  async function loadLocationWeather(
    location: ResolvedLocation,
    isBackgroundRefresh = false,
  ): Promise<void> {
    activeFetchController?.abort();
    currentLocation = location;
    const controller = new AbortController();
    activeFetchController = controller;

    ui.setLocationLabel(location.label);

    if (!isBackgroundRefresh) {
      ui.showStatus({ message: 'Loading current weather…' });
    }

    try {
      const forecast = await fetchForecastData(location, {
        signal: controller.signal,
        onSlow: () => {
          if (!isBackgroundRefresh) {
            ui.showStatus({
              message: 'Weather service is taking longer than usual…',
              showRetry: true,
              showSearch: true,
            });
          }
        },
      });

      if (controller.signal.aborted) return;

      ui.hideStatus();
      liveForecast = forecast;
      currentLocation = { ...currentLocation, timezone: forecast.current.timezone };
      if (!previewSettings) {
        renderLive();
      }
      scheduleWeatherRefresh();
    } catch (err) {
      if (controller.signal.aborted) return;

      const message =
        err instanceof ApiError
          ? err.message
          : 'Could not load weather right now. Please try again.';

      ui.showStatus({
        message,
        showRetry: true,
        showSearch: true,
      });

      if (!liveForecast) {
        ui.clearWeatherReadout();
      }
    }
  }

  async function detectBrowserLocation(): Promise<void> {
    const request = ++locationRequest;
    clearLocationWeather();
    ui.setLocationLabel('Locating…');
    ui.showStatus({ message: 'Requesting your location…' });

    const outcome = await requestBrowserLocation();
    if (request !== locationRequest) return;
    if (outcome.status === 'granted') {
      const coords = outcome.coords;
      const provisional: ResolvedLocation = {
        ...coords,
        label: 'Your location',
      };

      const weatherPromise = loadLocationWeather(provisional);
      const resolvedLabel = await resolveLocationLabel(coords);
      if (
        !previewSettings &&
        request === locationRequest &&
        currentLocation
      ) {
        currentLocation = { ...currentLocation, label: resolvedLabel };
        ui.setLocationLabel(resolvedLabel);
      }

      await weatherPromise;
      return;
    }

    ui.setLocationLabel('Choose a city');
    ui.clearWeatherReadout();

    if (outcome.status === 'denied') {
      ui.showStatus({
        message: 'Location access was denied. Search for a city to see live weather.',
        showSearch: true,
        showRetry: false,
      });
    } else if (outcome.status === 'timeout') {
      ui.showStatus({
        message: 'Location request timed out. Retry or search for a city instead.',
        showRetry: true,
        showSearch: true,
      });
    } else if (outcome.status === 'unavailable') {
      ui.showStatus({
        message: 'Location is unavailable in this browser. Search for a city to continue.',
        showSearch: true,
        showRetry: false,
      });
    } else {
      ui.showStatus({
        message: `${outcome.message} Search for a city instead.`,
        showRetry: true,
        showSearch: true,
      });
    }

    ui.openSearch(true);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.pause();
    } else {
      audio.resume();
    }
  });

  window.addEventListener('offline', () => {
    if (!previewSettings) {
      ui.showStatus({
        message: 'You are offline. Showing the last loaded weather until you reconnect.',
        showRetry: true,
        showSearch: true,
      });
    }
  });

  window.addEventListener('online', () => {
    if (!previewSettings && currentLocation) {
      void loadLocationWeather(currentLocation);
    }
  });

  // Keep the clock and greeting current between weather updates.
  renderCurrentState();
  window.setInterval(() => {
    if (!previewSettings) {
      renderCurrentState();
    }
  }, GREETING_REFRESH_MS);

  if (!previewSettings) {
    void detectBrowserLocation();
  }
}

bootstrap();
