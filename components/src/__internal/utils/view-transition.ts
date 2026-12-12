import { prefersReducedMotion } from './motion.js';

type ScopedTransitionHost = Element & {
  startViewTransition?: (update: () => Promise<void> | void) => {
    ready: Promise<void>;
    updateCallbackDone: Promise<void>;
    finished: Promise<void>;
  };
};

/** Whether `host` can run an element-scoped view transition now (not with reduced motion). */
export function canTransition(host: Element): boolean {
  return (
    typeof (host as ScopedTransitionHost).startViewTransition === 'function' &&
    !prefersReducedMotion()
  );
}

/**
 * Runs an element-scoped view transition on `host`: the browser snapshots the elements that carry a
 * `view-transition-name` inside it, `update` changes the DOM, and each named element glides from
 * its old place to its new one. The page's own transitions are left alone, which is why the
 * element-level API is used rather than `document.startViewTransition()`.
 *
 * Name the elements before calling this (a unique name per item) and clear the names when the
 * returned promise settles. Resolves once the transition has finished. Without support, or with
 * reduced motion, `update` just runs.
 */
export async function transitionElement(
  host: Element,
  update: () => Promise<void> | void,
): Promise<void> {
  if (!canTransition(host)) {
    await update();
    return;
  }
  const transition = (host as ScopedTransitionHost).startViewTransition?.(
    update,
  );
  if (!transition) {
    await update();
    return;
  }
  // The browser may skip the animation (hidden page, unsupported layout) but still runs `update`;
  // that is not an error for the caller.
  transition.ready.catch(() => undefined);
  transition.updateCallbackDone.catch(() => undefined);
  await transition.finished.catch(() => undefined);
}
