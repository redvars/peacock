// The lazy loader: defines each Peacock tag only when it first appears, in the document or in any
// shadow root, and imports only that component's module and the tags it renders. A page loads
// what it draws and nothing else (ADR-030005). It builds on the same component table and loader
// machinery as loader.js, which defines most components up front instead.
import { LoaderUtils } from './loader-utils.js';
import { loadCSS } from './css-loader.js';
import { componentTable } from './component-table.js';

// The folder this script was served from, without a trailing slash or query string.
const distDirectory = new URL('.', import.meta.url).href.replace(/\/$/, '');
const params = new URL(import.meta.url).searchParams;

// Example: loader-lazy.js?styles also loads dist/assets/styles.css
if (params.has('styles')) {
  await loadCSS(`${distDirectory}/assets/styles.css`);
}

// All the tags found in one scan are defined together, inner tags first, so a parent never
// upgrades before the children and inner components it reads.
const loader = new LoaderUtils(
  LoaderUtils.configFromTable(componentTable, distDirectory, {
    withRenders: true,
  }),
  { defineTogether: true },
);

// Example: loader-lazy.js?no-shadow-watch leaves Element.prototype.attachShadow alone; the page
// then calls loadComponents(shadowRoot) for shadow roots it creates that contain Peacock tags.
loader.start({ watchShadowRoots: !params.has('no-shadow-watch') });

/**
 * Loads the Peacock components in `root` (a shadow root, element or document) and those added to
 * it later. Only needed with `loader-lazy.js?no-shadow-watch`.
 */
export function loadComponents(root: Document | Element | ShadowRoot): void {
  loader.lazyLoadComponents(root);
}

/**
 * Resolves once every Peacock tag in `root` (default the document) and in the open shadow roots
 * inside it is defined, including the tags those components render as they upgrade. Await it
 * before you measure, focus or call methods on components that were just added.
 */
export function whenDefined(
  root: Document | Element | ShadowRoot = document,
): Promise<void> {
  return loader.whenDefined(root);
}

export * from './loader-exports.js';
