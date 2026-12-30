import type { CitySearchResultItem } from './location';
import type {
  PreviewSettings,
  ResolvedLocation,
  SkyState,
  TemperatureUnit,
  WeatherIconId,
  WeatherSnapshot,
  WeatherVisualSpec,
} from './types';
import {
  WEATHER_OPTIONS,
  getCompassLabel,
  getWindDestinationDegrees,
} from './weatherMapping';

const UI_ICONS = {
  location:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  'my-location':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  sun:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2 12h2.2M19.8 12H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56"/></svg>',
  settings:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01A1.65 1.65 0 0 0 9 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  wind:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M9.59 4.59A2 2 0 1 1 11 8H2"/><path d="M12.59 19.41A2 2 0 1 0 14 16H2"/><path d="M17.73 7.73A2.5 2.5 0 1 1 19.5 12H2"/></svg>',
  'arrow-up':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M12 19V5"/><path d="m6 11 6-6 6 6"/></svg>',
  droplet:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M12 2.69 6.34 8.35a8 8 0 1 0 11.32 0Z"/></svg>',
  'volume-off':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
  'volume-on':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
} as const;

const WEATHER_ICONS: Record<WeatherIconId, string> = {
  sun: UI_ICONS.sun,
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
  'partly-cloudy-day':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M12 3v1.5M5.6 5.6l1.1 1.1M18.4 5.6l-1.1 1.1M3 12h1.5"/><path d="M10.5 8.5a4 4 0 0 1 6.5 2.5"/><path d="M7.5 19h9a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 7.2 13 3 3 0 0 0 7.5 19Z"/></svg>',
  'partly-cloudy-night':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M16.5 5a4 4 0 0 0 4 4 4 4 0 0 1-4.8 3.2"/><path d="M7.5 19h9a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 7.2 13 3 3 0 0 0 7.5 19Z"/></svg>',
  cloud:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M7 18h10a4 4 0 0 0 .8-7.92A5.5 5.5 0 0 0 7.2 9.4 3.8 3.8 0 0 0 7 18Z"/></svg>',
  fog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M4 11h16M3 15h14M6 19h12"/><path d="M7 11a4 4 0 0 1 7.7-1.4A3.2 3.2 0 0 1 17 11"/></svg>',
  drizzle:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M7 14h10a3.5 3.5 0 0 0 .6-6.95A5 5 0 0 0 7.8 6.4 3.2 3.2 0 0 0 7 14Z"/><path d="M9 17.5v1M13 17.5v1M16.5 17.5v1M11 20.5v1"/></svg>',
  rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M7 13.5h10a3.5 3.5 0 0 0 .6-6.95A5 5 0 0 0 7.8 5.9 3.2 3.2 0 0 0 7 13.5Z"/><path d="m9 16.5-1.2 3.5M13.5 16.5l-1.2 3.5M17.5 16.5l-1.2 3.5"/></svg>',
  'freezing-rain':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M7 13h10a3.5 3.5 0 0 0 .6-6.95A5 5 0 0 0 7.8 5.4 3.2 3.2 0 0 0 7 13Z"/><path d="m9 16.5-1 3M16.5 16.5l-1 3"/><path d="M12.5 16v4M10.8 18h3.4"/></svg>',
  snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07"/><path d="m10 4 2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2"/></svg>',
  thunderstorm:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M7 13.5h10a3.5 3.5 0 0 0 .6-6.95A5 5 0 0 0 7.8 5.9 3.2 3.2 0 0 0 7 13.5Z"/><path d="m13 13.5-3 5h3.5l-1.5 4"/></svg>',
  hail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full"><path d="M7 13h10a3.5 3.5 0 0 0 .6-6.95A5 5 0 0 0 7.8 5.4 3.2 3.2 0 0 0 7 13Z"/><path d="m12.5 13-2.2 3.6h2.7l-1 2.9"/><circle cx="7.5" cy="18" r="1" fill="currentColor"/><circle cx="16.8" cy="18.2" r="1" fill="currentColor"/></svg>',
};

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element #${id}`);
  }
  return el as T;
}

