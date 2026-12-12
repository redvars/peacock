# ADR-030007: Cross-document view transitions for docs navigation

- **Status:** Accepted
- **Date:** 2026-12-12
- **Packages:** `docs` (Astro site)
- **Links:** `docs/src/styles/layout/view-transitions.scss`, `docs/src/layouts/Base.astro` (speculation rules), ADR-030006

## Context

The docs site is a static multi-page site. Every navigation is a full page load, so the rail, the sidebar and the page all blink. Astro's `ClientRouter` would smooth this by fetching pages and swapping the DOM with JavaScript, but it changes how every page script runs (inline scripts, demos, `DOMContentLoaded` handlers, the site search, custom element upgrades, ads) and adds a client router to a site that has none.

## Decision

Use the platform's cross-document view transitions: `@view-transition { navigation: auto; }` in CSS, with no router and no JavaScript.

- **Persistent chrome.** The rail (`.side-navigation-container`) and the mobile app bar get their own `view-transition-name` and are swapped without animation, so they do not blink.
- **Page content.** `.default-layout-content`, the window-high scroll box, is one named group. The old page fades out quickly (`--motion-spring-fast-effects-*`), and the new page fades in and rises 1rem with the M3 Expressive default spatial spring (`--motion-spring-default-spatial-*`). The scroll box is named instead of `<main>` so the snapshot is as tall as the window, however long the page is.
- **Reduced motion.** With `prefers-reduced-motion: reduce` the transition stays, but it is a 100 ms fade out and a 150 ms fade in: no movement and no overshoot.
- **Speed.** Prefetch speculation rules (`Base.astro`) fetch the next page on hover, so the new page is usually ready when the transition starts. It is a prefetch, not a prerender, so analytics, ads and demos run only when the page is opened.
- **Unsupported browsers** and links to other origins load as before. The new page's snapshot is live, so components that upgrade after the first paint appear in it as they do on a normal load.

## Alternatives

- **Astro `ClientRouter`.** Works in more browsers, but needs `astro:page-load` handling for every inline script and the site search, and keeps state between pages that the pages do not expect. Peacock targets current evergreen browsers (see ADR-030006), so the cost is not worth it.
- **`@view-transition` only on `root`.** Simple, but the whole page, rail included, cross-fades, which looks like a flash on a page with a fixed rail.

## Consequences

- No JavaScript and no new dependency. Pages that are not in the rail's section still get the same transition.
- A new page layout must use `Default.astro` (or a layout built on it) to get the transition; the names live on its markup.
- A view transition name must be unique on a page. Do not reuse `site-rail`, `site-app-bar` or `page-content`.
