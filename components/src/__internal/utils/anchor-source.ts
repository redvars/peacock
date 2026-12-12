/**
 * The element a popover is anchored to, across shadow root boundaries.
 *
 * CSS anchor names do not cross a shadow root boundary, but a popover opened with
 * `showPopover({ source })` takes `source` as its implicit anchor, wherever it is in the tree. The
 * source is also the popover's invoker: pressing it does not light dismiss an `auto` popover, and
 * a popover opened from inside another one counts as nested in it, so opening it does not close
 * the outer one (ADR-030006).
 */

const registered = new WeakMap<Element, Element>();
const shownWith = new WeakMap<Element, Element>();

let sourceSupport: boolean | null = null;

/** Whether `showPopover({ source })` is supported. */
export function supportsPopoverSource(): boolean {
  sourceSupport ??=
    typeof ToggleEvent !== 'undefined' && 'source' in ToggleEvent.prototype;
  return sourceSupport;
}

/** Records the anchor of `popover`, for the next `showAnchoredPopover()`. */
export function setAnchorSource(popover: Element, source: Element | null) {
  if (source) registered.set(popover, source);
  else registered.delete(popover);
}

/** The anchor recorded for `popover`. */
export function getAnchorSource(popover: Element): Element | null {
  return registered.get(popover) ?? null;
}

/** The source `popover` was last shown with, while it is open. */
export function shownAnchorSource(popover: Element): Element | null {
  return popover.matches(':popover-open')
    ? (shownWith.get(popover) ?? null)
    : null;
}

/**
 * Opens `popover` in the top layer, anchored to `source` (default: the recorded anchor) where
 * the browser supports it. Does nothing when it is already open.
 */
export function showAnchoredPopover(
  popover: HTMLElement,
  source?: Element | null,
) {
  if (typeof popover.showPopover !== 'function') return;
  if (popover.matches(':popover-open')) return;
  const anchor = source ?? getAnchorSource(popover);
  if (anchor && supportsPopoverSource()) {
    (popover.showPopover as (options: { source: Element }) => void).call(
      popover,
      { source: anchor },
    );
    shownWith.set(popover, anchor);
  } else {
    popover.showPopover();
  }
}
