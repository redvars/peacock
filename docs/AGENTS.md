# AGENTS.md

## Role & Expertise
You are an expert Frontend Engineer specializing in **Astro**, TypeScript, SCSS, and static site generation for component library documentation.

## Project Context
- **Framework:** Astro (v6+)
- **Language:** TypeScript (strict mode)
- **Styling:** SCSS (sass-embedded)
- **Search:** astro-pagefind builds the index; `src/components/navigation/SiteSearch.astro` searches it through the Pagefind JS API in a `wc-command-palette` (Ctrl/Cmd+K)
- **Goal:** Maintain and extend the documentation site for the Peacock web component library.

## Commands
- **Install:** `npm install`
- **Dev Server:** `npm run dev` (port 4000)
- **Build:** `npm run build`
- **Preview:** `npm run preview`
- **Copy component files:** `npm run install_peacock`

## Architecture

### Data Layer (`src/_data/`)
- `custom-elements-jsdocs.json` — Auto-generated JSDoc metadata for all 100+ Peacock components (attributes, events, CSS custom properties). Do not edit manually.
- `getLitComponentDetails.ts` — Parses the JSDoc JSON to extract component metadata for pages.
- `utils.ts` — CDN URL helpers (jsdelivr), section ID normalization, theme CSS URL generation.
- `site.json` — Site metadata: title, version, author, CDN URLs, GitHub links.

### Components (`src/components/`)
Reusable Astro components for the documentation UI. Key files:
- `LitComponentApiPanel.astro` — Renders attribute/event/CSS-var API tables from JSDoc data.
- `OverviewPanel.astro` — Overview section on component pages.
- `OnThisPageNavigation.astro` — "On This Page" table of contents.
- `SideNavigation.astro` — Left sidebar component navigation.

### Layouts (`src/layouts/`)
- `Base.astro` — Root HTML shell (head, fonts, analytics). The head sets the saved theme and direction before first paint, loads the font CSS without blocking render (only weights 400 to 700), preconnects to the CDN and adds speculation rules that prefetch the next page on hover.
- `Default.astro` — Main layout with sidebar. It starts with a skip link and wraps the page in `<main id="main-content">` (a plain `div` on block pages, whose mock-ups carry their own `main`). Do not add another `<main>` in a page. Page-to-page navigation uses CSS cross-document view transitions (`styles/layout/view-transitions.scss`, ADR-030007): the rail, app bar and page content have `view-transition-name`s, so keep them on `Default.astro`'s markup.
- `LitComponent.astro` — Layout for individual component documentation pages.

### Pages (`src/pages/`)
- `index.astro` — Homepage.
- `components.astro` — Component gallery with search.
- `components/[component-name]/index.astro` — Per-component docs page (Overview + API tabs).
- `components/[component-name]/_sections/` — Reusable section partials (Usage, Variants, Colors, Events, etc.).
- `blog/` — Blog listing and posts.

## Technical Constraints & Guidelines
1. **Component metadata is auto-generated.** Never manually edit `custom-elements-jsdocs.json`; it is produced by the build in the sibling `components/` package.
2. **CDN URLs** for Peacock assets are constructed in `utils.ts`. Update the version in `site.json` to bump CDN references.
3. **New component pages** follow the pattern in `src/pages/components/[existing-component]/`. Create an `index.astro` and a `_sections/` directory.
4. **SCSS** is organized by scope: `src/styles/layout/` for layout styles, `src/styles/pages/` for page-specific styles.
5. **Static assets** (images, JS) go in `public/`. Peacock component JS files are copied into `public/assets/peacock/` via `copy-component-files.mjs`.
6. **TypeScript:** Strongly type all data helpers and Astro component props. Avoid `any`.

## Never Do
- Do not edit `dist/` — it is build output.
- Do not manually edit `custom-elements-jsdocs.json`.
- Do not add client-side JS dependencies; keep the site as static as possible.
- Do not bypass TypeScript strict mode.
