/**
 * The Fold class — an animated, reversible disclosure (a header with a
 * toggle button, and a body) with async lifecycle hooks.
 *
 * This module exports the class ONLY and has no side effects. For the
 * ready-made element (and its `--fold-duration` property registration),
 * import `./vk-fold.js` instead.
 *
 * @license MIT
 */

export const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

/** Fallback when `--fold-duration` is absent or invalid, in milliseconds. */
export const DEFAULT_DURATION = 250;

/** The hooks, in the order a sequence runs them, by direction. */
const PHASES = {
  open: ['beforeOpen', 'afterOpen'],
  close: ['beforeClose', 'afterClose'],
};

/**
 * Reads a `<time>` custom property ("250ms", "0.25s") of `element`, in
 * milliseconds; `fallback` when absent or invalid.
 *
 * @param {Element} element
 * @param {string} property
 * @param {number} fallback
 * @returns {number}
 */
export function cssTime(element, property, fallback) {
  const raw = getComputedStyle(element).getPropertyValue(property).trim();
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value < 0) return fallback;
  if (raw.endsWith('ms')) return value;
  return raw.endsWith('s') ? value * 1000 : fallback;
}

const isThenable = (value) => typeof value?.then === 'function';

const SHEET = new CSSStyleSheet();

SHEET.replaceSync(/* css */ `
  :host { display: block; }
  :host([hidden]) { display: none; }
`);

/**
 * @typedef {{ animate: boolean, signal: AbortSignal }} FoldHookContext
 * @typedef {(context: FoldHookContext) => void | Promise<void>} FoldHook
 * @typedef {CustomEvent<FoldHookContext> & { waitUntil: (work: FoldHook | Promise<void>) => void }} FoldHookEvent
 */

/**
 * Two element children: the header (first) and the body (last). The header's
 * `button[aria-controls]` is the disclosure toggle (Enter/Space by being a
 * button); the fold keeps its `aria-expanded` in sync. A click anywhere in the
 * header toggles, except on links, which navigate. Headings stay real
 * elements in the header (the button inside the heading, APG disclosure, or
 * beside it when the heading holds links), so they keep their role and
 * Reader views see them. The body's height and opacity animate (clipped
 * vertically only, so content hanging out to the side stays visible). Only
 * the part on screen animates; the rest opens or closes at once, unseen. A
 * click mid-way reverses from the current height; a closing body gets
 * `hidden="until-found"` when its height reaches 0, so find in page still
 * reaches it. Markup starts open (no `hidden`): without the script, and in
 * Reader views, everything shows.
 *
 * A sequence (`open()`, `close()`, `toggle()`, a click) runs its lifecycle
 * handlers in registration order, then the body, then the after-handlers. A
 * property hook and `addEventListener` listeners share that order; listeners
 * can defer work with `event.waitUntil(hook)`. The hook gets `{ animate,
 * signal }`; a new sequence aborts the running one, so hooks must stop and
 * leave the on-screen state as-is. With `animate: false` (and under reduced
 * motion), handlers must finish synchronously so the whole sequence does too.
 * Revealed by the browser (find in page, fragment: `beforematch`), the fold
 * runs an instant `open()` so its hooks still restore their state.
 *
 * @attr {boolean} open - Reflects the body: set while open or opening,
 *   removed while closing or closed. For styling (e.g. a disclosure marker).
 *   The toggle's `aria-expanded` follows it.
 *
 * @cssprop --fold-duration - Length of the body animation (`<time>`, default 250ms).
 *
 * @fires {FoldHookEvent} beforeopen - Before the body opens (runs `beforeOpen`). Bubbles, composed.
 * @fires {FoldHookEvent} afteropen - After the body has opened (runs `afterOpen`). Bubbles, composed.
 * @fires {FoldHookEvent} beforeclose - Before the body closes (runs `beforeClose`). Bubbles, composed.
 * @fires {FoldHookEvent} afterclose - After the body has closed (runs `afterClose`). Bubbles, composed.
 */
export class Fold extends HTMLElement {
  /** @type {Map<string, { hook: FoldHook, listener: (event: FoldHookEvent) => void }>} */
  #hooks = new Map();

