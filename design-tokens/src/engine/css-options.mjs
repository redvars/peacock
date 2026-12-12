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
  const base = scope ?? ':root';
  const narrowed = css.replace(
    `${SYSTEM_DARK_QUERY} {\n  :root {`,
    `${SYSTEM_DARK_QUERY} {\n  ${systemDarkSelector(scope)} {`,
  );
  return (
    lightDarkCss(narrowed, scope) +
    contrastCss(base, highContrast) +
    reducedMotionCss(base)
  );
}

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reads `--name: value;` lines into a Map. */
function declarationsOf(body) {
  const map = new Map();
  for (const match of body.matchAll(/^\s*(--[\w-]+):\s*(.+?);\s*$/gm)) map.set(match[1], match[2]);
  return map;
}

/**
 * Folds the dark mode into the light declarations with `light-dark()`: every color role that has a
 * dark value becomes `light-dark(light, dark)` in the base block, and the two dark blocks (system
 * and `data-theme='dark'`) go away. Which half applies follows the element's `color-scheme`, so the
 * base `light dark` follows the system, and `data-theme` pins it on any element with a plain
 * `color-scheme` rule instead of a second copy of every token.
 *
 * @param {string} css plugin-css output
 * @param {string} [scope]
 */
export function lightDarkCss(css, scope) {
  const base = scope ?? ':root';
  const systemSelector = systemDarkSelector(scope);
  const explicitSelector = scope ? `${base}[data-theme='dark']` : "[data-theme='dark']";
  const system = new RegExp(
    `${escapeRegExp(SYSTEM_DARK_QUERY)} \\{\\n  ${escapeRegExp(systemSelector)} \\{\\n([\\s\\S]*?)\\n  \\}\\n\\}\\n`,
  );
  const explicit = new RegExp(`^${escapeRegExp(explicitSelector)} \\{\\n([\\s\\S]*?)\\n\\}\\n`, 'm');
  const systemMatch = css.match(system);
  if (!systemMatch) return css;
  const dark = declarationsOf(systemMatch[1]);
  let out = css.replace(system, '').replace(explicit, '');

  const baseStart = out.indexOf(`${base} {\n`);
  const baseEnd = out.indexOf('\n}\n', baseStart);
  const baseBlock = out.slice(baseStart, baseEnd);
  const converted = baseBlock.replace(/^(\s*)(--color-[\w-]+):\s*(.+?);$/gm, (line, indent, name, light) =>
    dark.has(name) ? `${indent}${name}: light-dark(${light}, ${dark.get(name)});` : line,
  );
  out = out.slice(0, baseStart) + converted + out.slice(baseEnd);

  // Dark values that are not colors cannot go in light-dark(); keep them as overrides.
  const rest = [...dark].filter(([name]) => !name.startsWith('--color-'));
  const lightSelector = scope ? `${base}[data-theme='light']` : "[data-theme='light']";
  let pinned = `\n${lightSelector} {\n  color-scheme: light;\n}\n\n${explicitSelector} {\n  color-scheme: dark;\n`;
  pinned += rest.map(([name, value]) => `  ${name}: ${value};\n`).join('');
  pinned += '}\n';
  return out.trimEnd() + '\n' + pinned;
}

const CONTRAST_QUERY = '@media (prefers-contrast: more)';
const kebab = name => name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

/**
 * High-contrast color roles. They apply when the OS asks for more contrast
 * (unless the page sets data-contrast='standard'), or when the page sets
 * data-contrast='high' (on any element, for tokens declared on :root). Each role is a
 * `light-dark()` pair, so the element's color scheme picks the tone.
 *
 * @param {string} scope
 * @param {[string, string, number, number][]} roles [role, palette, light, dark]
 * @param {{ anyElement?: boolean }} [options]
 * @returns {string}
 */
export function contrastCss(scope, roles, { anyElement = scope === ':root' } = {}) {
  if (roles.length === 0) return '';
  const declarations = indent =>
    roles
      .map(([role, palette, light, dark]) => {
        const name = `--color-${kebab(role)}`;
        const tone = value => `var(--color-${kebab(palette)}-${value})`;
        return `${indent}${name}: light-dark(${tone(light)}, ${tone(dark)});`;
      })
      .join('\n');
  const rule = selector => `${selector} {\n${declarations('  ')}\n}\n`;
  const nested = (query, selector) =>
    `${query} {\n  ${selector} {\n${declarations('    ')}\n  }\n}\n`;

  const followsOs = `${scope}:not([data-contrast='standard'])`;
  // Like data-theme, data-contrast='high' works on any element when the tokens live on :root.
  const forced = anyElement ? "[data-contrast='high']" : `${scope}[data-contrast='high']`;
  return `\n${[nested(CONTRAST_QUERY, followsOs), rule(forced)].join('\n')}`;
}
