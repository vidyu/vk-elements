/**
 * Side-effect module: registers <vk-fold> in the global registry and
 * `--fold-duration` as a non-inherited `<time>`, so a fold's duration never
 * leaks into the folds nested in it.
 *
 * Kept separate from the class so that importing Fold stays free of side
 * effects and remains tree-shakeable.
 *
 * @license MIT
 */

import { Fold, DEFAULT_DURATION } from './Fold.js';

// Guard against double registration when the module is loaded more than once
// (bundler duplication, hot reload, multiple micro-frontends on one page).
if (!customElements.get('vk-fold')) {
  try {
    CSS.registerProperty({
      name: '--fold-duration',
      syntax: '<time>',
      inherits: false,
      initialValue: `${DEFAULT_DURATION}ms`,
    });
  } catch {
    // Registered by the page already (e.g. an @property rule).
  }
  customElements.define('vk-fold', Fold);
}

export { Fold };
export default Fold;
