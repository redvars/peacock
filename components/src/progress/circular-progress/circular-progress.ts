import { html, nothing, svg } from 'lit';
import { classMap } from 'lit/directives/class-map.js';
import { styleMap } from 'lit/directives/style-map.js';
import styles from './circular-progress.scss';
import { ProgressBase } from '../progress-base.js';

/**
 * The ring for `wavy`: radius 6 around (8, 8), rippling by WAVE_AMPLITUDE with WAVE_COUNT waves.
 * Its `pathLength` is set to the plain circle's circumference, so the dash maths (and the
 * indeterminate keyframes) are the same for both.
 */
const WAVE_COUNT = 8;
const WAVE_AMPLITUDE = 0.4;
const WAVY_RING = (() => {
  const points = 240;
  let d = '';
  for (let i = 0; i <= points; i += 1) {
    const theta = (i / points) * Math.PI * 2;
    const r = 6 + WAVE_AMPLITUDE * Math.sin(WAVE_COUNT * theta);
    const x = (8 + r * Math.cos(theta)).toFixed(3);
    const y = (8 + r * Math.sin(theta)).toFixed(3);
    d += `${i === 0 ? 'M' : 'L'}${x} ${y}`;
  }
  return d;
})();

/**
 * @label Circular Progress
 * @tag wc-circular-progress
 * @rawTag circular-progress
 * @summary A ring that fills to show how much of a task is done, or spins when the length of the wait is unknown.
 * @overview
 * <p><code>value</code> runs from 0 to <code>max</code> (default 100) and is clamped into that
 * range. The visible <code>label</code> names the indicator through
 * <code>aria-labelledby</code>; without one, an <code>aria-label</code> on the element names it,
 * else it is named "Loading". With
 * <code>indeterminate</code> it spins, for a wait of unknown length. <code>wavy</code> draws the
 * indicator as a rippling ring, the M3 Expressive style; for short waits also consider
 * <code>wc-loading-indicator</code>.</p>
 * @tags display
 *
 * @example
 * ```html
 * <wc-circular-progress value="30"></wc-circular-progress>
 * ```
 */
export class CircularProgress extends ProgressBase {
  // Lit components use static styles for better performance
  static styles = [styles];

  render() {
    const percentage = this.__getPercentageValue();
    // Radius of 18 with stroke 4 fits nicely in a 40x40 viewBox
    const radius = 6;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percentage / 100) * circumference;
    const indicatorStyle = {
      strokeDasharray: `${circumference}`,
      strokeDashoffset: this.indeterminate ? undefined : `${offset}`,
    };

    return html`
      <div
        class="${classMap({
          'circular-progress': true,
          indeterminate: this.indeterminate,
          inline: this.inline,
          wavy: this.wavy,
        })}"
        role="progressbar"
        aria-labelledby=${this.label ? 'label' : nothing}
        aria-label=${this.label ? nothing : this.__fallbackLabel}
        aria-valuenow=${this.indeterminate
          ? nothing
          : String(this.__clampedValue)}
        aria-valuemin="0"
        aria-valuemax=${String(this.__max)}
      >
        <div class="circular-progress-container">
          <svg viewBox="0 0 16 16">
            <circle class="track" cx="8" cy="8" r="6"></circle>
            ${this.wavy && !this.__complete
              ? svg`<path
                  class="active-indicator"
                  d=${WAVY_RING}
                  pathLength=${circumference}
                  style="${styleMap(indicatorStyle)}"
                ></path>`
              : svg`<circle
                  class="active-indicator"
                  cx="8"
                  cy="8"
                  r="6"
                  style="${styleMap(indicatorStyle)}"
                ></circle>`}
          </svg>
        </div>

        <div class="progress-footer">
          ${this.label
            ? html`<div class="progress-label" id="label">${this.label}</div>`
            : ''}
          ${this.helperText
            ? html`<div class="progress-helper">${this.helperText}</div>`
            : ''}
        </div>
      </div>
    `;
  }
}
