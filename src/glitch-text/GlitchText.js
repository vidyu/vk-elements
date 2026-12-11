/**
 * The GlitchText class — an RGB-split "broken screen" text effect.
 *
 * This module exports the class ONLY and has no side effects. Importing it
 * never touches the custom element registry, so consumers with a tag-name
 * conflict can register it under a name of their own. For the ready-made
 * element, import `./vk-glitch-text.js` instead.
 *
 * @license MIT
 */

import { GlitchElement } from '../core/GlitchElement.js';

const TEMPLATE = document.createElement('template');

TEMPLATE.innerHTML = /* html */ `
  <span class="ghost" part="ghost ghost-a" aria-hidden="true"></span>
  <span class="ghost" part="ghost ghost-b" aria-hidden="true"></span>
  <slot></slot>
`;

const SHEET = new CSSStyleSheet();

SHEET.replaceSync(/* css */ `
  :host {
    position: relative;
    display: inline-block;
    /* Typography is inherited on purpose: the element must be typographically
       invisible until it fires. */
    font: inherit;
    color: inherit;
  }

  :host([hidden]) { display: none; }

  .ghost {
    position: absolute;
    inset: 0;
    pointer-events: none;
    user-select: none;
    opacity: 0;
    /* No white-space override: the ghosts must wrap exactly like the real
       text, or a multi-line headline renders them as one long misaligned
       line sticking out of the element. */
    text-shadow: none;
    /* Gradient text on the host (background-clip: text) sets
       -webkit-text-fill-color: transparent, which would be inherited here
       and hide the ghosts. Their fill always follows their own colour. */
    -webkit-text-fill-color: currentColor;
    mix-blend-mode: var(--glitch-blend-mode, screen);
    will-change: clip-path, transform;
  }

  /* Blend mode matters: over light-on-dark type the ghosts should read as a
     chroma fringe at the edges, not as opaque coloured slabs covering the
     word. "screen" keeps the glyphs legible throughout the burst. */
  [part~="ghost-a"] { color: var(--glitch-color-1, #00eaff); }
  [part~="ghost-b"] { color: var(--glitch-color-2, #ff00c8); }

  /* Visibility is a hard switch for the whole burst, never an animated value.
     Interpolating opacity inside the keyframes made the last interval linger
     at half strength under steps() easing — the ghosts read as washed out and
     the burst felt slower than it was. clip-path alone ends the burst. */
  .ghost.is-on { opacity: 1; }
`);

/**
 * CSS applies `animation-timing-function` to EVERY keyframe interval, while the
 * WAAPI `easing` timing option warps the animation's overall progress exactly
 * once. Passing steps() there collapsed the whole burst into two states, which
 * read as slow and weak. Per-keyframe easing restores the CSS semantics.
 */
const STEP = 'steps(2, end)';

/** Chroma ghost A: bands sweeping top-to-bottom, shifted left of centre. */
const KEYFRAMES_A = [
  { offset: 0, clipPath: 'inset(0 0 88% 0)', transform: 'translate(-11px, 1px)', easing: STEP },
  { offset: 0.18, clipPath: 'inset(22% 0 55% 0)', transform: 'translate(7px, -2px)', easing: STEP },
  { offset: 0.36, clipPath: 'inset(48% 0 34% 0)', transform: 'translate(-14px, 2px)', easing: STEP },
  { offset: 0.54, clipPath: 'inset(8% 0 74% 0)', transform: 'translate(9px, 1px)', easing: STEP },
  { offset: 0.72, clipPath: 'inset(66% 0 12% 0)', transform: 'translate(-5px, -1px)', easing: STEP },
  { offset: 1, clipPath: 'inset(0 0 100% 0)', transform: 'translate(0, 0)', easing: STEP },
];

/** Chroma ghost B: counter-phase, shifted right of centre. */
const KEYFRAMES_B = [
  { offset: 0, clipPath: 'inset(70% 0 8% 0)', transform: 'translate(12px, -1px)', easing: STEP },
  { offset: 0.22, clipPath: 'inset(34% 0 48% 0)', transform: 'translate(-10px, 2px)', easing: STEP },
  { offset: 0.44, clipPath: 'inset(80% 0 4% 0)', transform: 'translate(6px, -2px)', easing: STEP },
  { offset: 0.66, clipPath: 'inset(14% 0 70% 0)', transform: 'translate(-13px, 1px)', easing: STEP },
  { offset: 0.88, clipPath: 'inset(52% 0 30% 0)', transform: 'translate(8px, 0)', easing: STEP },
  { offset: 1, clipPath: 'inset(100% 0 0 0)', transform: 'translate(0, 0)', easing: STEP },
];

/** The visible text itself: a short mechanical stutter. */
const KEYFRAMES_HOST = [
  { offset: 0, transform: 'translate(0, 0)', easing: STEP },
  { offset: 0.2, transform: 'translate(-3px, 1px) skewX(-1.2deg)', easing: STEP },
  { offset: 0.45, transform: 'translate(4px, -1px) skewX(1.6deg)', easing: STEP },
  { offset: 0.7, transform: 'translate(-2px, 0) skewX(-0.6deg)', easing: STEP },
  { offset: 1, transform: 'translate(0, 0)', easing: STEP },
];

