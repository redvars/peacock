import { reducedMotionCss } from './motion.mjs';

// Dark tokens also apply when the OS asks for dark, unless the page opts out
// with data-theme='light'. That makes "follow the system" work without JS.
const SYSTEM_DARK_QUERY = '@media (prefers-color-scheme: dark)';

/**
 * Selector the dark tokens are declared on inside SYSTEM_DARK_QUERY.
 *
 * @param {string} [scope]
 */
export function systemDarkSelector(scope = ':root') {
  return `${scope}:not([data-theme='light'])`;
}

/**
 * Options for @terrazzo/plugin-css. Run with finishCss() over the output.
 *
 * @param {{ scope?: string }} [options] Selector to declare the tokens on
 *   instead of `:root`, e.g. a preview container.
 */
export function cssOptions({ scope } = {}) {
  const base = scope ?? ':root';
  return {
    filename: 'tokens.css',
    legacyHex: true,
    baseScheme: 'light dark',
    ...(scope ? { baseSelector: base } : {}),
    modeSelectors: [
      {
        mode: 'dark',
        selectors: [
          SYSTEM_DARK_QUERY,
          scope ? `${base}[data-theme='dark']` : "[data-theme='dark']",
        ],
      },
    ],
  };
}

/**
 * Appends the reduced-motion overrides. plugin-css always nests a bare `:root {` inside a media-query mode
 * selector. Narrows it to systemDarkSelector(scope).
 *
 * @param {string} css plugin-css output
 * @param {{ scope?: string }} [options]
 * @returns {string}
 */
export function finishCss(css, { scope, highContrast = [] } = {}) {
  return (
    css.replace(
      `${SYSTEM_DARK_QUERY} {\n  :root {`,
      `${SYSTEM_DARK_QUERY} {\n  ${systemDarkSelector(scope)} {`,
    ) +
    contrastCss(scope ?? ':root', highContrast) +
    reducedMotionCss(scope ?? ':root')
  );
}

const CONTRAST_QUERY = '@media (prefers-contrast: more)';
const kebab = name => name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

/**
 * High-contrast color roles. They apply when the OS asks for more contrast
 * (unless the page sets data-contrast='standard'), or when the page sets
 * data-contrast='high' (on any element, for tokens declared on :root). Dark rules come after light ones with the same
 * specificity, so they win whenever the dark theme is active.
 *
 * @param {string} scope
 * @param {[string, string, number, number][]} roles [role, palette, light, dark]
 * @param {{ anyElement?: boolean }} [options]
 * @returns {string}
 */
export function contrastCss(scope, roles, { anyElement = scope === ':root' } = {}) {
  if (roles.length === 0) return '';
  const declarations = (isDark, indent) =>
    roles
      .map(([role, palette, light, dark]) => {
        const tone = isDark ? dark : light;
        return `${indent}--color-${kebab(role)}: var(--color-${kebab(palette)}-${tone});`;
      })
      .join('\n');
  const rule = (selector, isDark) => `${selector} {\n${declarations(isDark, '  ')}\n}\n`;
  const nested = (query, selector, isDark) =>
    `${query} {\n  ${selector} {\n${declarations(isDark, '    ')}\n  }\n}\n`;

  const followsOs = `${scope}:not([data-contrast='standard'])`;
  // Like data-theme, data-contrast='high' works on any element when the tokens live on :root.
  const forced = anyElement ? "[data-contrast='high']" : `${scope}[data-contrast='high']`;
  return `\n${[
    nested(CONTRAST_QUERY, `${followsOs}:not([data-theme='dark'])`, false),
    rule(`${forced}:not([data-theme='dark'])`, false),
    nested(CONTRAST_QUERY, `${scope}[data-theme='dark']:not([data-contrast='standard'])`, true),
    nested(`${CONTRAST_QUERY} and (prefers-color-scheme: dark)`, `${followsOs}:not([data-theme='light'])`, true),
    rule(`${forced}[data-theme='dark']`, true),
    nested(SYSTEM_DARK_QUERY, `${forced}:not([data-theme='light'])`, true),
  ].join('\n')}`;
}
