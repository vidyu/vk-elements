# @dev-vidyu/elements

A small library of dependency-free custom elements. No build step, no runtime
dependencies; every element works in plain HTML as well as React, Vue, Svelte
or Astro.

## Elements

| Tag | Description |
| --- | --- |
| `<vk-glitch-text>` | An RGB-split "broken screen" text effect; by default all glitch elements of a page burst together every 7–10 seconds |
| `<vk-fold>` | An animated, accessible disclosure (heading + body) with async lifecycle hooks |

## Installation

```sh
npm i @dev-vidyu/elements
```

Or copy `src/` into the project: the sources are plain ES modules.

## Usage

Without a bundler, load a module file with `<script type="module">`:

```html
<!-- every element -->
<script type="module" src="/node_modules/@dev-vidyu/elements/src/index.js"></script>

<!-- or just one -->
<script type="module" src="/node_modules/@dev-vidyu/elements/src/fold/vk-fold.js"></script>
```

With a bundler, import by package path:

```js
import '@dev-vidyu/elements';                                       // registers every element
import '@dev-vidyu/elements/glitch-text';                           // registers <vk-glitch-text>
import '@dev-vidyu/elements/fold';                                  // registers <vk-fold>
import { GlitchText } from '@dev-vidyu/elements/glitch-text/class'; // class only, no side effects
import { Fold } from '@dev-vidyu/elements/fold/class';              // class only, no side effects
```

The tag names are prefixed (`vk-`) because the custom element registry is
global and a name can only be claimed once per page. The class-only entry
points register nothing, so a project that already owns a tag name can claim
its own:

```js
customElements.define('acme-glitch', class extends GlitchText {});
```

---

# `<vk-glitch-text>`

