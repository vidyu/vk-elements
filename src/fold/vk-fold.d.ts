import { Fold } from './Fold.js';
import type { FoldHookEvent } from './Fold.js';

declare global {
  interface HTMLElementTagNameMap {
    'vk-fold': Fold;
  }

  interface HTMLElementEventMap {
    beforeopen: FoldHookEvent;
    afteropen: FoldHookEvent;
    beforeclose: FoldHookEvent;
    afterclose: FoldHookEvent;
  }
}

export { Fold };
export default Fold;
