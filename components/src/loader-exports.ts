// The page-wide settings and helpers every loader exports beside its own functions: loader.js,
// loader-full.js, loader-lazy.js and loader-lazy-full.js.
export {
  setPeacockStrings,
  defaultStrings,
} from '@/__internal/i18n/strings.js';
export type { PeacockStrings } from '@/__internal/i18n/strings.js';
export {
  setPeacockAi,
  peacockAi,
  onPeacockAiChange,
  isAiAvailable,
} from '@/__internal/ai/config.js';
export { readStream } from '@/__internal/ai/stream.js';
export { generativeViewSchema } from '@/generative-view/schema.js';
export type {
  PeacockAiConfig,
  PeacockAiProvider,
} from '@/__internal/ai/types.js';
