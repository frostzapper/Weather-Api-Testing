/**
 * Comprehensive Web Audio API engine for weather sounds.
 * Generates ambient rain loops and thunder without external audio files.
 * Waits for user gesture before starting audio context.
 */
export class WeatherAudioEngine {
  private context: AudioContext | null = null;
  private enabled = false;
  private userGestureReceived = false;
  private pendingThunderTimer: number | null = null;
  private activeNodes: Set<AudioNode> = new Set();
  
  // Rain loop state
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private currentRainIntensity = 0;
  private targetRainIntensity = 0;
  private rainFadeInterval: number | null = null;

  isSupported(): boolean {
    return typeof window !== 'undefined' &&
      (typeof window.AudioContext === 'function' ||
        typeof (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext === 'function');
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  hasUserGesture(): boolean {
    return this.userGestureReceived;
  }

  /**
   * Mark that user gesture has been received.
   * This allows audio context to be created and started.
   */
  notifyUserGesture(): void {
    this.userGestureReceived = true;
    if (this.enabled && this.context?.state === 'suspended') {
      void this.context.resume();
    }
  }

  async setEnabled(enabled: boolean): Promise<boolean> {
    this.enabled = enabled;

    if (!enabled) {
      this.stopAllAudio();
      return false;
    }

    if (!this.isSupported()) {
      this.enabled = false;
      return false;
    }

    // Don't try to create or resume context until user gesture
    if (!this.userGestureReceived) {
      return true;
    }

    try {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      return true;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      const AudioCtor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) {
        throw new Error('Web Audio API is unavailable.');
      }
      this.context = new AudioCtor();
    }
    return this.context;
  }

  /**
   * Set rain intensity level (0 = no rain, 1 = light, 2 = moderate, 3 = heavy).
   * Smoothly fades between levels.
   */
  setRainIntensity(level: number): void {
    if (!this.enabled || !this.userGestureReceived || !this.isSupported()) {
      return;
    }

    this.targetRainIntensity = Math.max(0, Math.min(3, level));
    
    // Start fade transition
    if (this.rainFadeInterval !== null) {
      window.clearInterval(this.rainFadeInterval);
    }

    if (this.targetRainIntensity === 0) {
      // Fade out and stop
      this.fadeRainTo(0, 1500);
    } else if (this.currentRainIntensity === 0) {
      // Start from silence
      this.startRainLoop();
      this.fadeRainTo(this.targetRainIntensity, 800);
    } else {
      // Crossfade between intensities
      this.fadeRainTo(this.targetRainIntensity, 1200);
    }
  }

  private startRainLoop(): void {
    if (!this.enabled || !this.userGestureReceived) return;

    // Stop existing rain if any
    this.stopRain();

    let ctx: AudioContext;
    try {
      ctx = this.ensureContext();
    } catch {
      return;
    }

    if (ctx.state === 'suspended') {
      return;
    }

    // Generate rain noise buffer (3 seconds loop)
    const duration = 3;
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(2, frameCount, sampleRate);
    
    // Brown noise with high-pass filtering for rain texture
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let lastOut = 0;
      for (let i = 0; i < frameCount; i++) {
        const white = Math.random() * 2 - 1;
        // Brown noise
        lastOut = (lastOut + 0.02 * white) / 1.02;
        // Add some texture variation
        const texture = Math.sin(i * 0.003 + channel) * 0.15;
        data[i] = lastOut * 2.5 + texture;
      }
    }

    // Create looping source
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    // Filter for rain character
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2200;
    filter.Q.value = 0.8;

    // Gain for volume control
    const gain = ctx.createGain();
    gain.gain.value = 0;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start();

    this.rainSource = source;
    this.rainGain = gain;
    this.rainFilter = filter;
    this.activeNodes.add(source);
  }

