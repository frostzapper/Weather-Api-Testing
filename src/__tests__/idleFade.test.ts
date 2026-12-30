/**
 * @vitest-environment jsdom
 */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

describe('Idle Fade Behavior', () => {
  let mockPanels: { [key: string]: HTMLElement };
  let mockControls: { [key: string]: HTMLElement };
  let idleFadeTimer: number | null = null;
  const IDLE_FADE_DELAY_MS = 3000;

  beforeEach(() => {
    // Set up DOM
    document.body.innerHTML = '';

    // Create mock panels
    mockPanels = {
      'city-search-panel': document.createElement('div'),
      'time-slider-panel': document.createElement('div'),
      'settings-panel': document.createElement('div'),
    };
    mockPanels['city-search-panel']!.id = 'city-search-panel';
    mockPanels['time-slider-panel']!.id = 'time-slider-panel';
    mockPanels['settings-panel']!.id = 'settings-panel';
    
    // All panels start hidden
    Object.values(mockPanels).forEach(panel => {
      panel.hidden = true;
      document.body.appendChild(panel);
    });

    // Create mock fadeable controls
    mockControls = {
      'location-toggle': document.createElement('button'),
      'time-slider-toggle': document.createElement('button'),
      'settings-toggle': document.createElement('button'),
      'temperature-button': document.createElement('button'),
    };
    Object.entries(mockControls).forEach(([id, control]) => {
      control.id = id;
      document.body.appendChild(control);
    });

    // Mock matchMedia for reduced motion
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(query => ({
        matches: query === '(prefers-reduced-motion: reduce)' ? false : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    if (idleFadeTimer !== null) {
      clearTimeout(idleFadeTimer);
      idleFadeTimer = null;
    }
  });

  // Helper functions matching main.ts logic
  function isPanelOpen(): boolean {
    return Object.values(mockPanels).some(panel => !panel.hidden);
  }

  function hasActiveFocus(): boolean {
    const activeEl = document.activeElement;
    if (!activeEl || activeEl === document.body) return false;
    return Object.values(mockControls).some(
      ctrl => ctrl === activeEl || ctrl.contains(activeEl)
    );
  }

  function startIdleFade(): void {
    if (isPanelOpen() || hasActiveFocus()) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    document.body.classList.add('idle-fade');
  }

  function resetIdleFade(): void {
    document.body.classList.remove('idle-fade');
    if (idleFadeTimer !== null) {
      clearTimeout(idleFadeTimer);
      idleFadeTimer = null;
    }
    if (isPanelOpen() || hasActiveFocus()) return;
    idleFadeTimer = window.setTimeout(startIdleFade, IDLE_FADE_DELAY_MS) as unknown as number;
  }

  it('should apply idle-fade class after 3 seconds of inactivity', () => {
    resetIdleFade();
    
    expect(document.body.classList.contains('idle-fade')).toBe(false);
    
    vi.advanceTimersByTime(2999);
    expect(document.body.classList.contains('idle-fade')).toBe(false);
    
    vi.advanceTimersByTime(1);
    expect(document.body.classList.contains('idle-fade')).toBe(true);
  });

  it('should remove idle-fade class and reset timer on user input', () => {
    resetIdleFade();
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(true);
    
    // Simulate user input
    resetIdleFade();
    expect(document.body.classList.contains('idle-fade')).toBe(false);
    
    // Timer should be reset - should not fade immediately
    vi.advanceTimersByTime(1000);
    expect(document.body.classList.contains('idle-fade')).toBe(false);
    
    // Should fade after another full 3 seconds
    vi.advanceTimersByTime(2000);
    expect(document.body.classList.contains('idle-fade')).toBe(true);
  });

  it('should not apply fade when a panel is open', () => {
    mockPanels['city-search-panel']!.hidden = false;
    resetIdleFade();
    
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(false);
  });

  it('should not apply fade when a fadeable control has focus', () => {
    mockControls['location-toggle']!.focus();
    resetIdleFade();
    
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(false);
  });

  it('should not start timer when panel is open', () => {
    mockPanels['settings-panel']!.hidden = false;
    resetIdleFade();
    
    expect(idleFadeTimer).toBeNull();
  });

  it('should not start timer when control has focus', () => {
    mockControls['temperature-button']!.focus();
    resetIdleFade();
    
    expect(idleFadeTimer).toBeNull();
  });

  it('should handle rapid panel open/close cycles without breaking timer', () => {
    // Start with closed panel
    resetIdleFade();
    
    // Open panel (should clear timer)
    mockPanels['city-search-panel']!.hidden = false;
    resetIdleFade();
    
    // Close panel immediately (should restart timer)
    mockPanels['city-search-panel']!.hidden = true;
    resetIdleFade();
    
    // Verify timer works correctly after rapid changes
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(true);
  });

  it('should not apply fade when reduced motion is preferred', () => {
    // Mock reduced motion preference
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(query => ({
        matches: query === '(prefers-reduced-motion: reduce)' ? true : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    resetIdleFade();
    vi.advanceTimersByTime(3000);
    
    // Should not apply fade class when reduced motion is active
    expect(document.body.classList.contains('idle-fade')).toBe(false);
  });

  it('should handle focus moving between controls', () => {
    mockControls['location-toggle']!.focus();
    resetIdleFade();
    
    // Move focus to another fadeable control
    mockControls['settings-toggle']!.focus();
    resetIdleFade();
    
    // Should still not fade while focus is on a fadeable control
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(false);
    
    // Blur the control
    (document.activeElement as HTMLElement)?.blur();
    resetIdleFade();
    
    // Now it should fade
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(true);
  });

  it('should handle multiple panels opening and closing', () => {
    resetIdleFade();
    
    // Open first panel
    mockPanels['city-search-panel']!.hidden = false;
    resetIdleFade();
    
    // Open second panel while first is still open
    mockPanels['time-slider-panel']!.hidden = false;
    resetIdleFade();
    
    // Close first panel (second still open)
    mockPanels['city-search-panel']!.hidden = true;
    resetIdleFade();
    
    // Should still not fade because one panel is open
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(false);
    
    // Close second panel
    mockPanels['time-slider-panel']!.hidden = true;
    resetIdleFade();
    
    // Now it should fade
    vi.advanceTimersByTime(3000);
    expect(document.body.classList.contains('idle-fade')).toBe(true);
  });

  it('should clear timer when resetIdleFade is called', () => {
    resetIdleFade();
    const firstTimer = idleFadeTimer;
    
    vi.advanceTimersByTime(1000);
    resetIdleFade();
    const secondTimer = idleFadeTimer;
    
    // Timer should be replaced, not reused
    expect(secondTimer).not.toBe(firstTimer);
  });
});
