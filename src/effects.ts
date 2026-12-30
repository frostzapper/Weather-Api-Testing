import type { SkyState, WeatherVisualSpec } from './types';
import { computeWindHorizontalFactor } from './weatherMapping';

interface RainParticle {
  kind: 'rain' | 'drizzle' | 'hail';
  x: number;
  y: number;
  len: number;
  r: number;
  vy: number;
  vxFactor: number;
  alpha: number;
  icy: boolean;
}

interface SnowParticle {
  kind: 'snow';
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  swayAmp: number;
  swaySpeed: number;
  alpha: number;
  grain: boolean;
}

interface MoteParticle {
  kind: 'mote';
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  pulse: number;
  alpha: number;
}

interface StarParticle {
  kind: 'star';
  xRatio: number;
  yRatio: number;
  r: number;
  phase: number;
  speed: number;
  alpha: number;
}

interface CloudInstance {
  /** 0 = back layer (slower, softer), 1 = front layer (faster, more distinct). */
  layer: 0 | 1;
  shapeType: number;
  x: number;
  yRatio: number;
  width: number;
  height: number;
  speedFactor: number;
  alpha: number;
}

interface WindStreak {
  x: number;
  y: number;
  length: number;
  curveAmp: number;
  speed: number;
  alpha: number;
  life: number;
  maxLife: number;
  direction: 1 | -1;
}

interface FogBand {
  xRatio: number;
  yRatio: number;
  wRatio: number;
  hPx: number;
  speed: number;
  alpha: number;
}

interface BurstParticle {
  kind: 'shard' | 'splash';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  decay: number;
}

interface LightningBolt {
  segments: { x1: number; y1: number; x2: number; y2: number }[];
  alpha: number;
  life: number;
  maxLife: number;
}

type ActiveParticle = RainParticle | SnowParticle | MoteParticle;

