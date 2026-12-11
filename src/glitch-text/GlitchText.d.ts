import { GlitchElement } from '../core/GlitchElement.js';

export { GlitchOptions, GlitchEventDetail } from '../core/GlitchElement.js';

/**
 * An RGB-split "broken screen" text effect. Everything schedule-related lives
 * on {@link GlitchElement}; this class only renders the burst.
 */
export declare class GlitchText extends GlitchElement {}

export default GlitchText;
