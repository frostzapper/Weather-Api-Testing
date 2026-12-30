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
import { getGreetingForHour } from './greeting';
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
    // Ignore storage errors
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
  
  // Determine hour first (defaults to 14 for day)
  const hour = hourParam !== undefined ? Math.max(0, Math.min(23, Math.round(hourParam))) : 14;
  
  // Then determine isDay from hour (unless explicitly overridden by is_day param)
  const isDay =
    isDayParam === '0' || isDayParam === 'false'
      ? false
      : isDayParam === '1' || isDayParam === 'true'
        ? true
        : hour >= 6 && hour < 18;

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
  // Default to ON (unless explicitly set to 'off')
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

  const audio = new WeatherAudioEngine();

  // Idle fade logic
  const IDLE_FADE_DELAY_MS = 3000;
  let idleFadeTimer: number | null = null;
  
  // Cache fadeable control references to avoid repeated DOM queries
  const fadeableControlIds = [
    'location-toggle',
    'time-slider-toggle',
    'settings-toggle',
    'temperature-button',
  ];
  let fadeableControls: HTMLElement[] = [];

  function isPanelOpen(): boolean {
    const searchPanel = document.getElementById('city-search-panel');
    const timeSliderPanel = document.getElementById('time-slider-panel');
    const settingsPanel = document.getElementById('settings-panel');
    return (
      !searchPanel?.hidden ||
      !timeSliderPanel?.hidden ||
      !settingsPanel?.hidden
    );
  }

  function hasActiveFocus(): boolean {
    const activeEl = document.activeElement;
    if (!activeEl || activeEl === document.body) return false;
    // Lazy initialize fadeable controls cache
    if (fadeableControls.length === 0) {
      fadeableControls = fadeableControlIds
        .map(id => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null);
    }
    return fadeableControls.some(
      (ctrl) => ctrl === activeEl || ctrl.contains(activeEl),
    );
  }

  function startIdleFade(): void {
    // Don't fade if panel is open or control has focus
    if (isPanelOpen() || hasActiveFocus()) return;
    // Don't fade at all when reduced motion is preferred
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
    // Don't start a new timer if a panel is open or control has focus
    if (isPanelOpen() || hasActiveFocus()) return;
    idleFadeTimer = window.setTimeout(startIdleFade, IDLE_FADE_DELAY_MS);
  }

  // Optimized focus handler - only reset if event involves a fadeable control
  function handleFocusChange(event: FocusEvent): void {
    const target = event.target as Element | null;
    const relatedTarget = event.relatedTarget as Element | null;
    
    // Lazy initialize fadeable controls cache
    if (fadeableControls.length === 0) {
      fadeableControls = fadeableControlIds
        .map(id => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null);
    }
    
    // Only reset if focus is entering or leaving a fadeable control
    const involvesFadeableControl = fadeableControls.some(
      ctrl => 
        (target && (ctrl === target || ctrl.contains(target))) ||
        (relatedTarget && (ctrl === relatedTarget || ctrl.contains(relatedTarget)))
    );
    
    if (involvesFadeableControl) {
      resetIdleFade();
    }
  }

  // Attach passive event listeners for user activity
  document.addEventListener('mousemove', resetIdleFade, { passive: true });
  document.addEventListener('touchstart', resetIdleFade, { passive: true });
  document.addEventListener('keydown', resetIdleFade, { passive: true });

  // Optimized focus handlers
  document.addEventListener('focusin', handleFocusChange);
  document.addEventListener('focusout', handleFocusChange);

  // Start the initial timer
  resetIdleFade();

  // Set up user gesture detection to unlock audio context
  const handleFirstGesture = (): void => {
    audio.notifyUserGesture();
    if (soundEnabled) {
      void audio.setEnabled(true);
      updateAudioForCurrentWeather();
    }
    // Remove listeners after first gesture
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
      if (currentLocation && currentLocation.source !== 'preview') {
        void loadLocationWeather(currentLocation);
      } else {
        void detectBrowserLocation();
      }
    },
    onForecastOffsetChange: (offset) => {
      // Mutual exclusion: time slider cannot run alongside preview mode
      if (previewSettings) return;
      forecastOffsetHours = Math.max(0, Math.min(MAX_FORECAST_OFFSET, offset));
      renderCurrentState();
    },
    onBackToNow: () => {
      forecastOffsetHours = 0;
      renderCurrentState();
    },
    onPreviewChange: (settings) => {
      // Mutual exclusion: activating preview always clears the forecast slider
      forecastOffsetHours = 0;
      previewSettings = { ...settings };
      ui.hideStatus();
      renderCurrentState();
    },
    onBackToLive: () => {
      previewSettings = null;
      forecastOffsetHours = 0;
      // Clean any ?code=... query param so a refresh stays live
      if (window.location.search.includes('code=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      if (liveForecast && currentLocation && currentLocation.source !== 'preview') {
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
      // Thunder plays in all modes when sound is enabled
      if (soundEnabled && animationsEnabled) {
        audio.scheduleThunder(intensity);
      }
    },
  });

  effects.setAnimationsEnabled(animationsEnabled);
  ui.syncPreferences(currentUnit, animationsEnabled, soundEnabled);

  /**
   * Updates audio (rain loops) based on current weather conditions.
   * Maps weather categories to rain intensity levels.
   */
  function updateAudioForCurrentWeather(): void {
    if (!soundEnabled || !audio.hasUserGesture()) {
      return;
    }

    let rainIntensity = 0;
    let weatherCode = 0;

    if (previewSettings) {
      weatherCode = previewSettings.code;
    } else if (liveForecast) {
      const view = selectForecastAtOffsetContinuous(
        liveForecast,
        forecastOffsetHours,
        new Date(),
        window.innerWidth,
        window.innerHeight,
      );
      weatherCode = view.snapshot.weatherCode;
    }

    const spec = mapWeatherCode(weatherCode, true); // isDay doesn't affect category

    // Map weather categories to rain intensity (0 = silent, 1 = light, 2 = moderate, 3 = heavy)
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
    } else if (spec.category === 'rain-showers') {
      if (spec.intensity === 'violent') {
        rainIntensity = 3;
      } else {
        rainIntensity = 2;
      }
    } else if (spec.category === 'thunderstorm' || spec.category === 'thunderstorm-hail') {
      // Thunderstorms always have rain
      if (spec.intensity === 'violent') {
        rainIntensity = 3;
      } else {
        rainIntensity = 2;
      }
    }

    audio.setRainIntensity(rainIntensity);
  }

  function renderPreview(): void {
    const cfg = previewSettings;
    if (!cfg) return;

    if (currentLocation && currentLocation.source !== 'preview') {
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
      precipitationMm: spec.particleDensity > 0.3 && spec.category !== 'fog' ? 4.2 : 0,
      weatherCode: cfg.code,
      cloudCoverPercent: Math.round(spec.clouds * 100),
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
    
    // Update audio for preview weather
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

    if (currentLocation && currentLocation.source !== 'preview') {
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

    // Also pre-seed preview state with live values when not previewing so opening Settings feels natural
    ui.syncPreviewState({
      code: view.snapshot.weatherCode,
      temperatureC: view.snapshot.temperatureC,
      isDay: view.snapshot.isDay,
      windSpeedKmh: view.snapshot.windSpeedKmh,
      windDirectionDeg: view.snapshot.windDirectionDeg,
      hour: view.localHour,
    });

    // Update audio for live/forecast weather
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
      if (!previewSettings && currentLocation && currentLocation.source !== 'preview') {
        void loadLocationWeather(currentLocation, true);
      }
    }, WEATHER_REFRESH_MS);
  }

  async function runCitySearch(rawQuery: string): Promise<void> {
    const query = rawQuery.trim();
    if (query.length < 2) {
      ui.renderSearchResults([]);
      ui.setSearchFeedback('Type at least 2 characters.');
      return;
    }

    searchController?.abort();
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

  async function loadLocationWeather(
    location: ResolvedLocation,
    isBackgroundRefresh = false,
  ): Promise<void> {
    currentLocation = location;
    activeFetchController?.abort();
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
      currentLocation = { ...location, timezone: forecast.current.timezone };
      if (!previewSettings) {
        renderLive();
      }
      scheduleWeatherRefresh();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;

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
    ui.setLocationLabel('Locating…');
    ui.showStatus({ message: 'Requesting your location…' });

    const outcome = await requestBrowserLocation();
    if (outcome.status === 'granted') {
      const coords = outcome.coords;
      const provisional: ResolvedLocation = {
        ...coords,
        label: 'Your location',
        source: 'geolocation',
      };

      const weatherPromise = loadLocationWeather(provisional);
      const labelPromise = resolveLocationLabel(coords);

      const resolvedLabel = await labelPromise;
      if (
        !previewSettings &&
        currentLocation &&
        currentLocation.source === 'geolocation' &&
        Math.abs(currentLocation.latitude - coords.latitude) < 0.001 &&
        Math.abs(currentLocation.longitude - coords.longitude) < 0.001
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

  // Pause audio when tab is hidden, resume when visible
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
    if (!previewSettings && currentLocation && currentLocation.source !== 'preview') {
      void loadLocationWeather(currentLocation);
    }
  });

  // Update greeting and clock every minute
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
