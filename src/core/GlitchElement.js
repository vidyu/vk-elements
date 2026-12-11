/**
 * Shared base for every periodically-bursting glitch element.
 *
 * This class owns the *when*, never the *how*: the schedule, the environment
 * gates (viewport, tab visibility, motion preference), attribute reflection and
 * teardown. Subclasses contribute exactly one thing — how a burst is rendered —
 * by implementing `_burst()`.
 *
 * The split exists because the rendering strategies are legitimately different:
 * an inline text run is cheapest as GPU-composited ghost layers, while a block
 * subtree can only be glitched by filtering its rendered pixels. Both, however,
 * must fire on the same schedule and stop under the same conditions.
 *
 * Elements burst in sync groups: every element joins the group named by its
 * `sync` attribute (default "root", so all glitch elements of a page burst
 * together); `sync="random"` keeps an own, independent random timer. A group runs one
 * timer while it has members and fires each member that may run at that
 * moment, all with the same burst length.
 *
 * This module exports classes ONLY and has no side effects.
 *
 * @license MIT
 */

export const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

export const DEFAULTS = {
  minGap: 7000,
  maxGap: 10000,
  minDuration: 260,
  maxDuration: 520,
};

/** Group of elements without a `sync` attribute. */
export const DEFAULT_GROUP = 'root';

/** `sync` value for an element with its own, independent random timer. */
export const RANDOM_SYNC = 'random';

export const randomBetween = (min, max) => min + Math.random() * (max - min);

/**
 * Reads a numeric attribute, falling back to `fallback` when absent or invalid.
 * Guards against NaN so a typo cannot wedge the scheduler into an endless loop.
 *
 * @param {Element} element
 * @param {string} name
 * @param {number} fallback
 * @returns {number}
 */
export function numericAttribute(element, name, fallback) {
  const raw = element.getAttribute(name);
  if (raw === null) return fallback;

  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

/**
 * A timer shared by the members of one sync group (or owned by one element
 * with `sync="random"`). Gaps and burst lengths come from the first member.
 */
class Schedule {
  /** @type {Map<GlitchElement, (duration: number) => void>} Member → fire if it may run. */
  members = new Map();

  /** @type {number | null} */
  nextBurstAt = null;

  /** @type {ReturnType<typeof setTimeout> | null} */
  #timer = null;

  /**
   * @param {GlitchElement} element
   * @param {(duration: number) => void} fire
   */
  add(element, fire) {
    this.members.set(element, fire);
    if (this.#timer === null) this.#arm();
  }

  /** @param {GlitchElement} element */
  delete(element) {
    this.members.delete(element);
    if (this.members.size === 0) this.stop();
  }

  stop() {
    clearTimeout(this.#timer);
    this.#timer = null;
    this.nextBurstAt = null;
  }

  #arm() {
    const [lead] = this.members.keys();
    const gap = randomBetween(lead.minGap, Math.max(lead.minGap, lead.maxGap));
    this.nextBurstAt = performance.now() + gap;
    this.#timer = setTimeout(() => {
      const [first] = this.members.keys();
      const duration = Math.round(randomBetween(
        first.minDuration,
        Math.max(first.minDuration, first.maxDuration),
      ));
      for (const fire of this.members.values()) fire(duration);
      this.#arm();
    }, gap);
  }
}

/** @type {Map<string, Schedule>} Sync groups by name; removed once empty. */
const GROUPS = new Map();

/**
 * Abstract base class. Do not register it directly.
 *
 * @abstract
 *
 * @attr {string} sync - Sync group: elements of a group burst together on one rhythm. Default "root" (all elements of the page); "random": an own, independent random timer.
 * @attr {"on" | "off"} auto - "off": never bursts on its own (`glitch()` still works). Default "on".
 * @attr {boolean} paused - Temporarily no bursts: scheduled ones are skipped, a running one is cancelled, `glitch()` does nothing. The group keeps its rhythm.
 * @attr {number} min-gap - Lower bound of the idle gap, in milliseconds.
 * @attr {number} max-gap - Upper bound of the idle gap, in milliseconds.
 * @attr {number} min-duration - Lower bound of one burst, in milliseconds.
 * @attr {number} max-duration - Upper bound of one burst, in milliseconds.
 *
 * @fires {CustomEvent<{ duration: number }>} glitchstart - Dispatched when a burst starts. Bubbles and composed.
 * @fires {CustomEvent<{ duration: number }>} glitchend - Dispatched when a burst has ended or was cancelled. Bubbles and composed.
 */
export class GlitchElement extends HTMLElement {
  static observedAttributes = ['sync', 'auto', 'paused'];

  /** @type {Schedule | null} The schedule this element is a member of. */
  #schedule = null;

  /** @type {IntersectionObserver | null} */
  #visibilityObserver = null;

  /** Off-screen elements must not burn frames or fire while nobody looks. */
  #isIntersecting = false;

  /* ---------------------------------------------------------------- API -- */

  /**
   * Sync group name; `DEFAULT_GROUP` ("root") when the attribute is absent,
   * `RANDOM_SYNC` ("random") for an own, independent timer.
   */
  get sync() { return this.getAttribute('sync') || DEFAULT_GROUP; }
  set sync(value) { this.setAttribute('sync', String(value)); }

  /** "off": the element never bursts on its own; `glitch()` still works. */
  get auto() { return this.getAttribute('auto') === 'off' ? 'off' : 'on'; }
  set auto(value) { this.setAttribute('auto', value === 'off' ? 'off' : 'on'); }