export function formatTemperature(tempC: number, unit: TemperatureUnit): string {
  if (unit === 'F') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

export interface StatusOptions {
  message: string;
  showRetry?: boolean;
  showSearch?: boolean;
}

export interface AppElements {
  backdropEl: HTMLElement;
  tintEl: HTMLElement;
  canvasEl: HTMLCanvasElement;
}

export interface UiHandlers {
  onToggleUnit: () => void;
  onToggleAnimations: () => void;
  onToggleSound: () => void;
  onSearchSubmit: (query: string) => void;
  onSelectCity: (location: ResolvedLocation) => void;
  onUseMyLocation: () => void;
  onRetry: () => void;
  onForecastOffsetChange: (offsetHours: number) => void;
  onBackToNow: () => void;
  onPreviewChange: (settings: PreviewSettings) => void;
  onBackToLive: () => void;
  onPanelStateChange?: () => void;
}

export class WeatherUI {
  readonly elements: AppElements;
  private readonly handlers: UiHandlers;

  private readonly greetingEl: HTMLElement;
  private readonly tempBtn: HTMLButtonElement;
  private readonly weatherIconEl: HTMLElement;
  private readonly localTimeEl: HTMLElement;
  private readonly readingsEl: HTMLElement;
  private readonly conditionTextEl: HTMLElement;
  private readonly windSpeedEl: HTMLElement;
  private readonly windArrowEl: HTMLElement;
  private readonly humidityEl: HTMLElement;
  private readonly stormSoundBtn: HTMLButtonElement;
  private readonly stormSoundIconEl: HTMLElement;

  private readonly locationControlEl: HTMLElement;
  private readonly locationToggleBtn: HTMLButtonElement;
  private readonly locationLabelEl: HTMLElement;
  private readonly searchPanelEl: HTMLElement;
  private readonly searchFormEl: HTMLFormElement;
  private readonly searchInputEl: HTMLInputElement;
  private readonly searchFeedbackEl: HTMLElement;
  private readonly searchResultsEl: HTMLUListElement;
  private readonly useLocationBtn: HTMLButtonElement;

  private readonly timeSliderControlEl: HTMLElement;
  private readonly timeSliderToggleBtn: HTMLButtonElement;
  private readonly timeSliderPanelEl: HTMLElement;
  private readonly forecastSliderEl: HTMLInputElement;
  private readonly sliderOffsetLabelEl: HTMLElement;
  private readonly sliderTimeReadoutEl: HTMLElement;
  private readonly sliderForecastNoteEl: HTMLElement;
  private readonly sliderBackToNowBtn: HTMLButtonElement;

  private readonly settingsControlEl: HTMLElement;
  private readonly settingsToggleBtn: HTMLButtonElement;
  private readonly settingsPanelEl: HTMLElement;
  private readonly settingsSoundBtn: HTMLButtonElement;
  private readonly settingsBackToLiveBtn: HTMLButtonElement;
  private readonly previewConditionEl: HTMLSelectElement;
  private readonly previewTempEl: HTMLInputElement;
  private readonly previewTempValueEl: HTMLElement;
  private readonly previewHourEl: HTMLInputElement;
  private readonly previewHourValueEl: HTMLElement;
  private readonly previewWindSpeedEl: HTMLInputElement;
  private readonly previewWindSpeedValueEl: HTMLElement;
  private readonly previewWindDirEl: HTMLInputElement;
  private readonly previewWindDirValueEl: HTMLElement;

  private readonly modeBannerEl: HTMLElement;
  private readonly modeLabelEl: HTMLElement;
  private readonly modeResetBtn: HTMLButtonElement;
  private readonly statusPanelEl: HTMLElement;
  private readonly statusMessageEl: HTMLElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly openSearchBtn: HTMLButtonElement;

  private searchResults: CitySearchResultItem[] = [];
  private activeResultIndex = -1;
  private currentModeKind: 'none' | 'forecast' | 'preview' = 'none';
  private previewState: PreviewSettings = {
    code: 65,
    temperatureC: 14,
    isDay: true,
    windSpeedKmh: 18,
    windDirectionDeg: 250,
    hour: 14,
  };
  private currentUnit: TemperatureUnit = 'C';

  constructor(handlers: UiHandlers) {
    this.handlers = handlers;
    this.elements = {
      backdropEl: requireElement<HTMLElement>('weather-backdrop'),
      tintEl: requireElement<HTMLElement>('weather-tint'),
      canvasEl: requireElement<HTMLCanvasElement>('weather-canvas'),
    };

    this.greetingEl = requireElement<HTMLElement>('greeting-text');
    this.tempBtn = requireElement<HTMLButtonElement>('temperature-button');
    this.weatherIconEl = requireElement<HTMLElement>('weather-icon');
    this.localTimeEl = requireElement<HTMLElement>('local-time-text');
    this.readingsEl = requireElement<HTMLElement>('weather-readings');
    this.conditionTextEl = requireElement<HTMLElement>('weather-condition-text');
    this.windSpeedEl = requireElement<HTMLElement>('wind-speed-text');
    this.windArrowEl = requireElement<HTMLElement>('wind-arrow');
    this.humidityEl = requireElement<HTMLElement>('humidity-text');
    this.stormSoundBtn = requireElement<HTMLButtonElement>('storm-sound-btn');
    this.stormSoundIconEl = requireElement<HTMLElement>('storm-sound-icon');

    this.locationControlEl = requireElement<HTMLElement>('location-control');
    this.locationToggleBtn = requireElement<HTMLButtonElement>('location-toggle');
    this.locationLabelEl = requireElement<HTMLElement>('location-label');
    this.searchPanelEl = requireElement<HTMLElement>('city-search-panel');
    this.searchFormEl = requireElement<HTMLFormElement>('city-search-form');
    this.searchInputEl = requireElement<HTMLInputElement>('city-search-input');
    this.searchFeedbackEl = requireElement<HTMLElement>('search-feedback');
    this.searchResultsEl = requireElement<HTMLUListElement>('city-search-results');
    this.useLocationBtn = requireElement<HTMLButtonElement>('use-location-btn');

    this.timeSliderControlEl = requireElement<HTMLElement>('time-slider-control');
    this.timeSliderToggleBtn = requireElement<HTMLButtonElement>('time-slider-toggle');
    this.timeSliderPanelEl = requireElement<HTMLElement>('time-slider-panel');
    this.forecastSliderEl = requireElement<HTMLInputElement>('forecast-slider');
    this.sliderOffsetLabelEl = requireElement<HTMLElement>('slider-offset-label');
    this.sliderTimeReadoutEl = requireElement<HTMLElement>('slider-time-readout');
    this.sliderForecastNoteEl = requireElement<HTMLElement>('slider-forecast-note');
    this.sliderBackToNowBtn = requireElement<HTMLButtonElement>('slider-back-to-now');

    this.settingsControlEl = requireElement<HTMLElement>('settings-control');
    this.settingsToggleBtn = requireElement<HTMLButtonElement>('settings-toggle');
    this.settingsPanelEl = requireElement<HTMLElement>('settings-panel');
    this.settingsSoundBtn = requireElement<HTMLButtonElement>('settings-sound-btn');
    this.settingsBackToLiveBtn = requireElement<HTMLButtonElement>('settings-back-to-live');
    this.previewConditionEl = requireElement<HTMLSelectElement>('preview-condition');
    this.previewTempEl = requireElement<HTMLInputElement>('preview-temp');
    this.previewTempValueEl = requireElement<HTMLElement>('preview-temp-value');
    this.previewHourEl = requireElement<HTMLInputElement>('preview-hour');
    this.previewHourValueEl = requireElement<HTMLElement>('preview-hour-value');
    this.previewWindSpeedEl = requireElement<HTMLInputElement>('preview-wind-speed');
    this.previewWindSpeedValueEl = requireElement<HTMLElement>('preview-wind-speed-value');
    this.previewWindDirEl = requireElement<HTMLInputElement>('preview-wind-dir');
    this.previewWindDirValueEl = requireElement<HTMLElement>('preview-wind-dir-value');

    this.modeBannerEl = requireElement<HTMLElement>('mode-banner');
    this.modeLabelEl = requireElement<HTMLElement>('mode-label');
    this.modeResetBtn = requireElement<HTMLButtonElement>('mode-reset-btn');
    this.statusPanelEl = requireElement<HTMLElement>('status-panel');
    this.statusMessageEl = requireElement<HTMLElement>('status-message');
    this.retryBtn = requireElement<HTMLButtonElement>('retry-btn');
    this.openSearchBtn = requireElement<HTMLButtonElement>('open-search-btn');

    this.mountStaticIcons();
    this.populatePreviewConditions();
    this.syncPreviewControlLabels();
    this.bindEvents(handlers);
  }

  private mountStaticIcons(): void {
    document.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
      const name = el.dataset.icon;
      if (name && name in UI_ICONS) {
        el.innerHTML = UI_ICONS[name as keyof typeof UI_ICONS];
      }
    });
    this.stormSoundIconEl.innerHTML = UI_ICONS['volume-off'];
  }

  private populatePreviewConditions(): void {
    this.previewConditionEl.replaceChildren();
    for (const opt of WEATHER_OPTIONS) {
      const el = document.createElement('option');
      el.value = String(opt.code);
      el.textContent = `${opt.code} — ${opt.label}`;
      this.previewConditionEl.appendChild(el);
    }
    this.previewConditionEl.value = String(this.previewState.code);
  }

  private syncPreviewControlLabels(): void {
    this.previewConditionEl.value = String(this.previewState.code);
    this.previewTempEl.value = String(Math.round(this.previewState.temperatureC));
    this.previewTempValueEl.textContent = formatTemperature(
      this.previewState.temperatureC,
      this.currentUnit,
    );
    this.previewHourEl.value = String(this.previewState.hour);
    const hourStr = String(this.previewState.hour).padStart(2, '0');
    this.previewHourValueEl.textContent = `${hourStr}:00`;
    this.previewWindSpeedEl.value = String(Math.round(this.previewState.windSpeedKmh));
    this.previewWindSpeedValueEl.textContent = `${Math.round(this.previewState.windSpeedKmh)} km/h`;
    this.previewWindDirEl.value = String(Math.round(this.previewState.windDirectionDeg));
    this.previewWindDirValueEl.textContent = `${Math.round(this.previewState.windDirectionDeg)}°`;
  }

  private bindEvents(handlers: UiHandlers): void {
    this.tempBtn.addEventListener('click', () => handlers.onToggleUnit());
    this.settingsSoundBtn.addEventListener('click', () => handlers.onToggleSound());
    this.retryBtn.addEventListener('click', () => handlers.onRetry());
    this.useLocationBtn.addEventListener('click', () => {
      this.closeSearch();
      handlers.onUseMyLocation();
    });

    this.modeResetBtn.addEventListener('click', () => {
      if (this.currentModeKind === 'preview') {
        handlers.onBackToLive();
      } else if (this.currentModeKind === 'forecast') {
        handlers.onBackToNow();
      }
    });

    // Location search popover
    this.locationToggleBtn.addEventListener('click', () => {
      if (this.searchPanelEl.hidden) {
        // First expand the pill, then open search
        this.expandPill();
        this.closeTimeSlider();
        this.closeSettings();
        this.openSearch(true);
      } else {
        // Close search and collapse pill
        this.closeSearch();
        this.collapsePill();
      }
    });
    
    // Keyboard support for the pill itself
    this.locationToggleBtn.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        // Default click handler will fire
      } else if (event.key === 'Escape') {
        if (!this.searchPanelEl.hidden) {
          event.preventDefault();
          this.closeSearch();
          this.collapsePill();
        }
      }
    });
    this.openSearchBtn.addEventListener('click', () => {
      this.expandPill();
      this.closeTimeSlider();
      this.closeSettings();
      this.openSearch(true);
    });
    this.searchFormEl.addEventListener('submit', (event) => {
      event.preventDefault();
      handlers.onSearchSubmit(this.searchInputEl.value);
    });
    this.searchInputEl.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        this.closeSearch();
        this.collapsePill();
        this.locationToggleBtn.focus();
        return;
      }
      if (this.searchResults.length === 0) return;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.activeResultIndex = (this.activeResultIndex + 1) % this.searchResults.length;
        this.syncActiveResult();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.activeResultIndex =
          this.activeResultIndex <= 0 ? this.searchResults.length - 1 : this.activeResultIndex - 1;
        this.syncActiveResult();
      } else if (event.key === 'Enter' && this.activeResultIndex >= 0) {
        const chosen = this.searchResults[this.activeResultIndex];
        if (chosen) {
          event.preventDefault();
          this.closeSearch();
          this.collapsePill();
          handlers.onSelectCity(chosen.location);
        }
      }
    });
    this.searchResultsEl.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-result-index]');
      if (!button) return;
      const idx = Number.parseInt(button.dataset.resultIndex ?? '', 10);
      const chosen = this.searchResults[idx];
      if (!chosen) return;
      this.closeSearch();
      this.collapsePill();
      handlers.onSelectCity(chosen.location);
    });

    // Time slider popover
    this.timeSliderToggleBtn.addEventListener('click', () => {
      if (this.timeSliderToggleBtn.disabled) return;
      if (this.timeSliderPanelEl.hidden) {
        this.closeSearch();
        this.closeSettings();
        this.openTimeSlider();
      } else {
        this.closeTimeSlider();
      }
    });
    this.forecastSliderEl.addEventListener('input', () => {
      const offset = Number.parseFloat(this.forecastSliderEl.value);
      handlers.onForecastOffsetChange(Number.isFinite(offset) ? offset : 0);
    });
    this.sliderBackToNowBtn.addEventListener('click', () => {
      handlers.onBackToNow();
    });

    // Settings popover
    this.settingsToggleBtn.addEventListener('click', () => {
      if (this.settingsPanelEl.hidden) {
        this.closeSearch();
        this.closeTimeSlider();
        this.openSettings();
      } else {
        this.closeSettings();
      }
    });
    this.settingsBackToLiveBtn.addEventListener('click', () => {
      handlers.onBackToLive();
    });

    // Preview controls (immediately activate preview mode when adjusted)
    const emitPreview = (): void => {
      this.syncPreviewControlLabels();
      handlers.onPreviewChange({ ...this.previewState });
    };

    this.previewConditionEl.addEventListener('change', () => {
      const code = Number.parseInt(this.previewConditionEl.value, 10);
      if (Number.isFinite(code)) {
        this.previewState = { ...this.previewState, code };
        emitPreview();
      }
    });
    this.previewTempEl.addEventListener('input', () => {
      const temp = Number.parseFloat(this.previewTempEl.value);
      if (Number.isFinite(temp)) {
        this.previewState = { ...this.previewState, temperatureC: temp };
        emitPreview();
      }
    });
    this.previewHourEl.addEventListener('input', () => {
      const hour = Number.parseInt(this.previewHourEl.value, 10);
      if (Number.isFinite(hour)) {
        // Determine isDay based on hour (sunrise ~6am, sunset ~6pm)
        const isDay = hour >= 6 && hour < 18;
        this.previewState = { ...this.previewState, hour, isDay };
        emitPreview();
      }
    });
    this.previewWindSpeedEl.addEventListener('input', () => {
      const speed = Number.parseFloat(this.previewWindSpeedEl.value);
      if (Number.isFinite(speed)) {
        this.previewState = { ...this.previewState, windSpeedKmh: speed };
        emitPreview();
      }
    });
    this.previewWindDirEl.addEventListener('input', () => {
      const dir = Number.parseFloat(this.previewWindDirEl.value);
      if (Number.isFinite(dir)) {
        this.previewState = { ...this.previewState, windDirectionDeg: dir };
        emitPreview();
      }
    });

    // Dismiss open popovers on outside click or Escape
    document.addEventListener('click', (event) => {
      const target = event.target as Node;
      if (!this.searchPanelEl.hidden && !this.locationControlEl.contains(target)) {
        this.closeSearch();
        this.collapsePill();
      }
      if (!this.timeSliderPanelEl.hidden && !this.timeSliderControlEl.contains(target)) {
        this.closeTimeSlider();
      }
      if (!this.settingsPanelEl.hidden && !this.settingsControlEl.contains(target)) {
        this.closeSettings();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!this.searchPanelEl.hidden) {
        this.closeSearch();
        this.collapsePill();
        this.locationToggleBtn.focus();
      } else if (!this.timeSliderPanelEl.hidden) {
        this.closeTimeSlider();
        this.timeSliderToggleBtn.focus();
      } else if (!this.settingsPanelEl.hidden) {
        this.closeSettings();
        this.settingsToggleBtn.focus();
      }
    });
  }

  private expandPill(): void {
    this.locationToggleBtn.setAttribute('data-pill-expanded', 'true');
  }

  private collapsePill(): void {
    this.locationToggleBtn.setAttribute('data-pill-expanded', 'false');
  }

  private syncActiveResult(): void {
    const items = this.searchResultsEl.querySelectorAll<HTMLButtonElement>('[role="option"]');
    items.forEach((btn, idx) => {
      const selected = idx === this.activeResultIndex;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.style.backgroundColor = selected ? 'var(--hover-bg)' : '';
    });
  }

  applySkyInk(skyState: SkyState): void {
    const inkMode = skyState.useLightText ? 'light' : 'dark';
    document.documentElement.setAttribute('data-sky-ink', inkMode);
  }

  setLocationLabel(label: string): void {
    this.locationLabelEl.textContent = label;
  }

  updateGreeting(greeting: string): void {
    this.greetingEl.textContent = greeting;
  }

  syncPreferences(unit: TemperatureUnit, _animationsEnabled: boolean, soundEnabled: boolean): void {
    this.currentUnit = unit;

    this.settingsSoundBtn.textContent = soundEnabled ? 'On' : 'Off';
    this.settingsSoundBtn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');

    this.syncPreviewControlLabels();
  }

  syncPreviewState(settings: PreviewSettings): void {
    this.previewState = { ...settings };
    this.syncPreviewControlLabels();
  }

  renderWeather(
    snapshot: WeatherSnapshot,
    spec: WeatherVisualSpec,
    unit: TemperatureUnit,
    clockLabel: string,
  ): void {
    this.currentUnit = unit;

    const formattedTemp = formatTemperature(snapshot.temperatureC, unit);
    this.tempBtn.textContent = formattedTemp;
    this.tempBtn.setAttribute(
      'aria-label',
      `${formattedTemp}. Switch temperature to ${unit === 'C' ? 'Fahrenheit' : 'Celsius'}`,
    );

    this.weatherIconEl.innerHTML = WEATHER_ICONS[spec.icon];
    this.weatherIconEl.setAttribute('aria-label', spec.label);

    this.localTimeEl.textContent = clockLabel;
    this.localTimeEl.setAttribute('aria-label', `Local time ${clockLabel}`);
    this.localTimeEl.hidden = false;

    this.conditionTextEl.textContent = spec.label;

    const windSpeedRounded = Math.round(snapshot.windSpeedKmh);
    const destDeg = getWindDestinationDegrees(snapshot.windDirectionDeg);
    const destCompass = getCompassLabel(destDeg);
    this.windSpeedEl.textContent = `${windSpeedRounded} km/h`;
    this.windArrowEl.style.transform = `rotate(${Math.round(destDeg)}deg)`;
    this.windArrowEl.setAttribute(
      'aria-label',
      windSpeedRounded === 0
        ? 'Calm wind'
        : `Wind blowing toward ${destCompass} (${Math.round(destDeg)} degrees)`,
    );

    this.humidityEl.textContent = `${Math.round(snapshot.humidityPercent)}%`;
    this.readingsEl.hidden = false;

    // Storm sound button is now permanently hidden (sound control moved to Testing panel)
    this.stormSoundBtn.hidden = true;
  }

  clearWeatherReadout(): void {
    this.tempBtn.textContent = '--°';
    this.tempBtn.setAttribute('aria-label', 'Switch temperature unit');
    this.weatherIconEl.innerHTML = '';
    this.weatherIconEl.setAttribute('aria-label', 'No weather loaded');
    this.localTimeEl.hidden = true;
    this.readingsEl.hidden = true;
    this.stormSoundBtn.hidden = true;
  }

  syncTimeSlider(offsetHours: number, clockLabel: string, enabled: boolean, maxHours = 12): void {
    this.timeSliderToggleBtn.disabled = !enabled;
    this.timeSliderToggleBtn.title = enabled
      ? 'Hourly forecast slider'
      : 'Unavailable while preview mode is active';
    if (!enabled) {
      this.closeTimeSlider();
    }

    this.forecastSliderEl.max = String(maxHours);
    this.forecastSliderEl.value = String(offsetHours);
    
    // Format fractional hours: "Now", "+2.7h", or "+2h 42m"
    let offsetLabel: string;
    if (offsetHours === 0) {
      offsetLabel = 'Now';
    } else if (offsetHours === Math.floor(offsetHours)) {
      // Whole hours
      offsetLabel = `+${offsetHours}h`;
    } else {
      // Fractional hours - show as hours and minutes
      const hours = Math.floor(offsetHours);
      const minutes = Math.round((offsetHours - hours) * 60);
      if (minutes === 0) {
        offsetLabel = `+${hours}h`;
      } else {
        offsetLabel = `+${hours}h ${minutes}m`;
      }
    }
    
    this.sliderOffsetLabelEl.textContent = offsetLabel;
    this.sliderTimeReadoutEl.textContent = clockLabel || '--:--';
    
    // Format forecast note
    let forecastNote: string;
    if (offsetHours === 0) {
      forecastNote = 'Showing live weather';
    } else if (offsetHours === Math.floor(offsetHours)) {
      forecastNote = `Forecast · +${offsetHours}h ahead`;
    } else {
      const hours = Math.floor(offsetHours);
      const minutes = Math.round((offsetHours - hours) * 60);
      forecastNote = minutes === 0 
        ? `Forecast · +${hours}h ahead`
        : `Forecast · +${hours}h ${minutes}m ahead`;
    }
    
    this.sliderForecastNoteEl.textContent = forecastNote;
    this.sliderBackToNowBtn.hidden = offsetHours === 0;
  }

  showForecastMode(offsetHours: number, clockLabel: string): void {
    this.currentModeKind = 'forecast';
    
    // Format fractional hours for display
    let offsetLabel: string;
    if (offsetHours === Math.floor(offsetHours)) {
      offsetLabel = `+${offsetHours}h`;
    } else {
      const hours = Math.floor(offsetHours);
      const minutes = Math.round((offsetHours - hours) * 60);
      offsetLabel = minutes === 0 ? `+${hours}h` : `+${hours}h ${minutes}m`;
    }
    
    this.modeLabelEl.textContent = `Forecast · ${offsetLabel} (${clockLabel})`;
    this.modeResetBtn.textContent = 'Back to now';
    this.modeBannerEl.hidden = false;
    this.settingsBackToLiveBtn.hidden = true;
  }

  showPreviewMode(_code: number, _label: string, _isDay: boolean, _hour: number): void {
    this.currentModeKind = 'preview';
    this.modeLabelEl.textContent = `Preview mode`;
    this.modeResetBtn.textContent = 'Back to live';
    this.modeBannerEl.hidden = false;
    this.settingsBackToLiveBtn.hidden = false;
  }

  hideModeBanner(): void {
    this.currentModeKind = 'none';
    this.modeBannerEl.hidden = true;
    this.settingsBackToLiveBtn.hidden = true;
  }

  showStatus(options: StatusOptions): void {
    this.statusMessageEl.textContent = options.message;
    this.retryBtn.hidden = !options.showRetry;
    this.openSearchBtn.hidden = !options.showSearch;
    this.statusPanelEl.hidden = false;
  }

  hideStatus(): void {
    this.statusPanelEl.hidden = true;
  }

  openSearch(focusInput = false): void {
    this.expandPill();
    this.searchPanelEl.hidden = false;
    this.locationToggleBtn.setAttribute('aria-expanded', 'true');
    if (focusInput) {
      this.searchInputEl.focus();
    }
    this.handlers.onPanelStateChange?.();
  }

  closeSearch(): void {
    this.searchPanelEl.hidden = true;
    this.locationToggleBtn.setAttribute('aria-expanded', 'false');
    this.searchInputEl.setAttribute('aria-expanded', 'false');
    this.handlers.onPanelStateChange?.();
  }

  openTimeSlider(): void {
    this.timeSliderPanelEl.hidden = false;
    this.timeSliderToggleBtn.setAttribute('aria-expanded', 'true');
    this.forecastSliderEl.focus();
    this.handlers.onPanelStateChange?.();
  }

  closeTimeSlider(): void {
    this.timeSliderPanelEl.hidden = true;
    this.timeSliderToggleBtn.setAttribute('aria-expanded', 'false');
    this.handlers.onPanelStateChange?.();
  }

  openSettings(): void {
    this.settingsPanelEl.hidden = false;
    this.settingsToggleBtn.setAttribute('aria-expanded', 'true');
    this.handlers.onPanelStateChange?.();
  }

  closeSettings(): void {
    this.settingsPanelEl.hidden = true;
    this.settingsToggleBtn.setAttribute('aria-expanded', 'false');
    this.handlers.onPanelStateChange?.();
  }

  setSearchFeedback(text: string): void {
    this.searchFeedbackEl.textContent = text;
  }

  renderSearchResults(results: CitySearchResultItem[]): void {
    this.searchResults = results;
    this.activeResultIndex = -1;
    this.searchResultsEl.replaceChildren();

    if (results.length === 0) {
      this.searchResultsEl.hidden = true;
      this.searchInputEl.setAttribute('aria-expanded', 'false');
      return;
    }

    results.forEach((item, index) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'option';
      btn.dataset.resultIndex = String(index);
      btn.setAttribute('aria-selected', 'false');
      btn.className =
        'ambient-btn w-full text-left px-gutter-sm py-gutter-xs font-body text-body-md';
      btn.textContent = item.label;
      li.appendChild(btn);
      this.searchResultsEl.appendChild(li);
    });

    this.searchResultsEl.hidden = false;
    this.searchInputEl.setAttribute('aria-expanded', 'true');
  }
}
