/**
 * Spring timings for animations started from script (Web Animations), read from the motion tokens
 * on `host`. The tokens already carry the reduced-motion values, so a caller only decides whether
 * to drop movement that travels across the screen.
 */
export type SpringSpeed = 'fast' | 'default' | 'slow';
export type SpringKind = 'spatial' | 'effects';

const FALLBACK_DURATION: Record<SpringKind, number> = {
  spatial: 400,
  effects: 200,
};

export function prefersReducedMotion(): boolean {
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Duration and easing of the `speed` `kind` spring, for `Element.animate`. */
export function spring(
  host: Element,
  speed: SpringSpeed,
  kind: SpringKind,
): { duration: number; easing: string } {
  const style = getComputedStyle(host);
  const read = (name: string) =>
    style.getPropertyValue(`--motion-spring-${speed}-${kind}-${name}`).trim();
  const duration = parseFloat(read('duration'));
  return {
    duration: Number.isFinite(duration)
      ? duration
      : FALLBACK_DURATION[kind],
    easing: read('easing') || 'cubic-bezier(0.2, 0, 0, 1)',
  };
}

/**
 * M3 Expressive "pop": `target` grows from `from` to its size on the fast spatial spring, which
 * overshoots a little, and fades in on the fast effects spring when `fade` is set.
 */
export function pop(
  host: Element,
  target: Element | null | undefined,
  { from = 0.6, fade = false }: { from?: number; fade?: boolean } = {},
): Animation[] {
  if (!target || typeof target.animate !== 'function') return [];
  const animations = [
    target.animate(
      { scale: [String(from), '1'] },
      spring(host, 'fast', 'spatial'),
    ),
  ];
  if (fade) {
    animations.push(
      target.animate({ opacity: [0, 1] }, spring(host, 'fast', 'effects')),
    );
  }
  return animations;
}
