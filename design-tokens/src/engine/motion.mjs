/**
 * M3 Expressive spring motion as CSS easings.
 *
 * Material 3 Expressive drives motion with springs instead of fixed curves.
 * CSS has no spring timing function, so each spring is simulated here and
 * sampled into a `linear()` easing plus the duration it takes to settle.
 *
 * Spatial springs (position, size, shape) are under-damped and overshoot a
 * little. Effects springs (color, opacity) are critically damped and never
 * overshoot. Stiffness and damping ratio follow the M3 Expressive motion scheme.
 */
export const SPRINGS = {
  'fast-spatial': { stiffness: 800, damping: 0.6 },
  'default-spatial': { stiffness: 380, damping: 0.8 },
  'slow-spatial': { stiffness: 200, damping: 0.8 },
  'fast-effects': { stiffness: 3800, damping: 1 },
  'default-effects': { stiffness: 1600, damping: 1 },
  'slow-effects': { stiffness: 800, damping: 1 },
};

// Distance from the target, as a fraction of the travel, at which a spring
// counts as settled.
const REST_THRESHOLD = 0.002;

/**
 * Position of a unit-mass spring released from 0 towards 1.
 *
 * @param {number} t seconds
 * @param {{ stiffness: number, damping: number }} spring
 */
export function springPosition(t, { stiffness, damping }) {
  const w0 = Math.sqrt(stiffness);
  if (damping < 1) {
    const wd = w0 * Math.sqrt(1 - damping * damping);
    return (
      1 -
      Math.exp(-damping * w0 * t) *
        (Math.cos(wd * t) + ((damping * w0) / wd) * Math.sin(wd * t))
    );
  }
  // Critically damped.
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

/**
 * Seconds until the spring stays within REST_THRESHOLD of its target.
 *
 * @param {{ stiffness: number, damping: number }} spring
 */
export function settleTime(spring) {
  const step = 0.001;
  let last = 0;
  for (let t = 0; t < 5; t += step) {
    if (Math.abs(1 - springPosition(t, spring)) > REST_THRESHOLD) last = t;
  }
  return last + step;
}

const round = (n, digits) => Number(n.toFixed(digits));

/**
 * The spring as a CSS `linear()` easing over its settle time.
 *
 * @param {{ stiffness: number, damping: number }} spring
 * @param {number} [samples]
 */
export function springEasing(spring, samples = 40) {
  const duration = settleTime(spring);
  const points = [];
  for (let i = 0; i <= samples; i++) {
    const progress = i / samples;
    const value = i === samples ? 1 : springPosition(progress * duration, spring);
    points.push([round(value, 3), round(progress * 100, 1)]);
  }
  // Drop points the straight line between the kept points around them already passes through.
  // Each candidate is checked against the last point kept, not its neighbour, so a slowly
  // curving tail is not flattened into one straight segment (which shows as a stall).
  const kept = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const start = kept[kept.length - 1];
    const end = points[i + 1];
    const between = points.slice(points.indexOf(start) + 1, i + 1);
    const off = between.some(
      ([value, at]) =>
        Math.abs(
          start[0] + ((end[0] - start[0]) * (at - start[1])) / (end[1] - start[1]) - value,
        ) > 0.002,
    );
    if (off) kept.push(points[i]);
  }
  kept.push(points[points.length - 1]);
  const stops = kept.map(([value, at], i) =>
    i === 0 || i === kept.length - 1 ? `${value}` : `${value} ${at}%`,
  );
  return `linear(${stops.join(', ')})`;
}

/**
 * DTCG `motion-spring` group: `--motion-spring-<speed>-<kind>-easing` and
 * `--motion-spring-<speed>-<kind>-duration`.
 *
 * @returns {object}
 */
export function createMotionTokens() {
  const group = {};
  for (const [name, spring] of Object.entries(SPRINGS)) {
    const kind = name.endsWith('spatial') ? 'spatial' : 'effects';
    group[name] = {
      easing: {
        $type: 'string',
        $value: springEasing(spring),
        $description: `Spring, stiffness ${spring.stiffness}, damping ratio ${spring.damping}. ${
          kind === 'spatial'
            ? 'For position, size and shape. Overshoots slightly.'
            : 'For color and opacity. Never overshoots.'
        }`,
      },
      duration: {
        $type: 'duration',
        $value: `${Math.round(settleTime(spring) * 1000)}ms`,
        $description: 'Time the spring takes to settle. Pair with the matching easing.',
      },
    };
  }
  return { 'motion-spring': group };
}

/**
 * Overrides for `prefers-reduced-motion: reduce`. Springs lose their overshoot
 * and run short and calm: spatial moves in 200ms, effects fade in 150ms, both on
 * the standard easing. A frozen or jumping UI reads as broken, so motion is
 * calmed rather than removed; components turn large slides into cross-fades.
 */
export const REDUCED_MOTION_QUERY = '@media (prefers-reduced-motion: reduce)';

/**
 * @param {string} selector
 */
export function reducedMotionCss(selector) {
  const lines = [];
  for (const name of Object.keys(SPRINGS)) {
    const spatial = name.endsWith('spatial');
    lines.push(`    --motion-spring-${name}-easing: cubic-bezier(0.2, 0, 0, 1);`);
    lines.push(`    --motion-spring-${name}-duration: ${spatial ? '200ms' : '150ms'};`);
  }
  return `\n${REDUCED_MOTION_QUERY} {\n  ${selector} {\n${lines.join('\n')}\n  }\n}\n`;
}
