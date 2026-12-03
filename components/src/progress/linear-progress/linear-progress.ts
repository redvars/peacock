import { html, nothing } from 'lit';
import { classMap } from 'lit/directives/class-map.js';
import { styleMap } from 'lit/directives/style-map.js';
import styles from './linear-progress.scss';
import { ProgressBase } from '../progress-base.js';

/**
 * @label Linear Progress
 * @tag wc-linear-progress
 * @rawTag linear-progress
 * @summary A bar that fills to show how much of a task is done, or moves on its own when the length of the wait is unknown.
 * @overview
 * <p><code>value</code> runs from 0 to <code>max</code> (default 100) and is clamped into that
 * range. The visible <code>label</code> names the bar through <code>aria-labelledby</code>; without
 * one, an <code>aria-label</code> on the element names it, else it is named "Loading". Use <code>indeterminate</code> when the amount of work is not
 * known. <code>wavy</code> draws the filled part as a moving wave, the M3 Expressive style; it
 * flattens once the task is complete.</p>
 * @tags display
 *
 * @example
 * ```html
 * <wc-linear-progress value="30" label="Uploading" style="width:10rem"></wc-linear-progress>
 * <wc-linear-progress value="3" max="8" label="Step 3 of 8"></wc-linear-progress>
 * ```
 */
export class LinearProgress extends ProgressBase {
  // Lit components use static styles for better performance
  static styles = [styles];

  render() {
    return html`
      <div
        class="${classMap({
          'linear-progress': true,
          indeterminate: this.indeterminate,
          inline: this.inline,
          wavy: this.wavy,
          complete: this.__complete,
        })}"
      >
        ${this.label
          ? html`<div class="progress-header">
              <span class="progress-label" id="label">${this.label}</span>
            </div>`
          : ''}

        <div class="progress-body">
          <div
            class="linear-progress-container"
            aria-labelledby=${this.label ? 'label' : nothing}
            aria-label=${this.label ? nothing : this.__fallbackLabel}
            aria-valuenow=${this.indeterminate
              ? nothing
              : String(this.__clampedValue)}
            aria-valuemin="0"
            aria-valuemax=${String(this.__max)}
            role="progressbar"
          >
            <div class="track track-start"></div>
            <div
              class="active-indicator"
              style="${styleMap({
                width: `${this.__getPercentageValue()}%`,
              })}"
            ></div>
            <div class="track track-end"></div>
          </div>

          ${this.helperText
            ? html`<div class="progress-helper">${this.helperText}</div>`
            : ''}
        </div>
      </div>
    `;
  }
}
