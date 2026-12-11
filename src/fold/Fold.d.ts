/** What a hook (and the matching event's `detail`) gets. */
export interface FoldHookContext {
  /** False for an instant sequence or under `prefers-reduced-motion`: finish synchronously then. */
  animate: boolean;
  /** Aborted when a newer sequence supersedes this one: stop and leave the state as it is on screen. */
  signal: AbortSignal;
}

/** A lifecycle handler; a returned promise makes the sequence wait for it. */
export type FoldHook = (context: FoldHookContext) => void | Promise<void>;

/** Lifecycle event; `waitUntil` queues hook work in listener registration order. */
export interface FoldHookEvent extends CustomEvent<FoldHookContext> {
  /** Queue a hook or promise to be awaited before the next registered handler. */
  waitUntil(work: FoldHook | Promise<void>): void;
}

export interface FoldOptions {
  /** Default true. False opens or closes instantly (hooks included). */
  animate?: boolean;
}

/** Live media query for `prefers-reduced-motion: reduce`. */
export declare const REDUCED_MOTION: MediaQueryList;

/** Fallback when `--fold-duration` is absent or invalid, in milliseconds. */
export declare const DEFAULT_DURATION: number;

/** Reads a `<time>` custom property of `element` in milliseconds; `fallback` when absent or invalid. */
export declare function cssTime(element: Element, property: string, fallback: number): number;

/**
 * An animated, reversible disclosure (header + body). A sequence runs the matching
 * lifecycle event listeners and property hooks in registration order, then
 * the body animation; a newer sequence aborts the running one.
 */
export declare class Fold extends HTMLElement {
  beforeOpen: FoldHook | null;
  afterOpen: FoldHook | null;
  beforeClose: FoldHook | null;
  afterClose: FoldHook | null;

  /** First element child: the toggle `button[aria-controls]` (its `aria-expanded` kept in sync) and the heading. */
  readonly header: HTMLElement;
  /** Last element child: the part that folds; `hidden="until-found"` while closed. */
  readonly body: HTMLElement;
  /** The state the fold is in or heading to (last `open()`/`close()`/click). */
  readonly expanded: boolean;

  /** Resolves when the sequence has finished or was superseded. */
  open(options?: FoldOptions): Promise<void>;
  close(options?: FoldOptions): Promise<void>;
  /** Reverses the last sequence, like a click on the header. */
  toggle(options?: FoldOptions): Promise<void>;
}

export default Fold;