interface CursorState {
  x: number;
  y: number;
  active: boolean;
  radius: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  c1: readonly [number, number, number],
  c2: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgbString(c: readonly [number, number, number]): string {
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/** Computes horizontal wind unit direction (+1 = blowing East, -1 = blowing West). */
function getWindDirectionX(windDirectionDeg: number): { dirX: number; sign: 1 | -1 } {
  const rad = (windDirectionDeg * Math.PI) / 180;
  // Wind blowing FROM direction moves TO direction + 180° -> x = -sin(rad)
  const raw = -Math.sin(rad);
  const sign: 1 | -1 = raw < 0 ? -1 : 1;
  const dirX = Math.abs(raw) < 0.22 ? sign * 0.22 : raw;
  return { dirX, sign };
}

/** Creates 4 simple SVG cloud shapes as Path2D objects. */
function createCloudPaths(): Path2D[] {
  const paths: Path2D[] = [];

  // Cloud shape 1: Simple rounded cloud with 3 bumps
  const path1 = new Path2D();
  path1.moveTo(20, 50);
  path1.bezierCurveTo(20, 35, 30, 20, 45, 20);
  path1.bezierCurveTo(50, 10, 65, 10, 70, 20);
  path1.bezierCurveTo(85, 20, 95, 35, 95, 50);
  path1.bezierCurveTo(95, 60, 90, 65, 80, 65);
  path1.lineTo(35, 65);
  path1.bezierCurveTo(25, 65, 20, 60, 20, 50);
  path1.closePath();
  paths.push(path1);

  // Cloud shape 2: Flatter, wider cloud with 4 bumps
  const path2 = new Path2D();
  path2.moveTo(15, 55);
  path2.bezierCurveTo(15, 45, 22, 35, 32, 35);
  path2.bezierCurveTo(35, 25, 45, 20, 52, 25);
  path2.bezierCurveTo(58, 20, 68, 20, 72, 28);
  path2.bezierCurveTo(80, 25, 90, 30, 92, 40);
  path2.bezierCurveTo(100, 42, 105, 50, 105, 58);
  path2.bezierCurveTo(105, 65, 100, 70, 92, 70);
  path2.lineTo(28, 70);
  path2.bezierCurveTo(20, 70, 15, 63, 15, 55);
  path2.closePath();
  paths.push(path2);

  // Cloud shape 3: Taller cloud with prominent center bump
  const path3 = new Path2D();
  path3.moveTo(25, 60);
  path3.bezierCurveTo(25, 50, 32, 42, 42, 42);
  path3.bezierCurveTo(42, 28, 52, 15, 65, 15);
  path3.bezierCurveTo(78, 15, 88, 28, 88, 42);
  path3.bezierCurveTo(98, 42, 105, 50, 105, 60);
  path3.bezierCurveTo(105, 68, 100, 73, 92, 73);
  path3.lineTo(38, 73);
  path3.bezierCurveTo(30, 73, 25, 68, 25, 60);
  path3.closePath();
  paths.push(path3);

  // Cloud shape 4: Asymmetric cloud with gentle slope
  const path4 = new Path2D();
  path4.moveTo(18, 58);
  path4.bezierCurveTo(18, 48, 25, 40, 35, 40);
  path4.bezierCurveTo(38, 28, 50, 18, 62, 22);
  path4.bezierCurveTo(70, 18, 80, 22, 85, 32);
  path4.bezierCurveTo(92, 32, 98, 38, 100, 48);
  path4.bezierCurveTo(100, 58, 95, 68, 85, 68);
  path4.lineTo(32, 68);
  path4.bezierCurveTo(24, 68, 18, 63, 18, 58);
  path4.closePath();
  paths.push(path4);

  return paths;
}

export interface WeatherEffectsOptions {
  backdropEl: HTMLElement;
  tintEl: HTMLElement;
  canvasEl: HTMLCanvasElement;
  onLightningFlash?: (intensity: 'moderate' | 'heavy') => void;
}

export class WeatherEffectsEngine {
  private readonly backdropEl: HTMLElement;
  private readonly tintEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly onLightningFlash: ((intensity: 'moderate' | 'heavy') => void) | undefined;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private rafId: number | null = null;
  private lightningTimer: number | null = null;
  private lightningOffTimer: number | null = null;
  private lastFlashTimestamp = 0;
  private lightningBolts: LightningBolt[] = [];
  private revealed = false;
  private animationsEnabled = true;
  private pausedForVisibility = false;
  private lastFrameTime = 0;
  private readonly targetFrameTime = 1000 / 30; // ~30 fps

  private skyState: SkyState = { period: 'day', daylight: 1, twilight: 0, useLightText: false };
  private spec: WeatherVisualSpec | null = null;
  private windSpeedKmh = 0;
  private windDirectionDeg = 0;
  private windDrift = 0;
  private sunPositionOverride: { x: number; y: number; opacity: number } | null = null;
  private moonPositionOverride: { x: number; y: number; opacity: number } | null = null;

  private particles: ActiveParticle[] = [];
  private stars: StarParticle[] = [];
  private clouds: CloudInstance[] = [];
  private windStreaks: WindStreak[] = [];
  private nextGustCooldown = 0;
  private fogBands: FogBand[] = [];
  private bursts: BurstParticle[] = [];

  private moonCanvas: HTMLCanvasElement | null = null;
  private moonCanvasSize = 0;
  private sunGlowCanvas: HTMLCanvasElement | null = null;
  private sunGlowKey = '';
  private moonGlowCanvas: HTMLCanvasElement | null = null;
  private moonGlowKey = '';
  private cloudPaths: Path2D[] = [];

  private readonly cursor: CursorState = { x: -9999, y: -9999, active: false, radius: 24 };

  constructor(options: WeatherEffectsOptions) {
    this.backdropEl = options.backdropEl;
    this.tintEl = options.tintEl;
    this.canvas = options.canvasEl;
    this.onLightningFlash = options.onLightningFlash;

    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is not available.');
    }
    this.ctx = ctx;

    this.pausedForVisibility = typeof document !== 'undefined' && document.hidden;
    this.cloudPaths = createCloudPaths();

    this.resize();
    this.bindEvents();
  }

  private readonly handleResize = (): void => {
    this.resize();
    if (this.spec) {
      this.rebuildScene();
      this.renderOnceIfStatic();
    }
  };

  private readonly handleVisibilityChange = (): void => {
    this.pausedForVisibility = document.hidden;
    if (this.pausedForVisibility) {
      this.stopLoop();
      this.clearLightningTimers();
    } else if (this.revealed && this.spec && this.animationsEnabled) {
      this.startLoop();
      this.scheduleLightning();
    }
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    this.cursor.x = event.clientX;
    this.cursor.y = event.clientY;
    this.cursor.active = true;
  };

  private readonly handleMouseLeave = (): void => {
    this.cursor.active = false;
  };

  private readonly handleTouchMove = (event: TouchEvent): void => {
    const touch = event.touches[0];
    if (touch) {
      this.cursor.x = touch.clientX;
      this.cursor.y = touch.clientY;
      this.cursor.active = true;
    }
  };

  private readonly handleTouchEnd = (): void => {
    this.cursor.active = false;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('mousemove', this.handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', this.handleMouseLeave);
    window.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    window.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  destroy(): void {
    this.stopLoop();
    this.clearLightningTimers();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseleave', this.handleMouseLeave);
    window.removeEventListener('touchmove', this.handleTouchMove);
    window.removeEventListener('touchend', this.handleTouchEnd);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  setAnimationsEnabled(enabled: boolean): void {
    this.animationsEnabled = enabled;
    if (!enabled) {
      this.stopLoop();
      this.clearLightningTimers();
      if (this.spec) {
        this.drawFrame(false);
      }
    } else if (this.revealed && this.spec && !this.pausedForVisibility) {
      this.startLoop();
      this.scheduleLightning();
    }
  }

  update(
    spec: WeatherVisualSpec,
    skyState: SkyState,
    windSpeedKmh: number,
    windDirectionDeg: number,
    sunPosition?: { x: number; y: number; opacity: number } | null,
    moonPosition?: { x: number; y: number; opacity: number } | null,
  ): void {
    this.spec = spec;
    this.skyState = skyState;
    this.windSpeedKmh = windSpeedKmh;
    this.windDirectionDeg = windDirectionDeg;
    this.windDrift = computeWindHorizontalFactor(windSpeedKmh, windDirectionDeg);
    this.sunPositionOverride = sunPosition ?? null;
    this.moonPositionOverride = moonPosition ?? null;

    this.applySkyGradient();
    this.rebuildScene();

    if (!this.revealed) {
      this.revealed = true;
      this.backdropEl.classList.remove('opacity-0');
      this.backdropEl.classList.add('opacity-100');
    }

    this.drawFrame(false);

    this.clearLightningTimers();
    if (!this.animationsEnabled || this.pausedForVisibility) {
      this.stopLoop();
    } else {
      this.startLoop();
      this.scheduleLightning();
    }
  }

  private resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    // Cap DPR to 1 on small screens, 2 otherwise
    this.dpr = this.width < 640 ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.moonCanvas = null;
    this.moonCanvasSize = 0;
    // Invalidate pre-rendered glows on resize
    this.sunGlowCanvas = null;
    this.sunGlowKey = '';
    this.moonGlowCanvas = null;
    this.moonGlowKey = '';
  }

  private getScreenScale(): number {
    if (this.width < 640) return 0.52;
    if (this.width < 1024) return 0.8;
    return 1;
  }

  private applySkyGradient(): void {
    const spec = this.spec;
    if (!spec) return;

    const { daylight, twilight, period } = this.skyState;
    const d = spec.skyDarkness;

    const nightTop: readonly [number, number, number] = [11, 14, 20];
    const nightBottom: readonly [number, number, number] = [24, 30, 42];
    const dayTop: readonly [number, number, number] = [214, 224, 236];
    const dayBottom: readonly [number, number, number] = [243, 245, 248];
    const sunsetTop: readonly [number, number, number] = [44, 58, 82];
    const sunsetBottom: readonly [number, number, number] =
      period === 'sunrise' ? [146, 160, 178] : [116, 128, 150];

    let top = lerpRgb(nightTop, dayTop, daylight);
    let bottom = lerpRgb(nightBottom, dayBottom, daylight);

    if (twilight > 0) {
      const blend = twilight * 0.72 * (1 - d * 0.45);
      top = lerpRgb(top, sunsetTop, blend);
      bottom = lerpRgb(bottom, sunsetBottom, blend);
    }

    const stormTop: readonly [number, number, number] = daylight > 0.4 ? [44, 52, 64] : [8, 10, 15];
    const stormBottom: readonly [number, number, number] = daylight > 0.4 ? [78, 88, 102] : [18, 22, 30];
    const darknessFactor = spec.lightning
      ? Math.min(0.95, 0.45 + d * 0.5)
      : spec.category === 'fog'
        ? d * 0.48
        : d * 0.68;

    top = lerpRgb(top, stormTop, darknessFactor);
    bottom = lerpRgb(bottom, stormBottom, darknessFactor);

    this.tintEl.style.background = `linear-gradient(180deg, ${rgbString(top)} 0%, ${rgbString(bottom)} 100%)`;

    const midR = (top[0] + bottom[0]) / 2;
    const midG = (top[1] + bottom[1]) / 2;
    const midB = (top[2] + bottom[2]) / 2;
    const linearize = (v: number): number => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * linearize(midR) + 0.7152 * linearize(midG) + 0.0722 * linearize(midB);
    this.skyState = { ...this.skyState, useLightText: luminance < 0.184 };
    document.documentElement.setAttribute('data-sky-ink', this.skyState.useLightText ? 'light' : 'dark');
  }

  private rebuildScene(): void {
    const spec = this.spec;
    if (!spec) return;

    const scale = this.getScreenScale();
    this.particles = [];
    this.bursts = [];
    this.stars = [];
    this.clouds = [];
    this.windStreaks = [];
    this.nextGustCooldown = 0;
    this.fogBands = [];

    const showStars =
      this.skyState.daylight < 0.45 &&
      (spec.category === 'clear' ||
        spec.category === 'mainly-clear' ||
        spec.category === 'partly-cloudy');

    if (showStars) {
      const baseStars =
        spec.category === 'clear' ? 88 : spec.category === 'mainly-clear' ? 54 : 28;
      const starCount = Math.max(12, Math.round(baseStars * scale));
      for (let i = 0; i < starCount; i++) {
        this.stars.push({
          kind: 'star',
          xRatio: Math.random(),
          yRatio: Math.random() * 0.74,
          r: 0.75 + Math.random() * 1.45,
          phase: Math.random() * Math.PI * 2,
          speed: 0.012 + Math.random() * 0.022,
          alpha: 0.34 + Math.random() * 0.56,
        });
      }
    }

    // 2 parallax layers of soft-edged irregular clouds covering most of the sky on overcast/stormy codes
    if (spec.clouds > 0) {
      const isOvercastLike = spec.clouds >= 0.85;
      const backCount = isOvercastLike ? Math.max(6, Math.round(9 * (0.7 + scale * 0.3))) : Math.max(2, Math.round(4 * spec.clouds));
      const frontCount = isOvercastLike ? Math.max(5, Math.round(8 * (0.7 + scale * 0.3))) : Math.max(2, Math.round(3 * spec.clouds));

      for (let i = 0; i < backCount; i++) {
        const w = this.width * (isOvercastLike ? 0.52 + Math.random() * 0.34 : 0.36 + Math.random() * 0.24);
        this.clouds.push({
          layer: 0,
          shapeType: i % 4,
          x: (i / backCount) * (this.width + w) - w * 0.5 + (Math.random() - 0.5) * 120,
          yRatio: isOvercastLike ? -0.08 + Math.random() * 0.62 : 0.04 + Math.random() * 0.36,
          width: w,
          height: w * (0.4 + Math.random() * 0.1),
          speedFactor: 0.45 + Math.random() * 0.2,
          alpha: (isOvercastLike ? 0.68 : 0.32 + spec.clouds * 0.32) * (0.8 + Math.random() * 0.3),
        });
      }

      for (let i = 0; i < frontCount; i++) {
        const w = this.width * (isOvercastLike ? 0.42 + Math.random() * 0.3 : 0.28 + Math.random() * 0.2);
        this.clouds.push({
          layer: 1,
          shapeType: (i + 2) % 4,
          x: (i / frontCount) * (this.width + w) - w * 0.5 + (Math.random() - 0.5) * 140,
          yRatio: isOvercastLike ? -0.04 + Math.random() * 0.72 : 0.08 + Math.random() * 0.42,
          width: w,
          height: w * (0.42 + Math.random() * 0.08),
          speedFactor: 0.92 + Math.random() * 0.26,
          alpha: (isOvercastLike ? 0.58 : 0.28 + spec.clouds * 0.28) * (0.78 + Math.random() * 0.32),
        });
      }
    }

    // Seed initial sparse wind streaks if wind > 30 km/h so gusts are visible immediately
    if (this.windSpeedKmh > 30) {
      const initialCount = this.windSpeedKmh > 50 ? 3 : 2;
      for (let i = 0; i < initialCount; i++) {
        this.windStreaks.push(this.createWindStreak(true));
      }
    }

    if (spec.fogOpacity > 0) {
      const count = Math.max(4, Math.round(5 + spec.fogOpacity * 5));
      for (let i = 0; i < count; i++) {
        this.fogBands.push({
          xRatio: Math.random() * 1.4 - 0.2,
          yRatio: 0.1 + (i / count) * 0.82,
          wRatio: 0.5 + Math.random() * 0.38,
          hPx: 100 + Math.random() * 120,
          speed: (0.00018 + Math.random() * 0.00016) * (i % 2 === 0 ? 1 : -0.7),
          alpha: spec.fogOpacity * (0.18 + Math.random() * 0.14),
        });
      }
    }

    if (
      spec.category === 'clear' ||
      spec.category === 'mainly-clear' ||
      spec.category === 'partly-cloudy'
    ) {
      if (this.skyState.daylight >= 0.45) {
        const count = Math.max(10, Math.round(36 * spec.particleDensity * 2.2 * scale));
        for (let i = 0; i < count; i++) {
          this.particles.push(this.createMote(true));
        }
      }
    } else if (spec.category === 'fog') {
      const count = Math.max(16, Math.round(62 * spec.particleDensity * 1.4 * scale));
      for (let i = 0; i < count; i++) {
        this.particles.push(this.createMote(true));
      }
    } else if (
      spec.category === 'snow' ||
      spec.category === 'snow-grains' ||
      spec.category === 'snow-showers'
    ) {
      const isGrain = spec.category === 'snow-grains';
      const count = Math.max(24, Math.round(155 * spec.particleDensity * scale));
      for (let i = 0; i < count; i++) {
        this.particles.push(this.createSnow(true, isGrain));
      }
    } else if (spec.particleDensity > 0) {
      const isDrizzle = spec.category === 'drizzle' || spec.category === 'freezing-drizzle';
      const baseCount = isDrizzle ? 160 : 200;
      const count = Math.max(28, Math.round(baseCount * spec.particleDensity * scale));
      for (let i = 0; i < count; i++) {
        this.particles.push(this.createRain(true, isDrizzle, spec.freezing, false));
      }
      if (spec.hail) {
        const hailCount = Math.max(14, Math.round(42 * spec.particleDensity * scale));
        for (let i = 0; i < hailCount; i++) {
          this.particles.push(this.createRain(true, false, true, true));
        }
      }
    }
  }

  private createWindStreak(randomX = false): WindStreak {
    const { sign } = getWindDirectionX(this.windDirectionDeg);
    const strong = this.windSpeedKmh > 50;
    const length = strong ? 150 + Math.random() * 110 : 110 + Math.random() * 85;
    // Keep streaks mostly in the upper & lower bands so center text stays crystal clear
    const inUpper = Math.random() > 0.45;
    const y = inUpper
      ? this.height * (0.08 + Math.random() * 0.28)
      : this.height * (0.68 + Math.random() * 0.24);
    const startX = randomX
      ? Math.random() * this.width
      : sign > 0
        ? -length - Math.random() * 80
        : this.width + Math.random() * 80;
    const baseSpeed = strong ? 8.5 + Math.random() * 4.5 : 4.2 + Math.random() * 2.4;

    return {
      x: startX,
      y,
      length,
      curveAmp: (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 12),
      speed: baseSpeed * sign,
      alpha: strong ? 0.14 + Math.random() * 0.08 : 0.08 + Math.random() * 0.06,
      life: randomX ? Math.random() * 0.5 : 0,
      maxLife: 1,
      direction: sign,
    };
  }

  private createMote(randomY: boolean): MoteParticle {
    const speed = this.spec?.particleSpeed ?? 0.3;
    return {
      kind: 'mote',
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : this.height + 12,
      r: 1.5 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * 0.28 + this.windDrift * 0.1,
      vy: -speed * (0.45 + Math.random() * 0.65),
      pulse: Math.random() * Math.PI * 2,
      alpha: 0.2 + Math.random() * 0.3,
    };
  }

  private createSnow(randomY: boolean, grain: boolean): SnowParticle {
    const speed = this.spec?.particleSpeed ?? 0.8;
    const isHeavy = this.spec?.intensity === 'heavy' || this.spec?.intensity === 'violent';
    return {
      kind: 'snow',
      x: Math.random() * (this.width + 120) - 60,
      y: randomY ? Math.random() * this.height : -16,
      r: grain
        ? 1 + Math.random() * 1.25
        : isHeavy
          ? 2 + Math.random() * 3.5
          : 1.6 + Math.random() * 2.8,
      vy: speed * (grain ? 2.1 : 1.45) * (0.68 + Math.random() * 0.65),
      sway: Math.random() * Math.PI * 2,
      swayAmp: grain ? 0.12 : 0.32 + Math.random() * 0.28,
      swaySpeed: 0.012 + Math.random() * 0.016,
      alpha: grain ? 0.52 + Math.random() * 0.4 : 0.46 + Math.random() * 0.46,
      grain,
    };
  }

  private createRain(
    randomY: boolean,
    isDrizzle: boolean,
    icy: boolean,
    isHail: boolean,
  ): RainParticle {
    const speed = this.spec?.particleSpeed ?? 1;
    return {
      kind: isHail ? 'hail' : isDrizzle ? 'drizzle' : 'rain',
      x: Math.random() * (this.width + 200) - 100,
      y: randomY ? Math.random() * this.height : -36,
      len: isHail
        ? 6
        : isDrizzle
          ? 8 + Math.random() * 9
          : 15 + Math.random() * (14 * Math.min(speed, 1.8)),
      r: isHail ? 2.2 + Math.random() * 2.4 : isDrizzle ? 0.95 : speed > 1.5 ? 1.5 : 1.2,
      vy: (isHail ? 11.5 : isDrizzle ? 6.2 : 9.2) * speed * (0.78 + Math.random() * 0.42),
      vxFactor: 0.85 + Math.random() * 0.3,
      alpha: isHail
        ? 0.68 + Math.random() * 0.3
        : isDrizzle
          ? 0.24 + Math.random() * 0.26
          : 0.34 + Math.random() * 0.38,
      icy,
    };
  }

  private spawnSnowBreak(x: number, y: number, size: number): void {
    if (this.bursts.length > 90) return;
    const shards = 5;
    for (let i = 0; i < shards; i++) {
      const angle = (Math.PI * 2 * i) / shards + (Math.random() - 0.5) * 0.5;
      const speed = 1.1 + Math.random() * 2;
      this.bursts.push({
        kind: 'shard',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.35,
        r: Math.max(0.9, size * 0.45),
        life: 1,
        decay: 0.04 + Math.random() * 0.02,
      });
    }
  }

  private spawnRainSplash(x: number, y: number): void {
    if (this.bursts.length > 90) return;
    const drops = 5;
    for (let i = 0; i < drops; i++) {
      const angle = -Math.PI + (Math.PI * (i + 0.5)) / drops + (Math.random() - 0.5) * 0.25;
      const speed = 1.5 + Math.random() * 2.4;
      this.bursts.push({
        kind: 'splash',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1 + Math.random() * 1,
        life: 1,
        decay: 0.05 + Math.random() * 0.02,
      });
    }
  }

  private scheduleLightning(): void {
    this.clearLightningTimers();
    if (!this.spec?.lightning || !this.animationsEnabled || this.pausedForVisibility) {
      return;
    }

    // Check for reduced motion preference - never flash if user wants reduced motion
    if (typeof window.matchMedia === 'function') {
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) {
        return;
      }
    }

    // Adjust frequency based on WMO code (95, 96, 99 = thunderstorm severity)
    // 95: slight/moderate thunderstorm (longer delays)
    // 96: thunderstorm with hail (medium delays)
    // 99: heavy thunderstorm (shorter delays)
    let baseDelayMs = 5200;
    let rangeMs = 5800;
    
    if (this.spec.code === 99) {
      // Heavy thunderstorm: more frequent (but never > 3/sec = min 333ms between)
      baseDelayMs = 2500;
      rangeMs = 4000;
    } else if (this.spec.code === 96) {
      // Thunderstorm with hail: moderate frequency
      baseDelayMs = 3800;
      rangeMs = 4800;
    } else if (this.spec.code === 95) {
      // Slight thunderstorm: less frequent
      baseDelayMs = 5200;
      rangeMs = 5800;
    }

    const delayMs = baseDelayMs + Math.random() * rangeMs;
    
    this.lightningTimer = window.setTimeout(() => {
      if (!this.spec?.lightning || !this.animationsEnabled || this.pausedForVisibility) {
        return;
      }

      const now = performance.now();
      // Enforce max 3 flashes per second (min 333ms between flashes)
      if (now - this.lastFlashTimestamp < 333) {
        this.scheduleLightning();
        return;
      }
      this.lastFlashTimestamp = now;

      // Generate branching lightning bolt
      this.generateLightningBolt();

      // Sky flash
      this.backdropEl.classList.add('lightning-flash');
      const intensity = this.spec.intensity === 'violent' ? 'heavy' : 'moderate';
      this.onLightningFlash?.(intensity);

      this.lightningOffTimer = window.setTimeout(() => {
        this.backdropEl.classList.remove('lightning-flash');
        this.scheduleLightning();
      }, 160);
    }, delayMs);
  }

  private generateLightningBolt(): void {
    if (!this.spec) return;

    // Start from top of screen, random X position
    const startX = this.width * (0.2 + Math.random() * 0.6);
    const startY = 0;
    
    // End somewhere in middle to lower area
    const endX = startX + (Math.random() - 0.5) * this.width * 0.3;
    const endY = this.height * (0.4 + Math.random() * 0.4);

    const segments: { x1: number; y1: number; x2: number; y2: number }[] = [];
    
    // Main bolt with jagged path
    this.createJaggedBolt(startX, startY, endX, endY, segments, 0);
    
    // Add 2-4 branches
    const branchCount = 2 + Math.floor(Math.random() * 3);
    const mainSegmentCount = segments.length;
    
    for (let i = 0; i < branchCount; i++) {
      // Branch from a random point along main bolt (not too early, not at end)
      const branchFromIndex = Math.floor(mainSegmentCount * (0.2 + Math.random() * 0.5));
      if (branchFromIndex >= segments.length) continue;
      
      const branchStart = segments[branchFromIndex];
      if (!branchStart) continue;
      
      const branchStartX = branchStart.x2;
      const branchStartY = branchStart.y2;
      
      // Branch extends at an angle
      const branchLength = (endY - branchStartY) * (0.3 + Math.random() * 0.4);
      const branchEndX = branchStartX + (Math.random() - 0.5) * this.width * 0.25;
      const branchEndY = branchStartY + branchLength;
      
      this.createJaggedBolt(branchStartX, branchStartY, branchEndX, branchEndY, segments, 1);
    }

    // Add bolt with fade lifecycle
    this.lightningBolts.push({
      segments,
      alpha: 1,
      life: 0,
      maxLife: 0.4, // Visible for about 12 frames at 30fps
    });
  }

  private createJaggedBolt(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    segments: { x1: number; y1: number; x2: number; y2: number }[],
    depth: number,
  ): void {
    const dx = endX - startX;
    const dy = endY - startY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // Fewer segments for branches
    const segmentCount = depth === 0 
      ? Math.floor(distance / (15 + Math.random() * 10))
      : Math.floor(distance / (20 + Math.random() * 15));
    
    if (segmentCount < 2) {
      segments.push({ x1: startX, y1: startY, x2: endX, y2: endY });
      return;
    }

    let currentX = startX;
    let currentY = startY;

    for (let i = 0; i < segmentCount; i++) {
      const t = (i + 1) / segmentCount;
      const targetX = startX + dx * t;
      const targetY = startY + dy * t;
      
      // Add random perpendicular offset for zigzag effect
      const perpX = -dy / distance;
      const perpY = dx / distance;
      const offsetScale = depth === 0 ? 15 : 10;
      const offset = (Math.random() - 0.5) * offsetScale;
      
      const nextX = targetX + perpX * offset;
      const nextY = targetY + perpY * offset;
      
      segments.push({
        x1: currentX,
        y1: currentY,
        x2: nextX,
        y2: nextY,
      });
      
      currentX = nextX;
      currentY = nextY;
    }
  }

  private clearLightningTimers(): void {
    if (this.lightningTimer !== null) {
      window.clearTimeout(this.lightningTimer);
      this.lightningTimer = null;
    }
    if (this.lightningOffTimer !== null) {
      window.clearTimeout(this.lightningOffTimer);
      this.lightningOffTimer = null;
    }
    this.backdropEl.classList.remove('lightning-flash');
  }

  private startLoop(): void {
    if (this.rafId !== null || !this.animationsEnabled || this.pausedForVisibility) {
      return;
    }
    this.lastFrameTime = performance.now();
    const tick = (timestamp: number): void => {
      // Cap at ~30 fps by skipping frames
      const elapsed = timestamp - this.lastFrameTime;
      if (elapsed >= this.targetFrameTime) {
        this.lastFrameTime = timestamp - (elapsed % this.targetFrameTime);
        this.drawFrame(true);
        // Check if scene is idle and stop loop if nothing animates
        if (!this.isSceneAnimating()) {
          this.stopLoop();
          return;
        }
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderOnceIfStatic(): void {
    if (!this.animationsEnabled || this.pausedForVisibility) {
      this.drawFrame(false);
    }
  }

  /** Check if any elements in the scene need animation. */
  private isSceneAnimating(): boolean {
    if (!this.animationsEnabled) return false;
    
    // Active particles
    if (this.particles.length > 0) return true;
    
    // Wind streaks
    if (this.windStreaks.length > 0) return true;
    
    // Burst particles
    if (this.bursts.length > 0) return true;
    
    // Lightning bolts
    if (this.lightningBolts.length > 0) return true;
    
    // Stars twinkle (always animate when visible)
    if (this.stars.length > 0) return true;
    
    // Clouds move with wind
    if (this.clouds.length > 0) return true;
    
    // Fog bands drift
    if (this.fogBands.length > 0) return true;
    
    // If nothing moves, scene is static
    return false;
  }

  private ensureMoonSprite(radius: number): HTMLCanvasElement {
    const padding = 4;
    const size = Math.ceil((radius + padding) * 2);
    const pixelSize = Math.ceil(size * this.dpr);

    if (this.moonCanvas && this.moonCanvasSize === pixelSize) {
      return this.moonCanvas;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = pixelSize;
    offscreen.height = pixelSize;
    const octx = offscreen.getContext('2d');
    if (octx) {
      octx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const center = size / 2;

      octx.beginPath();
      octx.arc(center, center, radius, 0, Math.PI * 2);
      octx.fillStyle = 'rgba(232, 238, 248, 0.9)';
      octx.fill();

      octx.globalCompositeOperation = 'destination-out';
      octx.beginPath();
      octx.arc(center + radius * 0.42, center - radius * 0.14, radius * 0.88, 0, Math.PI * 2);
      octx.fillStyle = 'rgba(0, 0, 0, 1)';
      octx.fill();
      octx.globalCompositeOperation = 'source-over';
    }

    this.moonCanvas = offscreen;
    this.moonCanvasSize = pixelSize;
    return offscreen;
  }

  /** Pre-render sun glow to offscreen canvas. */
  private ensureSunGlow(isClear: boolean, fade: number): HTMLCanvasElement {
    const key = `${isClear ? 'C' : 'P'}-${fade.toFixed(2)}`;
    if (this.sunGlowCanvas && this.sunGlowKey === key) {
      return this.sunGlowCanvas;
    }

    const glowRadius = Math.max(this.width, this.height) * (isClear ? 0.56 : 0.42);
    const size = Math.ceil(glowRadius * 2);
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const octx = offscreen.getContext('2d');
    
    if (octx) {
      const cx = size / 2;
      const cy = size / 2;
      const baseR = Math.min(this.width, this.height) * 0.055;
      const sunR = Math.max(20, Math.min(44, baseR));
      
      const grad = octx.createRadialGradient(cx, cy, sunR * 0.3, cx, cy, glowRadius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(0.72 * fade).toFixed(3)})`);
      grad.addColorStop(0.32, `rgba(220, 232, 246, ${(0.35 * fade).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
    }

    this.sunGlowCanvas = offscreen;
    this.sunGlowKey = key;
    return offscreen;
  }

  /** Pre-render moon glow to offscreen canvas. */
  private ensureMoonGlow(fade: number): HTMLCanvasElement {
    const key = fade.toFixed(2);
    if (this.moonGlowCanvas && this.moonGlowKey === key) {
      return this.moonGlowCanvas;
    }

    const baseR = Math.min(this.width, this.height) * 0.055;
    const moonR = Math.max(18, Math.min(36, baseR * 0.85));
    const glowRadius = moonR * 7;
    const size = Math.ceil(glowRadius * 2);
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const octx = offscreen.getContext('2d');
    
    if (octx) {
      const cx = size / 2;
      const cy = size / 2;
      
      const glow = octx.createRadialGradient(cx, cy, moonR * 0.3, cx, cy, glowRadius);
      glow.addColorStop(0, `rgba(186, 208, 236, ${(0.22 * fade).toFixed(3)})`);
      glow.addColorStop(0.35, `rgba(169, 198, 232, ${(0.09 * fade).toFixed(3)})`);
      glow.addColorStop(0.7, `rgba(169, 198, 232, ${(0.02 * fade).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(169, 198, 232, 0)');
      octx.fillStyle = glow;
      octx.fillRect(0, 0, size, size);
    }

    this.moonGlowCanvas = offscreen;
    this.moonGlowKey = key;
    return offscreen;
  }

  private drawCelestialBody(spec: WeatherVisualSpec): void {
    const isClear = spec.category === 'clear';
    const isMainlyClear = spec.category === 'mainly-clear';
    const isPartlyCloudy = spec.category === 'partly-cloudy';
    if (!isClear && !isMainlyClear && !isPartlyCloudy) return;

    const ctx = this.ctx;
    const fade = isClear ? 1 : isMainlyClear ? 0.82 : 0.56;
    
    // Use override positions if provided, otherwise use default fixed position
    const defaultCx = this.width * 0.78;
    const defaultCy = this.height * 0.2;
    const baseR = Math.min(this.width, this.height) * 0.055;

    if (this.skyState.daylight >= 0.45) {
      // Draw sun with pre-rendered glow
      const sunPos = this.sunPositionOverride;
      const cx = sunPos ? sunPos.x : defaultCx;
      const cy = sunPos ? sunPos.y : defaultCy;
      const positionFade = sunPos ? sunPos.opacity : 1;
      const totalFade = fade * positionFade;
      
      const sunR = Math.max(20, Math.min(44, baseR));
      
      // Draw pre-rendered glow
      const glowCanvas = this.ensureSunGlow(isClear, totalFade);
      const glowRadius = glowCanvas.width / 2;
      ctx.drawImage(glowCanvas, cx - glowRadius, cy - glowRadius);

      // Draw sun body
      ctx.beginPath();
      ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.88 * totalFade).toFixed(3)})`;
      ctx.fill();
    } else {
      // Draw moon with pre-rendered glow
      const moonPos = this.moonPositionOverride;
      const cx = moonPos ? moonPos.x : defaultCx;
      const cy = moonPos ? moonPos.y : defaultCy;
      const positionFade = moonPos ? moonPos.opacity : 1;
      const totalFade = fade * positionFade;
      
      const moonR = Math.max(18, Math.min(36, baseR * 0.85));
      
      // Draw pre-rendered glow
      const glowCanvas = this.ensureMoonGlow(totalFade);
      const glowRadius = glowCanvas.width / 2;
      ctx.drawImage(glowCanvas, cx - glowRadius, cy - glowRadius);

      // Draw moon sprite
      const sprite = this.ensureMoonSprite(moonR);
      const drawSize = sprite.width / this.dpr;
      ctx.save();
      ctx.globalAlpha = 0.82 * totalFade;
      ctx.drawImage(sprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
      ctx.restore();
    }
  }

  private drawWindStreaks(advance: boolean, isLightInk: boolean): void {
    if (this.windSpeedKmh <= 30) {
      this.windStreaks = [];
      return;
    }

    const strong = this.windSpeedKmh > 50;
    const maxStreaks = strong ? 6 : 3;

    if (advance) {
      this.nextGustCooldown -= 1;
      if (this.windStreaks.length < maxStreaks && this.nextGustCooldown <= 0) {
        this.windStreaks.push(this.createWindStreak(false));
        this.nextGustCooldown = strong ? 14 + Math.random() * 24 : 38 + Math.random() * 54;
      }
    }

    const ctx = this.ctx;
    const strokeRgb = isLightInk ? '220, 230, 244' : '44, 62, 84';

    for (let i = this.windStreaks.length - 1; i >= 0; i--) {
      const s = this.windStreaks[i];
      if (!s) continue;

      if (advance) {
        s.x += s.speed;
        s.life += strong ? 0.012 : 0.008;
        const offScreen =
          (s.direction > 0 && s.x > this.width + s.length) ||
          (s.direction < 0 && s.x < -s.length);
        if (offScreen || s.life >= s.maxLife) {
          this.windStreaks.splice(i, 1);
          continue;
        }
      }

      const fade = Math.sin(Math.min(1, s.life) * Math.PI);
      const a = s.alpha * Math.max(0.25, fade);
      const x0 = s.x;
      const y0 = s.y;
      const x3 = x0 + s.length * s.direction;
      const y3 = y0 + s.curveAmp * 0.25;
      const cx1 = x0 + s.length * 0.33 * s.direction;
      const cy1 = y0 - s.curveAmp;
      const cx2 = x0 + s.length * 0.67 * s.direction;
      const cy2 = y0 + s.curveAmp;

      const grad = ctx.createLinearGradient(x0, y0, x3, y3);
      grad.addColorStop(0, `rgba(${strokeRgb}, 0)`);
      grad.addColorStop(0.25, `rgba(${strokeRgb}, ${a.toFixed(3)})`);
      grad.addColorStop(0.75, `rgba(${strokeRgb}, ${(a * 0.85).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${strokeRgb}, 0)`);

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x3, y3);
      ctx.lineWidth = strong ? 1.4 : 1.1;
      ctx.lineCap = 'round';
      ctx.strokeStyle = grad;
      ctx.stroke();
    }
  }

  private drawFrame(advance: boolean): void {
    const spec = this.spec;
    if (!spec) return;

    const ctx = this.ctx;
    const isLightInk = this.skyState.useLightText;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Stars
    for (const star of this.stars) {
      if (advance) {
        star.phase += star.speed;
      }
      const twinkle = 0.6 + 0.4 * Math.sin(star.phase);
      const daylightFade = 1 - this.skyState.daylight;
      ctx.beginPath();
      ctx.arc(star.xRatio * this.width, star.yRatio * this.height, star.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(238, 243, 250, ${(star.alpha * twinkle * daylightFade).toFixed(3)})`;
      ctx.fill();
    }

    // 2. Sun or smooth crescent moon
    this.drawCelestialBody(spec);

    // 3. Two parallax layers of simple SVG cloud shapes
    if (this.clouds.length > 0) {
      const { dirX } = getWindDirectionX(this.windDirectionDeg);
      const windPxPerFrame = (0.12 + this.windSpeedKmh * 0.042) * dirX;

      // Determine cloud color based on sky state and conditions
      const { daylight, twilight } = this.skyState;
      let cloudColor: string;
      
      if (spec.lightning) {
        // Storm clouds: darker grey/blue
        cloudColor = isLightInk 
          ? 'rgba(132, 146, 166, {alpha})' 
          : 'rgba(72, 82, 96, {alpha})';
      } else if (twilight > 0.3) {
        // Sunset/twilight: muted blue tints
        cloudColor = isLightInk
          ? 'rgba(169, 198, 232, {alpha})'
          : 'rgba(100, 128, 160, {alpha})';
      } else if (daylight > 0.6) {
        // Day: white/light grey
        cloudColor = isLightInk
          ? 'rgba(240, 245, 250, {alpha})'
          : 'rgba(200, 210, 220, {alpha})';
      } else {
        // Night: darker grey/blue
        cloudColor = isLightInk
          ? 'rgba(180, 190, 205, {alpha})'
          : 'rgba(90, 100, 115, {alpha})';
      }

      for (let layer = 0; layer <= 1; layer++) {
        for (const cloud of this.clouds) {
          if (cloud.layer !== layer) continue;
          if (advance) {
            cloud.x += windPxPerFrame * cloud.speedFactor;
            if (windPxPerFrame >= 0 && cloud.x > this.width + cloud.width * 0.15) {
              cloud.x = -cloud.width * 0.95;
            } else if (windPxPerFrame < 0 && cloud.x + cloud.width < -cloud.width * 0.15) {
              cloud.x = this.width + cloud.width * 0.15;
            }
          }

          const path = this.cloudPaths[cloud.shapeType];
          if (!path) continue;
          
          ctx.save();
          ctx.globalAlpha = cloud.alpha;
          
          // Position and scale the cloud
          ctx.translate(cloud.x, cloud.yRatio * this.height);
          // Scale from the original 120x80 approximate size to target size
          const scaleX = cloud.width / 120;
          const scaleY = cloud.height / 80;
          ctx.scale(scaleX, scaleY);
          
          // Fill with color
          ctx.fillStyle = cloudColor.replace('{alpha}', '1');
          ctx.fill(path);
          
          ctx.restore();
        }
      }
    }

    // 4. Layered fog banks
    for (const band of this.fogBands) {
      if (advance) {
        band.xRatio += band.speed;
        if (band.speed > 0 && band.xRatio > 1.4) band.xRatio = -0.4;
        if (band.speed < 0 && band.xRatio < -0.4) band.xRatio = 1.4;
      }
      const x = band.xRatio * this.width;
      const y = band.yRatio * this.height;
      const rx = (band.wRatio * this.width) / 2;
      const ry = band.hPx / 2;
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      const color = isLightInk ? '210, 218, 228' : '255, 255, 255';
      grad.addColorStop(0, `rgba(${color}, ${band.alpha.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${color}, ${(band.alpha * 0.38).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${color}, 0)`);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / Math.max(rx, 1));
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    // 5. Sparse curved wind gust streaks (> 30 km/h, faster & more frequent > 50 km/h)
    this.drawWindStreaks(advance, isLightInk);

    // 6. Particles (rain, drizzle, hail, snow, fog/daylight motes)
    const driftBase = this.windDrift;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p) continue;

      if (p.kind === 'mote') {
        if (advance) {
          p.pulse += 0.02;
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -12) {
            p.y = this.height + 12;
            p.x = Math.random() * this.width;
          }
          if (p.x < -12) p.x = this.width + 12;
          if (p.x > this.width + 12) p.x = -12;
        }
        const a = p.alpha * (0.65 + 0.35 * Math.sin(p.pulse));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (spec.category === 'fog') {
          ctx.fillStyle = isLightInk
            ? `rgba(220, 228, 238, ${(a * 0.85).toFixed(3)})`
            : `rgba(80, 92, 108, ${(a * 0.42).toFixed(3)})`;
        } else {
          ctx.fillStyle = isLightInk
            ? `rgba(232, 240, 248, ${(a * 0.7).toFixed(3)})`
            : `rgba(255, 255, 255, ${(a * 0.92).toFixed(3)})`;
        }
        ctx.fill();
      } else if (p.kind === 'snow') {
        const vx = driftBase * 0.65 + Math.sin(p.sway) * p.swayAmp;
        if (advance) {
          p.sway += p.swaySpeed;
          p.x += vx;
          p.y += p.vy;

          if (
            this.cursor.active &&
            Math.hypot(p.x - this.cursor.x, p.y - this.cursor.y) <= this.cursor.radius + p.r
          ) {
            this.spawnSnowBreak(p.x, p.y, p.r);
            this.particles[i] = this.createSnow(false, p.grain);
            continue;
          }

          if (p.y > this.height + 14 || p.x < -80 || p.x > this.width + 80) {
            this.particles[i] = this.createSnow(false, p.grain);
          }
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = isLightInk
          ? `rgba(238, 244, 252, ${p.alpha.toFixed(3)})`
          : `rgba(255, 255, 255, ${Math.min(0.95, p.alpha * 1.15).toFixed(3)})`;
        ctx.fill();
      } else {
        const vx = (driftBase !== 0 ? driftBase : -0.6) * p.vxFactor;
        const slantX = vx * (p.kind === 'hail' ? 0.55 : 1.75);
        const tipX = p.x + slantX;
        const tipY = p.y + p.len;

        if (advance) {
          p.x += vx;
          p.y += p.vy;

          if (
            this.cursor.active &&
            Math.hypot(tipX - this.cursor.x, tipY - this.cursor.y) <= this.cursor.radius
          ) {
            this.spawnRainSplash(tipX, tipY);
            this.particles[i] = this.createRain(
              false,
              p.kind === 'drizzle',
              p.icy,
              p.kind === 'hail',
            );
            continue;
          }

          if (p.y > this.height + 36 || p.x < -120 || p.x > this.width + 120) {
            this.particles[i] = this.createRain(
              false,
              p.kind === 'drizzle',
              p.icy,
              p.kind === 'hail',
            );
          }
        }

        if (p.kind === 'hail') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = isLightInk
            ? `rgba(235, 244, 255, ${p.alpha.toFixed(3)})`
            : `rgba(44, 74, 110, ${p.alpha.toFixed(3)})`;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(tipX, tipY);
          ctx.lineWidth = p.r;
          const color = p.icy
            ? isLightInk
              ? `rgba(218, 234, 252, ${p.alpha.toFixed(3)})`
              : `rgba(44, 74, 110, ${p.alpha.toFixed(3)})`
            : isLightInk
              ? `rgba(190, 214, 240, ${p.alpha.toFixed(3)})`
              : `rgba(44, 74, 110, ${(p.alpha * 0.85).toFixed(3)})`;
          ctx.strokeStyle = color;
          ctx.stroke();
        }
      }
    }

    // 7. Cursor shatter shards & splash droplets
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if (!b) continue;
      if (advance) {
        b.x += b.vx;
        b.y += b.vy;
        b.vy += b.kind === 'splash' ? 0.16 : 0.05;
        b.life -= b.decay;
        if (b.life <= 0) {
          this.bursts.splice(i, 1);
          continue;
        }
      }
      ctx.beginPath();
      if (b.kind === 'shard') {
        ctx.rect(b.x - b.r * 0.5, b.y - b.r * 0.5, b.r, b.r);
        ctx.fillStyle = isLightInk
          ? `rgba(235, 244, 255, ${(b.life * 0.75).toFixed(3)})`
          : `rgba(44, 74, 110, ${(b.life * 0.6).toFixed(3)})`;
      } else {
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = isLightInk
          ? `rgba(190, 214, 240, ${(b.life * 0.8).toFixed(3)})`
          : `rgba(44, 74, 110, ${(b.life * 0.68).toFixed(3)})`;
      }
      ctx.fill();
    }

    // 8. Lightning bolts (branching jagged bolts rendered on canvas)
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const bolt = this.lightningBolts[i];
      if (!bolt) continue;
      
      if (advance) {
        bolt.life += 0.033; // Advance lifecycle
        
        if (bolt.life >= bolt.maxLife) {
          this.lightningBolts.splice(i, 1);
          continue;
        }
        
        // Fade out quickly
        bolt.alpha = 1 - (bolt.life / bolt.maxLife);
      }
      
      // Draw all segments with glow
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      
      // Outer glow
      ctx.lineWidth = 5;
      ctx.strokeStyle = `rgba(169, 198, 232, ${(bolt.alpha * 0.4).toFixed(3)})`;
      ctx.shadowBlur = 12;
      ctx.shadowColor = `rgba(169, 198, 232, ${(bolt.alpha * 0.6).toFixed(3)})`;
      
      ctx.beginPath();
      for (const seg of bolt.segments) {
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
      }
      ctx.stroke();
      
      // Bright core
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = `rgba(226, 236, 250, ${(bolt.alpha * 0.95).toFixed(3)})`;
      
      ctx.beginPath();
      for (const seg of bolt.segments) {
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
      }
      ctx.stroke();
      
      // Brightest inner core
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(bolt.alpha * 1).toFixed(3)})`;
      
      ctx.beginPath();
      for (const seg of bolt.segments) {
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
      }
      ctx.stroke();
      
      ctx.restore();
    }
  }
}
