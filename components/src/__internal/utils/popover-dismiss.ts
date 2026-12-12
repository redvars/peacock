/**
 * Why the browser closed a `popover="auto"`: the Escape key, or a press outside it. The `toggle`
 * event does not say, so this notes when Escape was last pressed.
 */

let lastEscapeAt = -Infinity;

if (typeof document !== 'undefined') {
  document.addEventListener(
    'keydown',
    event => {
      if (event.key === 'Escape') lastEscapeAt = performance.now();
    },
    { capture: true, passive: true },
  );
  // A press after Escape is a new gesture, not an Escape close.
  document.addEventListener(
    'pointerdown',
    () => {
      lastEscapeAt = -Infinity;
    },
    { capture: true, passive: true },
  );
}

/** The reason for a native close that has just happened. */
export function nativeDismissReason(): 'escape' | 'light-dismiss' {
  return performance.now() - lastEscapeAt < 100 ? 'escape' : 'light-dismiss';
}
