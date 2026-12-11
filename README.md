# @vidyu/elements

A small library of dependency-free custom elements. No build step, no runtime
dependencies; every element works in plain HTML as well as React, Vue, Svelte
or Astro.

## Elements

| Tag | Description |
| --- | --- |
| `<vk-glitch-text>` | An RGB-split "broken screen" text effect that fires every 7–10 seconds |

---

# `<vk-glitch-text>`

The element sits idle and looks exactly like its surrounding text, then tears
apart for a few hundred milliseconds every 7–10 seconds.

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

## Installation

```sh
npm i github:<user>/vk-elements
```

Or copy `src/` into the project.

## Entry points

The tag name is prefixed (`vk-`) because the custom element registry is global
and a name can only be claimed once per page.

```js
import '@vidyu/elements';                       // registers every element
import '@vidyu/elements/glitch-text';           // registers just this one
import { GlitchText } from '@vidyu/elements/glitch-text/class';  // class only, no side effects
```

The third form registers nothing, so a project that already owns the tag name
can claim its own:

```js
customElements.define('acme-glitch', class extends GlitchText {});
```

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

## Custom Elements Manifest

`custom-elements.json` is generated from the JSDoc annotations and ships with
the package. Editors pick it up for attribute and event autocomplete.

```sh
npm run analyze   # regenerate after changing the public API
```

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

## Demo

```sh
npm run demo   # http://localhost:8080/demo/
```

## License

MIT
