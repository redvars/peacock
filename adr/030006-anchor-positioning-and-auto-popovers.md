# ADR-030006: CSS anchor positioning and `popover="auto"` for overlays

- **Status:** Accepted, shipped in 4.13.0
- **Date:** 2026-12-12
- **Packages:** `@redvars/peacock` (`FloatingController`, `OverlayController`, `wc-popover`, `wc-menu`, `wc-notification-center`, `wc-tooltip`, the dialogs)
- **Links:** `src/__internal/controllers/floating-controller.ts`, `src/__internal/utils/anchor-source.ts`, `src/__internal/utils/popover-dismiss.ts`, modern web audit (items 1, 2 and 9)

## Context

Every overlay that sits next to something (popover, menu, tooltip, hover card, tour, notification center, the editors' mention, slash, link, bubble and AI surfaces) was placed by Floating UI through `FloatingController`: `computePosition` plus `autoUpdate`, which watches scroll, resize and element size for as long as the overlay is open. Every popover was `popover="manual"`, so a press outside and Escape were rebuilt in JavaScript: a document `mousedown` listener in `FloatingController`, and document `keydown` and `pointerdown` listeners in `OverlayController`.

CSS anchor positioning (`anchor-name`, `position-anchor`, `position-area`, `position-try-fallbacks`) places an element next to another one in CSS, keeps it there while the page scrolls, and flips it when there is no room. Popovers with `popover="auto"` close on Escape and on a press outside by themselves, and a popover opened from inside another one counts as nested in it.

Peacock has no outside users, so changes to what the components do are acceptable, and old browsers are not supported.

## Decision

### Positioning
`FloatingController` keeps its API and places the floating element with CSS anchor positioning, one of two ways per element (`positioningMode`):

1. **`name`**: a generated anchor name, when the reference and the floating element are in the same tree. Anchor names do not cross a shadow root boundary, in either direction.
2. **`implicit`**: the popover's implicit anchor, when they are in different trees and the floating element is a popover. A popover opened with `showPopover({ source })` takes `source` as its anchor wherever it is, so a menu in a shadow root can sit next to a slotted trigger. The controller records the anchor (`anchor-source.ts`), and `OverlayController`, `wc-menu`, `wc-tooltip` and `wc-tour` open their popovers through `showAnchoredPopover()`, which passes it.

A browser without `anchor-name` and `position-area`, or without `showPopover({ source })`, does not place overlays next to their anchor. Peacock supports browsers with these features only (Chrome and Edge 133 or later; Safari and Firefox from the release that ships `position-area` and `showPopover({ source })`). Floating UI is no longer a dependency of Peacock.

The placement maps to `position-area` (`bottom-start` is `bottom span-right`, mirrored in right-to-left). The offset is a margin on the side next to the anchor, `flip-block` or `flip-inline` is the fallback, the viewport padding is an inset on the sides away from the anchor, and `fitViewport` sets `--floating-available-height` and `--floating-available-width` to `100%`, which resolves against the free space beside the anchor, so a menu still caps its height and scrolls. Tests check all twelve placements, right-to-left, flipping and `fitViewport`.

### Arrows
The arrow of `wc-popover` is CSS only. The panel is anchored to the trigger and the arrow sits on the panel, so it cannot anchor to the trigger itself (anchor names stop at the shadow root, and only the popover has an implicit anchor). Instead `wc-popover` sets `data-arrow-edge` (the panel edge that faces the trigger) and `data-arrow-along` (the edge the panel is aligned to, if any) on the content. The arrow is centred on that edge, or 1rem from the aligned corner, and an anchored container query (`@container anchored(fallback: flip-block)`) moves it to the opposite edge when the browser flips the panel. **Trade-off:** Floating UI aimed the arrow at the trigger's centre even when the panel was shifted along the edge to stay inside the viewport. The CSS arrow does not follow such a shift, so near a viewport edge it can sit off the trigger's centre, though still on the edge facing it.

### Dismissal
- `wc-popover` (click trigger, light dismiss on), `wc-menu` and `wc-notification-center` use `popover="auto"`. The browser handles Escape and a press outside, and `OverlayController` only reports it: it listens for `toggle`, tells Escape from a press outside (`popover-dismiss.ts`), and asks the host to close with `escape` or `light-dismiss`. Its document `keydown` and `pointerdown` listeners skip an `auto` surface.
- They stay `manual` for a hover popover, `no-light-dismiss` and `stay-open-on-outside-click`.
- `wc-tooltip`, `wc-hover-card`, `wc-tour`, `wc-snackbar`, `wc-notification-manager` and the mention list stay `manual`: they open and close by hover, focus, time or the app, not by a press.
- Opening an `auto` popover closes the others that are not nested in it. The source makes a menu opened from a button inside a popover nested in it, so both stay open.
- With no user gesture before it opened, an `auto` popover joins the dialog's close watcher, so one Escape sends the dialog a `cancel` too. A dialog ignores a `cancel` while a popover opened above it is an `auto` one (`coveredByNativePopover`).

### Not changed
- **`closedby` on dialogs.** `wc-modal`, the sheets and `wc-confirm-dialog` already close on Escape (`closedby="closerequest"` is the default for a modal dialog). `closedby="any"` closes on a click on `::backdrop`, but these dialogs fill the screen with their own scrim element so it can animate out, so a click never reaches the backdrop. They keep their scrim handlers.
- **`popovertarget` and `commandfor`.** Both need a native `<button>` trigger. Triggers are `wc-button` and any other element, and `commandfor` would toggle a second time next to the controller's own click handler. `showPopover({ source })` gives the same invoker relationship.

## Consequences
- No `autoUpdate` observers while an overlay is open, in the common case, and positions stay right while scrolling.
- `@floating-ui/dom` is removed from `dependencies`. `wc-tour`'s spotlight follows its target with scroll, resize and `ResizeObserver` listeners, and its popup is a popover of its own, anchored to the target.
- Positioning no longer measures the element, so `--floating-available-*` is `100%`, not a pixel count.
- A press on an `auto` popover's surface or source is not a light dismiss; a press anywhere else is, even on another overlay's trigger. That closes the popover first, as users expect, and the other opens.
- Tests that dispatched a synthetic Escape or pointer event on `document` now use real input (`sendKeys`, `sendMouse`), which the browser needs to light dismiss.
