import type { ThemedToken } from '@pierre/highlights';
import { peacockTheme } from './highlighter-theme.js';

export type { ThemedToken };

/** Runs a loader once and returns the same promise on every later call. */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= load();
    return promise;
  };
}

// Module-level loaders – Rollup splits each import() specifier into a separate chunk.
// Caching prevents parallel loads when multiple instances initialise at the same time.
const loadHighlights = once(() => import('@pierre/highlights'));

/** Tokenizes code with the Peacock token theme. Throws for unknown languages. */
export async function tokenize(
  code: string,
  language: string,
): Promise<ThemedToken[][]> {
  const { codeToTokens, isSupportedLanguage } = await loadHighlights();
  if (!isSupportedLanguage(language))
    throw new Error(`Unknown language ${language}`);
  const result = codeToTokens(code, {
    lang: language,
    theme: peacockTheme,
  });
  // Plain text inherits the block color, so variants can recolor it.
  return result.tokens.map(line =>
    line.map(token =>
      token.color === result.fg ? { ...token, color: undefined } : token,
    ),
  );
}

// Font style bit flags (the same values Shiki uses).
export const FONT_ITALIC = 1;
export const FONT_BOLD = 2;
export const FONT_UNDERLINE = 4;
export const FONT_STRIKETHROUGH = 8;

/** Whether a font style value has the given flag. */
export const hasFontFlag = (fontStyle: number, flag: number) =>
  fontStyle > 0 && Math.floor(fontStyle / flag) % 2 === 1;

