/**
 * Short vibrations for M3 Expressive haptics. They play only where the browser supports
 * `navigator.vibrate` (Chrome on Android; desktops and iOS ignore it) and only during a user
 * gesture, so programmatic changes stay silent. `data-haptics="off"` on `<html>` turns them off.
 */
export type HapticKind = 'tick' | 'toggle' | 'confirm';

const PATTERNS: Record<HapticKind, number | number[]> = {
  /** A slider passing a step. */
  tick: 4,
  /** A switch, checkbox or radio changing. */
  toggle: 10,
  /** A menu or larger surface opening. */
  confirm: [8, 40, 12],
};

export function haptic(kind: HapticKind): void {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') {
    return;
  }
  if (typeof navigator.vibrate !== 'function') return;
  if (document.documentElement.dataset.haptics === 'off') return;
  const activation = (
    navigator as Navigator & { userActivation?: { isActive: boolean } }
  ).userActivation;
  if (activation && !activation.isActive) return;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Some embedders throw instead of ignoring the call.
  }
}
