# ADR-030005: Lazy per-tag loading

- **Status:** Accepted, shipped in 4.12.0
- **Date:** 2026-12-04
- **Packages:** `@redvars/peacock` (`dist/loader-lazy.js`, `dist/loader-lazy-full.js`)
- **Links:** platform ADR-010051 (Peacock for application pages); `src/loader-utils.ts`, `src/component-table.ts`, `bin/gen-components.mjs`

## Context

`loader.js` defines about 160 components as soon as it runs. Each component class is imported up front, so a page imports about 240 modules (about 3 MB) whatever it draws. The rest, about 40 heavy components (editors, charts, diagrams), load when they appear, through a watch on the document and on every shadow root (`attachShadow` is wrapped).

The platform runs application pages in sandboxed iframes, one per tab. Todo restores its tabs at once, and with seven or more frames each importing 240 modules, Chromium fails with `ERR_INSUFFICIENT_RESOURCES`.

Component modules do not define their tags: `dist/button.js` only exports the class, and the loader holds the tag table. Components also draw other tags inside their shadow roots, so loading a component means loading the tags it draws too.

## Options considered

1. **Make `loader.js` lazy.** One loader for everyone, but every page would then see components defined a moment later, and code that calls a method right after the loader runs would break. Not for a minor release.
2. **Let each component module define its tag.** Importing a module would then be enough, but the framework bindings and apps that define tags themselves (or under other names) rely on modules that only export.
3. **A second loader with its own tag table.** Simple, but two tables drift apart.
4. **A second loader on the same table and machinery.** `loader-lazy.js` uses `loader.js`'s lazy path for every tag.

## Decision

Option 4.

### One table
`bin/gen-components.mjs` writes `src/component-table.ts` from `components.manifest.json`: each tag with its module in `dist/`, the export that holds its class, its manifest dependencies, and `renders`, the Peacock tags it draws. `renders` is found by scanning the component's source and the local modules it imports for `<wc-…` (`bin/rendered-tags.mjs`, the scanner the framework bindings use), skipping comment lines so `@example` blocks do not count. `loader.ts` keeps only its eager imports and a tag-to-class map; both loaders build their config from the table with `LoaderUtils.configFromTable()`.

### Loading
- `loader-lazy.js` treats every tag as lazy. When a tag first appears in the document or in a shadow root, it imports the tag's module and those of the tags it renders, transitively.
- The tags found in one scan are defined together, once all their modules are in, inner tags first and children before parents. A parent never upgrades before the children and inner components it reads, and its first render (a microtask later) finds them defined.
- The shadow-root watch still runs, so a tag the scan missed loads when it appears, only later.
- `loader.js` is unchanged in what it loads: rendered tags are not added to its dependencies.

### Waiting
Components are defined after the page renders. Every loader exports `whenDefined(root?)`, which resolves once every known Peacock tag in `root` and its open shadow roots is defined, looping while newly upgraded components render more tags. A tag whose module failed to load, or whose definition threw, is not waited for; the loader logs the error.

### Properties set early
A page may set a property on a component before its tag is defined. The value is then an own property of the plain element: on upgrade, a class field's initialiser overwrites it, and it hides an accessor of the class. This lost a menu's `anchorElement`, so its first open drew at the top-left corner. So the loader takes such values off the elements it is about to define, in the document and its open shadow roots, and sets them again once they are upgraded, through the class. An element outside the page, or in a closed shadow root, is not covered: set its properties after `whenDefined()`.

### Names and variants
`loader-lazy.js` loads icons from the CDN; `loader-lazy-full.js` imports `shipped-icons.js` first and loads them from `dist/icons/`, as `loader-full.js` does for `loader.js`. Both take `?styles` and `?no-shadow-watch`, and export what `loader.js` exports. A tag already defined by other code keeps its definition, with one warning.

## Consequences

- A page with a button, a chip, an input, a select, a checkbox and a modal loads 78 modules with `loader-lazy-full.js`, against 245 with `loader-full.js`. Measured in a sandboxed frame with an opaque origin, on the 4.12.0 build, by `test/loader-lazy-sandbox.test.ts`, which also checks that every tag is defined and icons draw.
- Pages on the lazy loader see `wc-*` tags undefined for a moment. They can hide them with `:not(:defined)`, and must await `whenDefined()` before calling component methods.
- `renders` over-approximates: a button loads the tooltip, skeleton and progress modules it may draw. That keeps inner components defined before the code that calls them, at the cost of a few small modules.
- Adding a tag to a template changes `component-table.ts`; `npm run lint` (`gen-components.mjs --check`) fails until it is regenerated.
- Making `loader.js` lazy too is left for a major release, if pages move to the lazy loader.