  get beforeOpen() { return this.#getHook('beforeopen'); }
  set beforeOpen(hook) { this.#setHook('beforeopen', hook); }
  get afterOpen() { return this.#getHook('afteropen'); }
  set afterOpen(hook) { this.#setHook('afteropen', hook); }
  get beforeClose() { return this.#getHook('beforeclose'); }
  set beforeClose(hook) { this.#setHook('beforeclose', hook); }
  get afterClose() { return this.#getHook('afterclose'); }
  set afterClose(hook) { this.#setHook('afterclose', hook); }
  /** Direction of the last sequence (what a click toggles away from). */
  #target = true;

  /** @type {AbortController | null} */
  #run = null;

  /** @type {Animation | null} The body's running height/opacity animation. */
  #animation = null;

  /** Direction of `#animation`. */
  #opening = false;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>';
    this.shadowRoot.adoptedStyleSheets = [SHEET];
  }

  /* ---------------------------------------------------------------- API -- */

  /** The header: first element child, holding the toggle button and the heading. */
  get header() {
    return this.firstElementChild;
  }

  /** The body: last element child, the part that folds. */
  get body() {
    return this.lastElementChild;
  }

  /** True after `open()` (or a click opening it), false after `close()`: the state it is in or heading to. */
  get expanded() {
    return this.#target;
  }

  /**
   * @param {{ animate?: boolean }} [options]
   * @returns {Promise<void>} Resolves when the sequence has finished or was superseded.
   */
  open(options) {
    return this.#sequence(true, options);
  }

  /**
   * @param {{ animate?: boolean }} [options]
   * @returns {Promise<void>}
   */
  close(options) {
    return this.#sequence(false, options);
  }

  /**
   * Reverses the last sequence (a click does the same).
   *
   * @param {{ animate?: boolean }} [options]
   * @returns {Promise<void>}
   */
  toggle(options) {
    return this.#sequence(!this.#target, options);
  }

  /* ------------------------------------------------------------ lifecycle -- */

  connectedCallback() {
    this.#target = !this.body.hasAttribute('hidden');
    this.#reflect(this.#target);
    this.addEventListener('click', this.#handleClick);
    this.addEventListener('beforematch', this.#handleMatch);
  }

  disconnectedCallback() {
    this.#run?.abort();
    this.#run = null;
    this.removeEventListener('click', this.#handleClick);
    this.removeEventListener('beforematch', this.#handleMatch);
  }

  /* --------------------------------------------------------------- internals -- */

  #handleClick = (event) => {
    if (!this.header.contains(event.target) || event.target.closest('a')) return;
    void this.toggle();
  };

  /** The browser is about to reveal the closed body (find in page, fragment). */
  #handleMatch = (event) => {
    if (event.target === this.body) void this.open({ animate: false });
  };

  /** `open` attribute and the toggle's `aria-expanded`. @param {boolean} open */
  #reflect(open) {
    this.toggleAttribute('open', open);
    this.header.querySelector('button[aria-controls]')?.setAttribute('aria-expanded', String(open));
  }

  /** Shows the body, or hides it until found. @param {boolean} open */
  #show(open) {
    if (open) this.body.removeAttribute('hidden');
    else this.body.setAttribute('hidden', 'until-found');
  }

  /** @param {'beforeopen' | 'afteropen' | 'beforeclose' | 'afterclose'} name */
  #getHook(name) {
    return this.#hooks.get(name)?.hook ?? null;
  }

  /** @param {'beforeopen' | 'afteropen' | 'beforeclose' | 'afterclose'} name @param {FoldHook | null} hook */
  #setHook(name, hook) {
    const current = this.#hooks.get(name);
    if (current) this.removeEventListener(name, current.listener);
    if (!hook) {
      this.#hooks.delete(name);
      return;
    }
    // Only this fold's own sequence, not a nested fold's bubbling event.
    const listener = (event) => {
      if (event.target !== this) return;
      event.waitUntil(() => hook.call(this, event.detail));
    };
    this.#hooks.set(name, { hook, listener });
    this.addEventListener(name, listener);
  }

  /**
   * Runs the hooks and the body animation in order, synchronously as long as
   * no step returns a promise.
   *
   * @param {boolean} open
   * @param {{ animate?: boolean }} [options]
   * @returns {Promise<void>}
   */
  #sequence(open, { animate = true } = {}) {
    this.#run?.abort();
    const run = new AbortController();
    this.#run = run;
    this.#target = open;
    const context = { animate: animate && !REDUCED_MOTION.matches, signal: run.signal };
    const [before, after] = PHASES[open ? 'open' : 'close'];
    const steps = [
      () => this.#hook(before, context),
      () => this.#animateBody(open, context.animate),
      () => this.#hook(after, context),
    ];
    const next = (index) => {
      for (let i = index; i < steps.length; i++) {
        if (run.signal.aborted) return undefined;
        const result = steps[i]();
        if (isThenable(result)) return result.then(() => next(i + 1));
      }
      if (this.#run === run) this.#run = null;
      return undefined;
    };
    // A superseded sequence ends quietly: its hooks and the cancelled body
    // animation may reject once aborted.
    return Promise.resolve(next(0)).catch((error) => {
      if (!run.signal.aborted) throw error;
    });
  }

  /**
   * @param {'beforeOpen' | 'afterOpen' | 'beforeClose' | 'afterClose'} name The hook, dispatched as its lowercase event.
   * @param {FoldHookContext} context
   */
  #hook(name, context) {
    /** @type {(FoldHook | Promise<void>)[]} */
    const work = [];
    let dispatching = true;
    const event = new CustomEvent(name.toLowerCase(), { bubbles: true, composed: true, detail: context });
    Object.defineProperty(event, 'waitUntil', {
      value: (step) => {
        if (!dispatching) throw new DOMException('waitUntil() must be called during event dispatch.', 'InvalidStateError');
        work.push(step);
      },
    });
    this.dispatchEvent(event);
    dispatching = false;
    const next = (index) => {
      for (let i = index; i < work.length; i++) {
        if (context.signal.aborted) return undefined;
        const step = work[i];
        const result = typeof step === 'function' ? step(context) : step;
        if (isThenable(result)) return result.then(() => next(i + 1));
      }
      return undefined;
    };
    return next(0);
  }

  /**
   * The body's height and opacity, from where they are now.
   *
   * @param {boolean} open
   * @param {boolean} animate
   * @returns {Promise<void> | undefined}
   */
  #animateBody(open, animate) {
    const body = this.body;
    const shown = !body.hasAttribute('hidden');
    if (this.#animation) {
      // Already heading there: let it run.
      if (animate && this.#opening === open) return this.#animation.finished.then(() => undefined);
    } else if (shown === open) {
      this.#reflect(open);
      return undefined;
    }
    const from = shown ? body.getBoundingClientRect().height : 0;
    const fromOpacity = shown ? getComputedStyle(body).opacity : 0;
    this.#animation?.cancel();
    this.#animation = null;
    body.style.overflowY = '';
    this.#reflect(open);
    this.#show(true);
    if (!animate) {
      this.#show(open);
      return undefined;
    }
    // Only the part on screen animates: below the viewport the rest opens or
    // closes unseen, so a tall body still visibly folds instead of fading.
    const visible = Math.max(0, innerHeight - body.getBoundingClientRect().top);
    const start = Math.min(from, visible);
    const end = Math.min(open ? body.getBoundingClientRect().height : 0, visible);
    if (start === end) {
      this.#show(open);
      return undefined;
    }
    body.style.overflowY = 'clip';
    const animation = body.animate([
      { height: `${start}px`, opacity: fromOpacity },
      { height: `${end}px`, opacity: open ? 1 : 0 },
    ], { duration: cssTime(this, '--fold-duration', DEFAULT_DURATION), easing: 'ease' });
    this.#animation = animation;
    this.#opening = open;
    return animation.finished.then(() => {
      this.#animation = null;
      body.style.overflowY = '';
      this.#show(open);
    });
  }
}

export default Fold;
