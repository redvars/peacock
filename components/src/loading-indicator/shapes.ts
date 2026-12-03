/**
 * The shapes wc-loading-indicator morphs through, after the M3 Expressive loading indicator:
 * soft burst, 9-sided cookie, pentagon, pill, sunny, 4-sided cookie and oval.
 *
 * Every shape is a polar function sampled at the same angles, so morphing is a per-point blend
 * of radii. Radii are normalised so each shape's furthest point is 1.
 */

/** Points per shape. Enough to look smooth at large sizes, cheap enough to blend every frame. */
export const SHAPE_POINTS = 120;

type PolarShape = (theta: number) => number;

const wavy =
  (lobes: number, depth: number): PolarShape =>
  theta =>
    1 + depth * Math.cos(lobes * theta);

const superellipse =
  (ry: number, power: number, rotate = 0): PolarShape =>
  theta => {
    const t = theta + rotate;
    const c = Math.abs(Math.cos(t)) ** power;
    const s = Math.abs(Math.sin(t) / ry) ** power;
    return (c + s) ** (-1 / power);
  };

const SHAPES: PolarShape[] = [
  wavy(10, 0.12), // soft burst
  wavy(9, 0.07), // 9-sided cookie
  wavy(5, 0.14), // pentagon
  superellipse(0.62, 4, Math.PI / 4), // pill, on the diagonal
  wavy(8, 0.05), // sunny
  wavy(4, 0.1), // 4-sided cookie
  superellipse(0.78, 2, -Math.PI / 4), // oval
];

function sample(shape: PolarShape): Float32Array {
  const radii = new Float32Array(SHAPE_POINTS);
  for (let i = 0; i < SHAPE_POINTS; i += 1) {
    radii[i] = shape((i / SHAPE_POINTS) * Math.PI * 2);
  }
  const max = Math.max(...radii);
  return radii.map(r => r / max);
}

/** Every shape as normalised radii, in the order they morph. */
export const SHAPE_RADII: readonly Float32Array[] = SHAPES.map(sample);

/**
 * An SVG path for radii blended between two shapes.
 *
 * @param from Radii of the shape being left.
 * @param to Radii of the shape being reached.
 * @param progress 0 at `from`, 1 at `to`; may overshoot slightly on a spring.
 * @param size Radius in viewBox units of a point whose normalised radius is 1.
 * @param center Centre of the shape in viewBox units.
 */
export function blendPath(
  from: Float32Array,
  to: Float32Array,
  progress: number,
  size: number,
  center: number,
): string {
  let d = '';
  for (let i = 0; i < SHAPE_POINTS; i += 1) {
    const r = (from[i] + (to[i] - from[i]) * progress) * size;
    const theta = (i / SHAPE_POINTS) * Math.PI * 2;
    const x = (center + r * Math.cos(theta)).toFixed(2);
    const y = (center + r * Math.sin(theta)).toFixed(2);
    d += `${i === 0 ? 'M' : 'L'}${x} ${y}`;
  }
  return `${d}Z`;
}

/**
 * Position of a spring released from 0 towards 1 (unit mass), as used by the motion tokens.
 *
 * @param t Seconds since release.
 */
export function springProgress(
  t: number,
  stiffness = 380,
  damping = 0.8,
): number {
  const w0 = Math.sqrt(stiffness);
  const wd = w0 * Math.sqrt(1 - damping * damping);
  return (
    1 -
    Math.exp(-damping * w0 * t) *
      (Math.cos(wd * t) + ((damping * w0) / wd) * Math.sin(wd * t))
  );
}