const TIMING = { easing: 'linear', fill: 'none' };

/**
 * An RGB-split "broken screen" text effect. Sits idle and typographically
 * invisible, then tears apart for a few hundred milliseconds every 7–10
 * seconds — by default together with every other glitch element of the page.
 *
 * @summary Periodic glitch burst on a run of text.
 *
 * @slot - The text to glitch. Mirrored into the ghost layers automatically.
 *
 * @attr {string} sync - Sync group (default "root": bursts with every other element of the page); "random": an own, independent timer.
 * @attr {"on" | "off"} auto - "off": never bursts on its own; `glitch()` still works.
 * @attr {boolean} paused - Temporarily no bursts (a running one is cancelled); the group keeps its rhythm.
 * @attr {number} min-gap - Lower bound of the idle gap, in milliseconds.
 * @attr {number} max-gap - Upper bound of the idle gap, in milliseconds.
 * @attr {number} min-duration - Lower bound of one burst, in milliseconds.
 * @attr {number} max-duration - Upper bound of one burst, in milliseconds.
 *
 * @fires {CustomEvent<{ duration: number }>} glitchstart - Dispatched when a burst starts. Bubbles and composed.
 * @fires {CustomEvent<{ duration: number }>} glitchend - Dispatched when a burst has ended or was cancelled. Bubbles and composed.
 *
 * @cssprop [--glitch-color-1=#00eaff] - Colour of the first chroma ghost.
 * @cssprop [--glitch-color-2=#ff00c8] - Colour of the second chroma ghost.
 * @cssprop [--glitch-blend-mode=screen] - Blend mode of both ghosts.
 *
 * @csspart ghost - Both chroma layers.
 * @csspart ghost-a - The first chroma layer.
 * @csspart ghost-b - The second chroma layer.
 */
export class GlitchText extends GlitchElement {
  /** @type {ShadowRoot} */
  #root;
  /** @type {HTMLElement} */
  #ghostA;
  /** @type {HTMLElement} */
  #ghostB;
  /** @type {HTMLSlotElement} */
  #slot;

  /** @type {Animation[]} */
  #animations = [];
  /** @type {MutationObserver | null} */
  #contentObserver = null;

  constructor() {
    super();

    this.#root = this.attachShadow({ mode: 'open' });
    this.#root.adoptedStyleSheets = [SHEET];
    this.#root.append(TEMPLATE.content.cloneNode(true));

    this.#ghostA = this.#root.querySelector('[part~="ghost-a"]');
    this.#ghostB = this.#root.querySelector('[part~="ghost-b"]');
    this.#slot = this.#root.querySelector('slot');

    // No bind() here: private methods are non-writable, so assigning to them
    // throws. The listener-facing members below are arrow-function fields
    // instead, which are already bound to the instance.
  }

  /* ------------------------------------------------------- subclass hooks -- */

  /**
   * Renders one burst as three GPU-composited animations: both chroma ghosts
   * plus a stutter on the text itself.
   *
   * @protected
   * @param {number} duration
   * @returns {Promise<void>}
   */
  async _burst(duration) {
    const timing = { ...TIMING, duration };

    this.#ghostA.classList.add('is-on');
    this.#ghostB.classList.add('is-on');

    this.#animations = [
      this.#ghostA.animate(KEYFRAMES_A, timing),
      this.#ghostB.animate(KEYFRAMES_B, timing),
      this.animate(KEYFRAMES_HOST, timing),
    ];

    const burst = this.#animations;

    // `finished` rejects with AbortError when a later burst cancels this one.
    await Promise.allSettled(burst.map((animation) => animation.finished));

    // Only the burst that is still current may switch the ghosts back off,
    // otherwise a superseded one would blank a running successor.
    if (this.#animations === burst) this.#hideGhosts();
  }

  /** @protected */
  _cancelBurst() {
    this.#cancelAnimations();
  }

  /** @protected */
  _connected() {
    this.#syncGhosts();

    this.#slot.addEventListener('slotchange', this.#syncGhosts);

    // Text can also change without a slotchange (e.g. `el.textContent = …`
    // replacing a single text node's data), so watch the light DOM as well.
    this.#contentObserver = new MutationObserver(this.#syncGhosts);
    this.#contentObserver.observe(this, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  }

  /** @protected */
  _disconnected() {
    this.#slot.removeEventListener('slotchange', this.#syncGhosts);
    this.#contentObserver?.disconnect();
    this.#contentObserver = null;
  }

  /* --------------------------------------------------------------- internals -- */

  /**
   * Mirrors the light-DOM text into every ghost layer.
   * Arrow-function field: it is used as an event listener, so it must stay
   * bound to the instance and be removable by identity.
   */
  #syncGhosts = () => {
    const text = this.#slot
      .assignedNodes({ flatten: true })
      .map((node) => node.textContent ?? '')
      .join('')
      .trim();

    this.#ghostA.textContent = text;
    this.#ghostB.textContent = text;
  };

  #hideGhosts() {
    this.#ghostA.classList.remove('is-on');
    this.#ghostB.classList.remove('is-on');
  }

  #cancelAnimations() {
    for (const animation of this.#animations) animation.cancel();
    this.#animations = [];
    this.#hideGhosts();
  }
}

export default GlitchText;
