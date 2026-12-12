# ADR-030006: CSS anchor positioning and `popover="auto"` for overlays

- **Status:** Accepted
- **Date:** 2026-12-12
- **Packages:** `@redvars/peacock` (`FloatingController`, `OverlayController`, `wc-popover`, `wc-menu`, `wc-notification-center`, `wc-tooltip`, the dialogs)
- **Links:** `src/__internal/controllers/floating-controller.ts`, `src/__internal/utils/anchor-source.ts`, `src/__internal/utils/popover-dismiss.ts`, modern web audit (items 1, 2 and 9)

## Context

Every overlay that sits next to something (popover, menu, tooltip, hover card, tour, notification center, the editors' mention, slash, link, bubble and AI surfaces) was placed by Floating UI through `FloatingController`: `computePosition` plus `autoUpdate`, which watches scroll, resize and element size for as long as the overlay is open. Every popover was `popover="manual"`, so a press outside and Escape were rebuilt in JavaScript: a document `mousedown` listener in `FloatingController`, and document `keydown` and `pointerdown` listeners in `OverlayController`.

CSS anchor positioning (`anchor-name`, `position-anchor`, `position-area`, `position-try-fallbacks`) places an element next to another one in CSS, keeps it there while the page scrolls, and flips it when there is no room. Popovers with `popover="auto"` close on Escape and on a press outside by themselves, and a popover opened from inside another one counts as nested in it.

Peacock has no outside users, so changes to what the components do are acceptable.

## Decision

### Positioning
`FloatingController` keeps its API and picks one of three ways to place the floating element, per element (`positioningMode`):

1. **`name`**: CSS anchor positioning with a generated anchor name, when the reference and the floating element are in the same tree. Anchor names do not cross a shadow root boundary, in either direction.
2. **`implicit`**: CSS anchor positioning with the popover's implicit anchor, when they are in different trees and the floating element is a popover. A popover opened with `showPopover({ source })` takes `source` as its anchor wherever it is, so a menu in a shadow root can sit next to a slotted trigger. The controller records the anchor (`anchor-source.ts`), and `OverlayController`, `wc-menu` and `wc-tooltip` open their popovers through `showAnchoredPopover()`, which passes it.
3. **`fallback`**: Floating UI, which loads on first use (`import()`), when the browser lacks `anchor-name` or `position-area`, or lacks `showPopover({ source })` for a cross-tree anchor, and for any overlay with an **arrow**. The arrow needs a computed offset along the edge, which CSS cannot give yet.

The placement maps to `position-area` (`bottom-start` is `bottom span-right`, mirrored in right-to-left as Floating UI does). The offset is a margin on the side next to the anchor, `flip-block` or `flip-inline` is the fallback, the viewport padding is an inset on the sides away from the anchor, and `fitViewport` sets `--floating-available-height` and `--floating-available-width` to `100%`, which resolves against the free space beside the anchor, so a menu still caps its height and scrolls. A test compares all twelve placements with Floating UI's result.

### Dismissal
- `wc-popover` (click trigger, light dismiss on), `wc-menu` and `wc-notification-center` use `popover="auto"`. The browser handles Escape and a press outside, and `OverlayController` only reports it: it listens for `toggle`, tells Escape from a press outside (`popover-dismiss.ts`), and asks the host to close with `escape` or `light-dismiss`. Its document `keydown` and `pointerdown` listeners skip an `auto` surface.
- They stay `manual` where the browser cannot do the job: a hover popover, `no-light-dismiss`, `stay-open-on-outside-click`, and a browser without `showPopover({ source })`. Without a source, a press on the trigger would light dismiss the popover and its click would open it again.
- `wc-tooltip`, `wc-hover-card`, `wc-tour`, `wc-snackbar`, `wc-notification-manager` and the mention list stay `manual`: they open and close by hover, focus, time or the app, not by a press.
- Opening an `auto` popover closes the others that are not nested in it. The source makes a menu opened from a button inside a popover nested in it, so both stay open.
- With no user gesture before it opened, an `auto` popover joins the dialog's close watcher, so one Escape sends the dialog a `cancel` too. A dialog ignores a `cancel` while a popover opened above it is an `auto` one (`coveredByNativePopover`).

### Not changed
- **`closedby` on dialogs.** `wc-modal`, the sheets and `wc-confirm-dialog` already close on Escape (`closedby="closerequest"` is the default for a modal dialog). `closedby="any"` closes on a click on `::backdrop`, but these dialogs fill the screen with their own scrim element so it can animate out, so a click never reaches the backdrop. They keep their scrim handlers.
- **`popovertarget` and `commandfor`.** Both need a native `<button>` trigger. Triggers are `wc-button` and any other element, and `commandfor` would toggle a second time next to the controller's own click handler. `showPopover({ source })` gives the same invoker relationship.

## Consequences
- No `autoUpdate` observers while an overlay is open, in the common case, and positions stay right while scrolling.
- Floating UI stays a dependency, loaded only where it is used.
- Positioning no longer measures the element, so `--floating-available-*` is `100%`, not a pixel count.
- A press on an `auto` popover's surface or source is not a light dismiss; a press anywhere else is, even on another overlay's trigger. That closes the popover first, as users expect, and the other opens.
- Tests that dispatched a synthetic Escape or pointer event on `document` now use real input (`sendKeys`, `sendMouse`), which the browser needs to light dismiss.
