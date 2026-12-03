/**
 * The shapes wc-loading-indicator morphs through, after the M3 Expressive loading indicator:
 * soft burst, 9-sided cookie, pentagon, pill, sunny, 4-sided cookie and oval.
 *
 * Every shape is a polar function sampled at the same angles, so morphing is a per-point blend
 * of radii. Radii are normalised so each shape's furthest point is 1.
 */

/** Points per shape. Enough to look smooth at large sizes, cheap enough to blend every frame. */
export const SHAPE_POINTS = 180;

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
 * For each shape, the turn (in samples) that best lines the next shape up with it, so matching
 * lobes travel the shortest way during the morph. `PAIR_OFFSETS[i]` is for shape i to shape i + 1.
 */
export const PAIR_OFFSETS: readonly number[] = SHAPE_RADII.map((from, i) => {
  const to = SHAPE_RADII[(i + 1) % SHAPE_RADII.length];
  let best = 0;
  let bestError = Infinity;
  for (let k = 0; k < SHAPE_POINTS; k += 1) {
    let error = 0;
    for (let j = 0; j < SHAPE_POINTS; j += 1) {
      const d = from[j] - to[(j + k) % SHAPE_POINTS];
      error += d * d;
    }
    if (error < bestError) {
      bestError = error;
      best = k;
    }
  }
  // The shorter way round.
  return best > SHAPE_POINTS / 2 ? best - SHAPE_POINTS : best;
});

/**
 * An SVG path for a shape on its way from `from` to `to`: a per-point blend of radii, so the
 * outline stays a recognisable shape the whole way through.
 *
 * @param from Radii of the shape being left.
 * @param to Radii of the shape being reached.
 * @param progress 0 at `from`, 1 at `to`.
 * @param size Radius in viewBox units of a point whose normalised radius is 1.
 * @param center Centre of the shape in viewBox units.
 * @param offset Samples to turn `to` by before blending (see PAIR_OFFSETS). At 1 the path is
 *   `to` turned back by `offset` samples, which the caller makes up with its rotation.
 */
export function blendPath(
  from: Float32Array,
  to: Float32Array,
  progress: number,
  size: number,
  center: number,
  offset = 0,
): string {
  let d = '';
  for (let i = 0; i < SHAPE_POINTS; i += 1) {
    const target =
      to[(((i + offset) % SHAPE_POINTS) + SHAPE_POINTS) % SHAPE_POINTS];
    const r = (from[i] + (target - from[i]) * progress) * size;
    const theta = (i / SHAPE_POINTS) * Math.PI * 2;
    const x = (center + r * Math.cos(theta)).toFixed(2);
    const y = (center + r * Math.sin(theta)).toFixed(2);
    d += `${i === 0 ? 'M' : 'L'}${x} ${y}`;
  }
  return `${d}Z`;
}
