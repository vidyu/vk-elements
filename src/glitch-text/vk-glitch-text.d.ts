import { GlitchText, GlitchEventDetail } from './GlitchText.js';

declare global {
  interface HTMLElementTagNameMap {
    'vk-glitch-text': GlitchText;
  }

  interface HTMLElementEventMap {
    glitchstart: CustomEvent<GlitchEventDetail>;
    glitchend: CustomEvent<GlitchEventDetail>;
  }
}

export { GlitchText };
export default GlitchText;
