export interface GlitchOptions {
  /** Burst length in milliseconds. Randomised within the configured range when omitted. */
  duration?: number;
}

export interface GlitchEventDetail {
  /** Length of the burst, in milliseconds. */
  duration: number;
}

export interface GlitchDefaults {
  minGap: number;
  maxGap: number;
  minDuration: number;
  maxDuration: number;
}

/** Live media query for `prefers-reduced-motion: reduce`. */
export declare const REDUCED_MOTION: MediaQueryList;

/** Fallbacks used when the matching attribute is absent or invalid. */
export declare const DEFAULTS: GlitchDefaults;

/** Sync group of elements without a `sync` attribute: "root". */
export declare const DEFAULT_GROUP: string;

/** `sync` value for an own, independent random timer: "random". */
export declare const RANDOM_SYNC: string;

export declare function randomBetween(min: number, max: number): number;

/** Reads a numeric attribute, falling back to `fallback` when absent or invalid. */
export declare function numericAttribute(element: Element, name: string, fallback: number): number;

/**
 * Shared base for every periodically-bursting glitch element. Owns the
 * schedule (sync groups), the environment gates, attribute reflection and
 * teardown. Subclasses implement `_burst()`. Abstract: do not register it
 * directly.
 */
export declare class GlitchElement extends HTMLElement {
  static readonly observedAttributes: readonly string[];

  /**
   * Sync group: elements of one group burst together on one rhythm. Default
   * "root" (every glitch element of the page); "random": an own timer.
   */
  sync: string;
  /** "off": never bursts on its own; `glitch()` still works. Default "on". */
  auto: 'on' | 'off';
  /** While true no bursts at all (a running one is cancelled); the group keeps its rhythm. */
  paused: boolean;
  /** Lower bound of the idle gap between bursts, in milliseconds. Default: 7000. */
  minGap: number;
  /** Upper bound of the idle gap between bursts, in milliseconds. Default: 10000. */
  maxGap: number;
  /** Lower bound of a single burst's length, in milliseconds. Default: 260. */
  minDuration: number;
  /** Upper bound of a single burst's length, in milliseconds. Default: 520. */
  maxDuration: number;
  /**
   * Milliseconds until this element's next scheduled burst, or `null` when it
   * would not fire then (auto off, paused, off screen, tab hidden, or reduced
   * motion).
   */
  readonly nextBurstIn: number | null;

  /** Fires one burst immediately (not while paused or under reduced motion). Resolves once it has finished or been cancelled. */
  glitch(options?: GlitchOptions): Promise<void>;

  /** Renders one burst. Must be implemented by subclasses. */
  protected _burst(duration: number): Promise<void>;
  /** Aborts a burst in flight and restores the idle rendering. */
  protected _cancelBurst(): void;
  /** Extra setup on connect. */
  protected _connected(): void;
  /** Extra teardown on disconnect. */
  protected _disconnected(): void;
}

export default GlitchElement;
