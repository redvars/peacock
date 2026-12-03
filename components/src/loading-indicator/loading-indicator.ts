import { html, LitElement } from 'lit';
import { property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import styles from './loading-indicator.scss';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { mixinDelegatesAria } from '@/__internal/aria/delegate.js';
import type { ARIAMixinStrict } from '@/__internal/aria/aria.js';
import { blendPath, SHAPE_RADII } from './shapes.js';

// One shape change every STEP_MS. Each morph eases in and out over the whole step, so the shape
// never snaps and never stops.
const STEP_MS = 650;
// A steady turn carries the motion; each morph adds a little more, eased like the morph, so the
// speed swells gently instead of jerking forward on every step.
const BASE_DEG_PER_S = 150;
const STEP_TURN_DEG = 45;

/** Ease in and out over 0..1, with zero speed at both ends. */
const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

const VIEWBOX = 100;
const CENTER = VIEWBOX / 2;
// The shape fills about 38/48 of the box, as in M3.
const SHAPE_RADIUS = VIEWBOX * 0.395;

const REDUCED_DEG_PER_S = 30;
const REDUCED_MOTION_PATH = blendPath(
  SHAPE_RADII[0],
  SHAPE_RADII[0],
  0,
  SHAPE_RADIUS,
  CENTER,
);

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
 * reduced motion the shape stops morphing and only turns slowly.</p>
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

  /** Whether the reduced-motion shape is drawn, so later frames only turn it. */
  private _still = false;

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

    // Reduced motion: one shape that only turns slowly. Switching shapes without the morph
    // would jump every step.
    if (REDUCED_MOTION?.matches) {
      if (!this._still) {
        shape.setAttribute('d', REDUCED_MOTION_PATH);
        this._still = true;
      }
      shape.style.transform = `rotate(${((elapsed / 1000) * REDUCED_DEG_PER_S) % 360}deg)`;
      return;
    }
    this._still = false;

    const count = SHAPE_RADII.length;
    const step = Math.floor(elapsed / STEP_MS);
    const from = SHAPE_RADII[step % count];

    const to = SHAPE_RADII[(step + 1) % count];
    const progress = easeInOut((elapsed - step * STEP_MS) / STEP_MS);

    shape.setAttribute(
      'd',
      blendPath(from, to, progress, SHAPE_RADIUS, CENTER),
    );
    const turn =
      (elapsed / 1000) * BASE_DEG_PER_S + (step + progress) * STEP_TURN_DEG;
    shape.style.transform = `rotate(${turn % 360}deg)`;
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