  private fadeRainTo(targetLevel: number, durationMs: number): void {
    if (!this.rainGain) return;

    const ctx = this.context;
    if (!ctx) return;

    const startLevel = this.currentRainIntensity;
    const startTime = Date.now();
    
    if (this.rainFadeInterval !== null) {
      window.clearInterval(this.rainFadeInterval);
    }

    this.rainFadeInterval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      
      // Smooth easing
      const eased = progress < 0.5 
        ? 2 * progress * progress 
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      
      const currentLevel = startLevel + (targetLevel - startLevel) * eased;
      this.currentRainIntensity = currentLevel;
      
      // Map intensity to gain (0 = silent, 1 = 0.08, 2 = 0.15, 3 = 0.25)
      const volume = currentLevel === 0 ? 0 : 0.03 + currentLevel * 0.075;
      
      if (this.rainGain) {
        this.rainGain.gain.value = volume;
      }

      // Update filter frequency based on intensity
      if (this.rainFilter && currentLevel > 0) {
        // Heavier rain has lower frequency (more bass)
        const frequency = 2800 - currentLevel * 400;
        this.rainFilter.frequency.value = frequency;
      }
      
      if (progress >= 1) {
        if (this.rainFadeInterval !== null) {
          window.clearInterval(this.rainFadeInterval);
          this.rainFadeInterval = null;
        }
        
        // Stop rain completely if faded to zero
        if (targetLevel === 0) {
          this.stopRain();
        }
      }
    }, 16);
  }

  private stopRain(): void {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
      } catch {
        // Already stopped
      }
      this.rainSource.disconnect();
      this.activeNodes.delete(this.rainSource);
      this.rainSource = null;
    }
    
    if (this.rainFilter) {
      this.rainFilter.disconnect();
      this.rainFilter = null;
    }
    
    if (this.rainGain) {
      this.rainGain.disconnect();
      this.rainGain = null;
    }
    
    if (this.rainFadeInterval !== null) {
      window.clearInterval(this.rainFadeInterval);
      this.rainFadeInterval = null;
    }
    
    this.currentRainIntensity = 0;
  }

  /**
   * Schedules a soft rolling thunderclap shortly after a lightning flash.
   * Delay ranges roughly 0.45–1.9s so it feels natural and distant.
   */
  scheduleThunder(intensity: 'moderate' | 'heavy' = 'heavy'): void {
    if (!this.enabled || !this.userGestureReceived || !this.isSupported()) return;

    this.clearPendingThunderTimer();
    const delayMs = 450 + Math.random() * 1450;
    this.pendingThunderTimer = window.setTimeout(() => {
      this.pendingThunderTimer = null;
      this.playThunder(intensity);
    }, delayMs);
  }

  private playThunder(intensity: 'moderate' | 'heavy' = 'heavy'): void {
    if (!this.enabled || !this.userGestureReceived || !this.isSupported()) return;

    let ctx: AudioContext;
    try {
      ctx = this.ensureContext();
    } catch {
      return;
    }

    if (ctx.state === 'suspended') {
      return;
    }

    // Vary thunder characteristics for variety
    const variation = Math.floor(Math.random() * 3);
    let duration: number;
    let startFreq: number;
    let peak: number;

    if (variation === 0) {
      // Short, sharp crack
      duration = intensity === 'heavy' ? 3.5 : 2.5;
      startFreq = intensity === 'heavy' ? 280 : 220;
      peak = intensity === 'heavy' ? 0.38 : 0.26;
    } else if (variation === 1) {
      // Long, rolling rumble
      duration = intensity === 'heavy' ? 5.5 : 4.0;
      startFreq = intensity === 'heavy' ? 200 : 160;
      peak = intensity === 'heavy' ? 0.30 : 0.20;
    } else {
      // Medium boom
      duration = intensity === 'heavy' ? 4.2 : 3.1;
      startFreq = intensity === 'heavy' ? 240 : 185;
      peak = intensity === 'heavy' ? 0.34 : 0.22;
    }

    const sampleRate = ctx.sampleRate;
    const frameCount = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const channel = buffer.getChannelData(0);

    // Generate soft brown noise for a warm, distant thunder rumble
    let lastOut = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      channel[i] = lastOut * 3.2;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Low-pass filter sweeps down as the distant rumble fades away
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const startTime = ctx.currentTime;
    filter.frequency.setValueAtTime(startFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(52, startTime + duration);
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.14);
    gain.gain.exponentialRampToValueAtTime(peak * 0.45, startTime + 0.9);
    
    // Add variation to the envelope
    if (variation !== 0) {
      // Subtle secondary rolling swell for longer rumbles
      gain.gain.linearRampToValueAtTime(peak * 0.62, startTime + 1.35);
    }
    
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    this.activeNodes.add(source);
    source.addEventListener('ended', () => {
      this.activeNodes.delete(source);
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    });

    source.start(startTime);
    source.stop(startTime + duration + 0.05);
  }

  private clearPendingThunderTimer(): void {
    if (this.pendingThunderTimer !== null) {
      window.clearTimeout(this.pendingThunderTimer);
      this.pendingThunderTimer = null;
    }
  }

  /**
   * Stop all audio (rain and thunder).
   */
  stopAllAudio(): void {
    this.stopRain();
    this.clearPendingThunderTimer();
    
    for (const node of this.activeNodes) {
      if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
        try {
          (node as AudioBufferSourceNode).stop();
        } catch {
          // Node may have already ended
        }
      }
      node.disconnect();
    }
    this.activeNodes.clear();
  }

  /**
   * Pause audio when tab is hidden.
   */
  pause(): void {
    if (this.context && this.context.state === 'running') {
      void this.context.suspend();
    }
  }

  /**
   * Resume audio when tab is visible again.
   */
  resume(): void {
    if (this.enabled && this.userGestureReceived && this.context && this.context.state === 'suspended') {
      void this.context.resume();
    }
  }

  destroy(): void {
    this.enabled = false;
    this.stopAllAudio();
    if (this.context) {
      void this.context.close();
      this.context = null;
    }
  }
}

// Export alias for backward compatibility
export const ThunderAudioEngine = WeatherAudioEngine;
