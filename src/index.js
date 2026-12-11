/**
 * Barrel entry point: registers every element in the library.
 *
 * Import a single element's module directly
 * (`@vidyu/elements/glitch-text`) when you only need one — this barrel
 * pulls in all of them.
 *
 * @license MIT
 */

export { GlitchText } from './glitch-text/GlitchText.js';

import './glitch-text/vk-glitch-text.js';
