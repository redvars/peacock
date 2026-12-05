import { html, LitElement, nothing, svg } from 'lit';
import { property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';

import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import styles from './redvars-loader.scss';

// The r mark, redrawn from the Redvars logo on a 256 tile.
const MARK_PATH =
  'M90 84H118L125.5 108C129 98 146 83 162 82H180L178 118H158C144 120 128 130 128 146V224H90Z';
// The same mark in two pieces, overlapping at the joint, so the stem and the arm move apart.
const STEM_PATH = 'M90 84H118L125.5 108L128 116V224H90Z';
const ARM_PATH =
  'M125.5 108C129 98 146 83 162 82H180L178 118H158C144 120 128 130 128 146H120V108Z';

/**
 * @label Redvars Loader
 * @tag wc-redvars-loader
 * @rawTag redvars-loader
 * @summary A loading indicator drawn from the Redvars r mark, for app start-up and full-page loads.
 * @overview
 * <p>Redvars Loader animates the r mark on its red tile in the Material 3 Expressive style: the
 * tile morphs between a rounded square and a circle as it turns a quarter on a spring, while the
 * stem of the r rises and its arm springs out.</p>
 * <p>With <code>value</code> (0 to 100) it stops looping and fills the r to that level, as a
 * determinate progress bar. It is <code>role="progressbar"</code>, named by <code>label</code>
 * ("Loading" by default).</p>
 * <p>The full animation plays by default: it is the point of the loader. With
 * <code>respect-reduced-motion</code>, a system that asks for reduced motion gets a slow fill of
 * the r instead, with nothing moving.</p>
 * <p>For loading inside a page, use <code>wc-circular-progress</code> or
 * <code>wc-linear-progress</code>; this one is the brand moment, such as the first load of an
 * app.</p>
 *
 * @cssprop --redvars-loader-size - Edge of the tile. Defaults to `4rem`.
 * @cssprop --redvars-loader-tile-color - Color of the tile. Defaults to Redvars red.
 * @cssprop --redvars-loader-mark-color - Color of the r. Defaults to white.
 * @cssprop --redvars-loader-duration - Length of one loop. Defaults to `2.4s`.
 *
 * @example
 * ```html
 * <wc-redvars-loader></wc-redvars-loader>
 * <wc-redvars-loader label="Starting Redvars"></wc-redvars-loader>
 * <wc-redvars-loader value="60"></wc-redvars-loader>
 * ```
 * @tags display, progress
 */
export class RedvarsLoader extends LitElement {
  // ── Static ───────────────────────────────────────────────────────────────

  static styles = [styles];

  // ── Properties ───────────────────────────────────────────────────────────

  /** Progress from 0 to 100. When set, the r fills to this level instead of looping. */
  @property({ type: Number }) value?: number;

  /** The accessible name. Defaults to Peacock's `loading` string ("Loading"). */
  @property({ type: String }) label = '';

  /**
   * Follows the system's reduced-motion setting: when it asks for less motion, the loader
   * becomes a slow fill of the r on a still tile. Off by default, because the animation is the point of the
   * loader.
   */
  @property({
    type: Boolean,
    reflect: true,
    attribute: 'respect-reduced-motion',
  })
  respectReducedMotion = false;

  // ── Private fields ───────────────────────────────────────────────────────

  private readonly i18n = new I18nController(this);

  // ── Private methods ──────────────────────────────────────────────────────

  private get determinate(): boolean {
    return typeof this.value === 'number' && !Number.isNaN(this.value);
  }

  private get progress(): number {
    return Math.min(100, Math.max(0, this.value ?? 0));
  }

  // ── Render helpers ───────────────────────────────────────────────────────

  private renderMark() {
    if (this.determinate) {
      return svg`<path class="ghost" d=${MARK_PATH}></path><path class="mark" d=${MARK_PATH}></path>`;
    }
    return svg`<path class="stem" d=${STEM_PATH}></path><path class="arm" d=${ARM_PATH}></path>`;
  }

  // ── Render ───────────────────────────────────────────────────────────────

  render() {
    const { determinate } = this;
    return html`<div
      class="redvars-loader ${determinate ? 'progress' : 'loop'}"
      part="loader"
      role="progressbar"
      aria-label=${this.label || this.i18n.t('loading')}
      aria-valuemin=${determinate ? 0 : nothing}
      aria-valuemax=${determinate ? 100 : nothing}
      aria-valuenow=${determinate ? this.progress : nothing}
      style=${styleMap({
        '--_progress': determinate ? `${this.progress / 100}` : undefined,
      })}
    >
      <svg viewBox="0 0 256 256" aria-hidden="true">
        <rect class="tile" width="256" height="256"></rect>
        ${this.renderMark()}
      </svg>
    </div>`;
  }
}