The element sits idle and looks exactly like its surrounding text, then tears
apart for a few hundred milliseconds. By default it bursts every 7–10 seconds
(`min-gap`/`max-gap`), together with every other glitch element of the page
(one shared timer per [sync group](#sync-groups)).

```html
<script type="module" src="src/glitch-text/vk-glitch-text.js"></script>

<h1>Das Problem heißt '<vk-glitch-text>Big Tech</vk-glitch-text>'</h1>

<p>Eine Handvoll Tech-<vk-glitch-text>Giganten</vk-glitch-text> kontrolliert …</p>
```

## Why a custom element

- **Shadow DOM** — the internal styles cannot collide with the host project, and
  the host project cannot accidentally restyle the internals.
- **No `data-text` duplication** — the ghost layers mirror the light-DOM text
  automatically, so the effect can never desync from the visible content.
- **Typographically invisible** — `font` and `color` are inherited, so the same
  markup drops into a display headline and into body copy unchanged.

## Attributes

| Attribute      | Default | Description                                                         |
| -------------- | ------- | ------------------------------------------------------------------- |
| `sync`         | `root`  | Sync group; `random`: an own, independent timer (see below)         |
| `auto`         | `on`    | `off`: never bursts on its own; `glitch()` still works              |
| `paused`       | —       | Temporarily no bursts (a running one is cancelled, `glitch()` is ignored); the group keeps its rhythm |
| `min-gap`      | `7000`  | Lower bound of the idle gap, in milliseconds                        |
| `max-gap`      | `10000` | Upper bound of the idle gap, in milliseconds                        |
| `min-duration` | `260`   | Lower bound of one burst, in milliseconds                           |
| `max-duration` | `520`   | Upper bound of one burst, in milliseconds                           |

Invalid or negative values fall back to the default rather than wedging the
scheduler.

## Sync groups

Every glitch element belongs to a sync group. All members of a group share one
timer: at each tick every member that may run (connected, `auto` on, not
`paused`, on screen, tab visible, no reduced motion) bursts at the same moment
with the same burst length. Gaps and lengths come from the group's first
member. A group exists while it has members.

- No `sync` attribute: group `root`, so **by default every glitch element of
  the page bursts together**. (Before sync groups each element ran its own
  timer; `sync="random"` restores that.)
- `sync="<name>"`: a separate group with its own rhythm.
- `sync="random"`: an own, independent random timer for this element.

```html
<!-- headline and subtitle glitch together (group "root") -->
<h1><vk-glitch-text>Big Tech</vk-glitch-text></h1>
<p><vk-glitch-text>Giganten</vk-glitch-text></p>

<!-- a second rhythm for the footer -->
<footer><vk-glitch-text sync="footer">404</vk-glitch-text></footer>

<!-- on its own, like broken hardware -->
<vk-glitch-text sync="random">signal lost</vk-glitch-text>

<!-- only when code asks -->
<vk-glitch-text auto="off" id="manual">click me</vk-glitch-text>
```

`paused` is per element: pause one while it moves or is covered, the rest of
its group keeps bursting on the same rhythm.

## CSS custom properties

| Property              | Default   | Description                |
| --------------------- | --------- | -------------------------- |
| `--glitch-color-1`    | `#00eaff` | Colour of the first ghost  |
| `--glitch-color-2`    | `#ff00c8` | Colour of the second ghost |
| `--glitch-blend-mode` | `screen`  | Blend mode of both ghosts  |

```css
.article vk-glitch-text {
  --glitch-color-1: #7dfcff;
  --glitch-color-2: #ff6ad5;
}
```

Both layers are also reachable via `::part(ghost)`, `::part(ghost-a)` and
`::part(ghost-b)`.

## JavaScript API

```js
const element = document.querySelector('vk-glitch-text');

await element.glitch();              // fire once, resolve when finished
await element.glitch({ duration: 800 });

element.auto = 'off';                // no more bursts on its own
element.paused = true;               // temporarily silent, group keeps its rhythm
element.sync = 'footer';             // move to another group
element.minGap = 3000;               // reflected to the attribute

element.nextBurstIn;                 // ms until its next burst, or null when it would not fire

element.addEventListener('glitchstart', (event) => {
  console.log(event.detail.duration);
});
element.addEventListener('glitchend', () => {});
```

`glitchstart` and `glitchend` (also after a cancelled burst) bubble and are
`composed`, so they can be caught on `document`.

## Accessibility and performance

- Both ghost layers are `aria-hidden` and `user-select: none`. Screen readers
  and clipboard see exactly one copy of the text.
- `prefers-reduced-motion: reduce` disables the effect entirely — including
  explicit `glitch()` calls — and is re-evaluated when the preference changes.
- An `IntersectionObserver` skips the element while it is off screen or not
  rendered (e.g. `display: none`); nothing fires while the tab is in the
  background.
- Animations use the Web Animations API. Note that `easing` is set per keyframe,
  not in the timing options: the timing option warps overall progress once,
  which would collapse a stepped burst into two states.
- Every timer, observer and listener is torn down in `disconnectedCallback`.
- Gradient text on the host (`background-clip: text` with a transparent
  `-webkit-text-fill-color`) is supported: the ghosts keep their own colour.
  In Chromium the gradient text itself may vanish for the length of a burst,
  because the animated layers break the text clip; only the ghosts show then.

---

# `<vk-fold>`

An animated, reversible disclosure: a header with a toggle button and a body
that folds away. Built on a real `<button>` inside or beside a real heading
(the [APG disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)),
not on `<details>`/`<summary>`: Reader views (Safari, Firefox) drop a
summary's heading and show a closed "Details" instead of the content.

```html
<script type="module" src="src/fold/vk-fold.js"></script>

<vk-fold>
  <header>
    <h2>
      <button type="button" aria-expanded="true" aria-controls="about-body">About</button>
    </h2>
  </header>
  <div id="about-body">
    <p>Everything that folds away.</p>
  </div>
</vk-fold>
```

## Markup

- Two element children: the **header** (first) and the **body** (last). The
  body's `id` is the toggle's `aria-controls`.
- The toggle is the header's `button[aria-controls]`. Prefer it **inside the
  heading**, wrapping the heading text: heading and button are announced once,
  and the button is named by the text.
- A button must not contain links, so when the heading holds **links**, put
  the button beside the heading instead, with a neutral `aria-label` (the
  state comes from `aria-expanded` alone) and `aria-describedby` pointing at
  the heading:

  ```html
  <vk-fold>
    <header>
      <button type="button" aria-expanded="true" aria-controls="acme-body"
              aria-label="Show details" aria-describedby="acme">▸</button>
      <h3 id="acme"><a href="https://example.com">Acme Inc.</a>, 2020–2024</h3>
    </header>
    <div id="acme-body">…</div>
  </vk-fold>
  ```

- Use `<header>` rather than a bare `<div>` for the header: Readability-based
  Reader views drop a `<div>` whose only text sits in a heading.
- A click anywhere in the header toggles, except on links, which navigate.
  Enter and Space work because the toggle is a button.
- Ship the markup **open** (no `hidden` on the body, `aria-expanded="true"`):
  without JavaScript and in Reader views everything shows. To start closed,
  call `fold.close({ animate: false })`, or put `hidden="until-found"` on the
  body (the element reads its initial state from it).
- Folds nest: a body may contain further `<vk-fold>`s.

## Behaviour

- The body's height and opacity animate, clipped vertically only, so content
  hanging out to the side stays visible. Only the part on screen animates; the
  rest opens or closes at once, unseen, so a tall body still visibly folds.
- A click mid-way reverses from the current height.
- A closed body gets `hidden="until-found"`: find in page and fragment
  navigation still reach it, fire `beforematch`, and the fold opens instantly.
  Browsers without `until-found` treat it as plain `hidden`.
- The fold keeps the toggle's `aria-expanded` and its own `open` attribute in
  sync.
- `prefers-reduced-motion: reduce`: no animation; every sequence runs as if
  `animate: false`.

## Attributes

| Attribute | Description |
| --------- | ----------- |
| `open`    | Set by the element while open or opening, removed while closing or closed. For styling only (e.g. a disclosure marker); change the state with `open()`/`close()`. |

```css
vk-fold[open] > header .marker { rotate: 90deg; }
```

## JavaScript API

| Member | Description |
| ------ | ----------- |
| `open({ animate })` | Opens; resolves when the sequence has finished or was superseded. `animate` defaults to `true`. |
| `close({ animate })` | Closes; same contract. |
| `toggle({ animate })` | Reverses the last sequence, like a click on the header. |
| `expanded` | The state the fold is in or heading to (read-only). |
| `header`, `body` | The first and last element child (read-only). |
| `beforeOpen`, `afterOpen`, `beforeClose`, `afterClose` | Lifecycle hooks, `null` by default (see below). |

```js
const fold = document.querySelector('vk-fold');

await fold.close();                   // animated
fold.open({ animate: false });        // instant
fold.expanded;                        // true
```

## Lifecycle hooks and events

A sequence (`open()`, `close()`, `toggle()`, a click) runs, in order:

1. `beforeopen` / `beforeclose`
2. the body animation
3. `afteropen` / `afterclose`

Each step is a `CustomEvent` (bubbles, composed) whose `detail` is
`{ animate, signal }`. Listeners queue work with `event.waitUntil(work)` during
dispatch; `work` is a promise or a function that receives the same context and
may return a promise. Queued work runs in listener registration order, and the
sequence waits for it before the next step. The hook properties
(`fold.beforeClose = (context) => …`) are listeners too and share that order;
they only see the fold's own events, while `addEventListener` listeners also
see events bubbling up from nested folds (check `event.target`).

```js
fold.addEventListener('beforeclose', (event) => {
  if (event.target !== fold) return;  // a nested fold's event
  event.waitUntil(async ({ animate, signal }) => {
    if (!animate) return;             // instant: finish synchronously
    await someAnimation.finished;     // stop when `signal` aborts
  });
});

fold.afterOpen = ({ animate }) => console.log('open', { animate });
```

- A newer sequence aborts the running one (`signal`): stop and leave the state
  as it is on screen; the next sequence continues from there.
- With `animate: false` (and under reduced motion) handlers must finish
  synchronously, so the whole sequence does too.
- `waitUntil()` outside the dispatch throws an `InvalidStateError`.
- A fold revealed by the browser (find in page, fragment) runs an instant
  `open()`, so hooks still restore their state.

## CSS custom properties

| Property          | Default | Description                         |
| ----------------- | ------- | ----------------------------------- |
| `--fold-duration` | `250ms` | Length of the body animation (`<time>`) |

`vk-fold.js` registers `--fold-duration` as a non-inherited `<time>`, so a
fold's duration never leaks into the folds nested in it. With the class-only
entry point, register it yourself (`@property`) if you need that.

`Fold.js` also exports `cssTime(element, property, fallback)`, which reads a
`<time>` custom property in milliseconds, and `DEFAULT_DURATION`.

---

# Development

## Custom Elements Manifest

`custom-elements.json` is generated from the JSDoc annotations and ships with
the package. Editors pick it up for attribute and event autocomplete.

```sh
npm run analyze   # regenerate after changing the public API
```

## Demo

```sh
npm run demo   # http://localhost:8080/demo/
```

Any static server works. Opening `demo/index.html` straight from disk does not:
Chromium and WebKit refuse to load module scripts from `file://` URLs.

# License

MIT
