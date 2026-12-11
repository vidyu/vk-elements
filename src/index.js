/**
 * Barrel entry point: registers every element in the library.
 *
 * Import a single element's module directly
 * (`@dev-vidyu/elements/glitch-text`, `@dev-vidyu/elements/fold`) when you only need
 * one — this barrel pulls in all of them.
 *
 * @license MIT
 */

export { GlitchText } from './glitch-text/GlitchText.js';
export { Fold } from './fold/Fold.js';

import './glitch-text/vk-glitch-text.js';
import './fold/vk-fold.js';
