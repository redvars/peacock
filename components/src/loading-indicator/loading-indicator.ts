import { html, LitElement } from 'lit';
import { property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import styles from './loading-indicator.scss';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { mixinDelegatesAria } from '@/__internal/aria/delegate.js';
import type { ARIAMixinStrict } from '@/__internal/aria/aria.js';
import {
  blendPath,
  PAIR_OFFSETS,
  SHAPE_POINTS,
  SHAPE_RADII,
} from './shapes.js';

// One shape change every STEP_MS. Each morph eases in and out over the whole step, so the shape
// never snaps and never stops.
const STEP_MS = 650;
// A steady turn carries the motion; each morph adds a little more, eased like the morph, so the
// speed swells gently instead of jerking forward on every step.
const BASE_DEG_PER_S = 150;
const STEP_TURN_DEG = 45;

/** Ease in and out over 0..1, with zero speed at both ends. */
const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

const DEG_PER_SAMPLE = 360 / SHAPE_POINTS;
const CYCLE_OFFSET = PAIR_OFFSETS.reduce((sum, k) => sum + k, 0);

/**
 * Degrees to turn the drawing by at the start of `step`: the morphs before it each ended on the
 * next shape turned back by its pair offset, and this keeps the next morph starting from there.
 */
function offsetTurn(step: number): number {
  const count = PAIR_OFFSETS.length;
  let samples = Math.floor(step / count) * CYCLE_OFFSET;
  for (let i = 0; i < step % count; i += 1) samples += PAIR_OFFSETS[i];
  return -samples * DEG_PER_SAMPLE;
}

const VIEWBOX = 100;
const CENTER = VIEWBOX / 2;
// The shape fills about 38/48 of the box, as in M3.
const SHAPE_RADIUS = VIEWBOX * 0.395;

// Reduced motion keeps the morph, since the changing shape is what says "still loading", but
// slower and with a slow steady turn instead of the swelling spin.
const REDUCED_STEP_MS = 1200;
const REDUCED_DEG_PER_S = 30;

const REDUCED_MOTION =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : undefined;

/**
 * @label Loading Indicator
 * @tag wc-loading-indicator
 * @rawTag loading-indicator
 * @summary An expressive spinner that morphs between rounded shapes while it turns, for short waits of unknown length.
 * @overview
 * <p>Use it for waits of a few seconds whose length is unknown, such as loading a page or
 * refreshing content. For longer work, or when progress is known, use
 * <code>wc-circular-progress</code> or <code>wc-linear-progress</code>.</p>
 * <p><code>contained</code> draws it on a round container, for use over content such as
 * pull-to-refresh. Set the size with <code>--loading-indicator-size</code> (48px by default).</p>
 * <p>It is named "Loading" unless an <code>aria-label</code> on the element names it. With
 * reduced motion it morphs more slowly and turns at a slow, steady speed.</p>
 * @tags display
 *
 * @cssprop --loading-indicator-size - Width and height. Defaults to 3rem.
 * @cssprop --loading-indicator-color - Shape color. Defaults to var(--color-primary), or var(--color-on-primary-container) when contained.
 * @cssprop --loading-indicator-container-color - Container color when `contained`. Defaults to var(--color-primary-container).
 *
 * @example
 * ```html
 * <wc-loading-indicator></wc-loading-indicator>
 * <wc-loading-indicator contained></wc-loading-indicator>
 * ```
 */
export class LoadingIndicator extends mixinDelegatesAria(LitElement) {
  static styles = [styles];

  /** Draws the indicator on a round container. */
  @property({ type: Boolean, reflect: true }) contained = false;

  @query('.shape') private _shape?: SVGPathElement;

  private readonly _i18n = new I18nController(this);

  private _frame = 0;

  private _start = 0;

  override connectedCallback() {
    super.connectedCallback();
    this._start = performance.now();
    this._frame = requestAnimationFrame(this._tick);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._frame);
  }

  private _tick = (now: number) => {
    this._draw(now - this._start);
    this._frame = requestAnimationFrame(this._tick);
  };

  /** Draws the frame `elapsed` ms after the indicator appeared. */
  private _draw(sinceStart: number) {
    // A frame's timestamp can be a little older than the moment the indicator connected.
    const elapsed = Math.max(0, sinceStart);
    const shape = this._shape;
    if (!shape) return;

    const reduced = REDUCED_MOTION?.matches ?? false;
    const stepMs = reduced ? REDUCED_STEP_MS : STEP_MS;
    const count = SHAPE_RADII.length;
    const step = Math.floor(elapsed / stepMs);
    const from = SHAPE_RADII[step % count];
    const to = SHAPE_RADII[(step + 1) % count];
    const progress = easeInOut((elapsed - step * stepMs) / stepMs);

    shape.setAttribute(
      'd',
      blendPath(
        from,
        to,
        progress,
        SHAPE_RADIUS,
        CENTER,
        PAIR_OFFSETS[step % count],
      ),
    );
    const base = reduced
      ? (elapsed / 1000) * REDUCED_DEG_PER_S
      : (elapsed / 1000) * BASE_DEG_PER_S + (step + progress) * STEP_TURN_DEG;
    const turn = base + offsetTurn(step);
    shape.style.transform = `rotate(${((turn % 360) + 360) % 360}deg)`;
  }

  override firstUpdated() {
    this._draw(performance.now() - this._start);
  }

  override render() {
    return html`
      <div
        class=${classMap({
          'loading-indicator': true,
          contained: this.contained,
        })}
        role="progressbar"
        aria-label=${(this as ARIAMixinStrict).ariaLabel ||
        this._i18n.t('loading')}
      >
        <svg viewBox="0 0 ${VIEWBOX} ${VIEWBOX}" aria-hidden="true">
          <path class="shape"></path>
        </svg>
      </div>
    `;
  }
}
