/**
 * Side-effect module: registers <vk-glitch-text> in the global registry.
 *
 * Kept separate from the class so that importing GlitchText stays free of
 * side effects and remains tree-shakeable.
 *
 * @license MIT
 */

import { GlitchText } from './GlitchText.js';

// Guard against double registration when the module is loaded more than once
// (bundler duplication, hot reload, multiple micro-frontends on one page).
if (!customElements.get('vk-glitch-text')) {
  customElements.define('vk-glitch-text', GlitchText);
}

export { GlitchText };
export default GlitchText;
