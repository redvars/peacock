import type { Theme } from '@pierre/highlights';
import { TOKEN_DEFAULTS } from './token-colors.js';

/**
 * The Peacock syntax theme for `@pierre/highlights`. It is a palette theme: each scope maps to
 * the name of a CSS variable (`--code-highlighter-<name>`), and the variable falls back to a
 * Peacock color role (see token-colors.ts). Light, dark and custom themes follow the color
 * roles, and overriding one variable restyles every code block and the code editor.
 *
 * Scopes inherit from their parent (`keyword.control` uses `keyword`), so only the roots and
 * the exceptions are listed.
 */
export const peacockTheme: Theme = {
  name: 'peacock',
  appearance: 'dark',
  cssVariables: { prefix: '--code-highlighter-', defaults: TOKEN_DEFAULTS },
  style: {
    'editor.foreground': 'foreground',
    'editor.background': 'background',
    'terminal.ansi.black': 'ansi-black',
    'terminal.ansi.red': 'ansi-red',
    'terminal.ansi.green': 'ansi-green',
    'terminal.ansi.yellow': 'ansi-yellow',
    'terminal.ansi.blue': 'ansi-blue',
    'terminal.ansi.magenta': 'ansi-magenta',
    'terminal.ansi.cyan': 'ansi-cyan',
    'terminal.ansi.white': 'ansi-white',
    'terminal.ansi.bright_black': 'ansi-bright-black',
    'terminal.ansi.bright_red': 'ansi-bright-red',
    'terminal.ansi.bright_green': 'ansi-bright-green',
    'terminal.ansi.bright_yellow': 'ansi-bright-yellow',
    'terminal.ansi.bright_blue': 'ansi-bright-blue',
    'terminal.ansi.bright_magenta': 'ansi-bright-magenta',
    'terminal.ansi.bright_cyan': 'ansi-bright-cyan',
    'terminal.ansi.bright_white': 'ansi-bright-white',
    syntax: {
      attribute: { color: 'token-constant' },
      boolean: { color: 'token-constant' },
      comment: { color: 'token-comment' },
      constant: { color: 'token-constant' },
      constructor: { color: 'token-function' },
      'diff.minus': { color: 'token-deleted' },
      'diff.plus': { color: 'token-inserted' },
      embedded: { color: 'foreground' },
      emphasis: { color: 'foreground', font_style: 'italic' },
      'emphasis.strong': { color: 'foreground', font_weight: 700 },
      enum: { color: 'token-constant' },
      function: { color: 'token-function' },
      keyword: { color: 'token-keyword' },
      'keyword.jsdoc': { color: 'token-comment' },
      label: { color: 'token-constant' },
      link_text: { color: 'token-link' },
      link_uri: { color: 'token-link' },
      'markup.strikethrough': { color: 'foreground' },
      namespace: { color: 'foreground' },
      number: { color: 'token-constant' },
      operator: { color: 'token-punctuation' },
      predictive: { color: 'foreground' },
      preproc: { color: 'token-keyword' },
      primary: { color: 'foreground' },
      property: { color: 'foreground' },
      punctuation: { color: 'token-punctuation' },
      'punctuation.special': { color: 'token-punctuation' },
      selector: { color: 'token-function' },
      string: { color: 'token-string' },
      'string.escape': { color: 'token-string-expression' },
      'string.regex': { color: 'token-string-expression' },
      'string.special': { color: 'token-string-expression' },
      tag: { color: 'token-keyword' },
      'tag.component.jsx': { color: 'token-function' },
      'text.jsx': { color: 'foreground' },
      'text.literal': { color: 'token-string' },
      title: { color: 'token-keyword', font_weight: 700 },
      type: { color: 'token-constant' },
      'type.jsdoc': { color: 'token-comment' },
      variable: { color: 'foreground' },
      'variable.jsdoc': { color: 'token-comment' },
      'variable.parameter': { color: 'token-parameter' },
      variant: { color: 'token-constant' },
    },
  },
};