  /** While true, no bursts at all; the group keeps its rhythm for the others. */
  get paused() { return this.hasAttribute('paused'); }
  set paused(value) { this.toggleAttribute('paused', Boolean(value)); }

  /** Milliseconds; lower bound of the idle gap between bursts. */
  get minGap() { return numericAttribute(this, 'min-gap', DEFAULTS.minGap); }
  set minGap(value) { this.setAttribute('min-gap', String(value)); }

  /** Milliseconds; upper bound of the idle gap between bursts. */
  get maxGap() { return numericAttribute(this, 'max-gap', DEFAULTS.maxGap); }
  set maxGap(value) { this.setAttribute('max-gap', String(value)); }

  /** Milliseconds; lower bound of a single burst's length. */
  get minDuration() { return numericAttribute(this, 'min-duration', DEFAULTS.minDuration); }
  set minDuration(value) { this.setAttribute('min-duration', String(value)); }

  /** Milliseconds; upper bound of a single burst's length. */
  get maxDuration() { return numericAttribute(this, 'max-duration', DEFAULTS.maxDuration); }
  set maxDuration(value) { this.setAttribute('max-duration', String(value)); }

  /**
   * Milliseconds until the next scheduled burst of this element, or `null`
   * when it would not fire then (auto off, paused, off screen, tab hidden, or
   * reduced motion).
   *
   * @returns {number | null}
   */
  get nextBurstIn() {
    const at = this.#schedule?.nextBurstAt ?? null;
    if (at === null || !this.#shouldRun) return null;
    return Math.max(0, at - performance.now());
  }

  /**
   * Fires one burst immediately, regardless of the schedule.
   * Does nothing under `prefers-reduced-motion` or while paused; resolves
   * when the burst has finished or was cancelled.
   *
   * Deliberately not overridable: subclasses hook into `_burst()` instead, so
   * the guards and the events can never be skipped by accident.
   *
   * @param {{ duration?: number }} [options]
   * @returns {Promise<void>}
   */
  async glitch({ duration } = {}) {
    if (REDUCED_MOTION.matches || this.paused) return;

    const length = Math.round(
      duration ?? randomBetween(
        this.minDuration,
        Math.max(this.minDuration, this.maxDuration),
      ),
    );

    this._cancelBurst();

    const detail = { duration: length };
    this.dispatchEvent(new CustomEvent('glitchstart', { bubbles: true, composed: true, detail }));
    await this._burst(length);
    this.dispatchEvent(new CustomEvent('glitchend', { bubbles: true, composed: true, detail }));
  }

  /* ------------------------------------------------------- subclass hooks -- */

  /**
   * Renders one burst. MUST be implemented by subclasses.
   *
   * @abstract
   * @protected
   * @param {number} duration Burst length in milliseconds.
   * @returns {Promise<void>} Resolves when the burst has finished or was superseded.
   */
  _burst(duration) {
    throw new Error(`${this.constructor.name} must implement _burst()`);
  }

  /**
   * Aborts a burst in flight and restores the idle rendering. Called before
   * every new burst, on disconnect, when paused and when the motion
   * preference changes.
   *
   * @protected
   */
  _cancelBurst() {}

  /**
   * Extra setup on connect, after the scheduler is armed.
   *
   * @protected
   */
  _connected() {}

  /**
   * Extra teardown on disconnect, after the scheduler is stopped.
   *
   * @protected
   */
  _disconnected() {}

  /* ------------------------------------------------------------ lifecycle -- */

  connectedCallback() {
    this.#visibilityObserver = new IntersectionObserver((entries) => {
      this.#isIntersecting = entries.some((entry) => entry.isIntersecting);
    });
    this.#visibilityObserver.observe(this);

    REDUCED_MOTION.addEventListener('change', this.#handleMotionPreferenceChange);

    this._connected();
    this.#join();
  }

  disconnectedCallback() {
    this.#leave();
    this._cancelBurst();

    this.#visibilityObserver?.disconnect();
    this.#visibilityObserver = null;
    this.#isIntersecting = false;

    REDUCED_MOTION.removeEventListener('change', this.#handleMotionPreferenceChange);

    this._disconnected();
  }

  attributeChangedCallback(name) {
    if (!this.isConnected) return;
    if (name === 'sync') {
      this.#leave();
      this.#join();
    } else if (name === 'paused' && this.paused) {
      this._cancelBurst();
    }
  }

  /* --------------------------------------------------------------- internals -- */

  #handleMotionPreferenceChange = () => {
    this._cancelBurst();
  };

  /** Called by the schedule at every tick: bursts if it may run right now. */
  #fire = (duration) => {
    if (this.#shouldRun) void this.glitch({ duration });
  };

  /** True when a scheduled burst would be both wanted and worth rendering right now. */
  get #shouldRun() {
    return this.isConnected
      && this.auto === 'on'
      && !this.paused
      && this.#isIntersecting
      && !document.hidden
      && !REDUCED_MOTION.matches;
  }

  #join() {
    const name = this.sync;
    let schedule = name === RANDOM_SYNC ? new Schedule() : GROUPS.get(name);
    if (!schedule) {
      schedule = new Schedule();
      GROUPS.set(name, schedule);
    }
    this.#schedule = schedule;
    schedule.add(this, this.#fire);
  }

  #leave() {
    const schedule = this.#schedule;
    if (!schedule) return;
    this.#schedule = null;
    schedule.delete(this);
    for (const [name, group] of GROUPS) {
      if (group === schedule && group.members.size === 0) GROUPS.delete(name);
    }
  }
}

export default GlitchElement;
