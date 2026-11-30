import { html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import IndividualComponent from '@/individual-component.js';
import styles from './cb-divider.scss';

/**
 * @label CB Divider
 * @tag wc-cb-divider
 * @rawTag cb-divider
 * @summary A divider line used within a condition builder to visually connect rules with an operator.
 *
 * @overview
 * <p>A line with its content, usually a tag naming the operator such as "and", in the middle.
 * It is drawn horizontally, or vertically with <code>vertical</code>.
 * <code>connect-start</code> and <code>connect-end</code> add connecting arms at either end, whose
 * length is set with <code>--cb-divider-arm-length</code>. It is decoration only, with no
 * behaviour or events.</p>
 * @cssprop --cb-divider-line-color - Color of the divider line.
 * @cssprop --cb-divider-arm-length - Length of the connecting arms drawn by `connect-start` and `connect-end`.
 * @tags condition-builder
 *
 * @example
 * ```html
 * <wc-cb-divider>
 *   <wc-tag accent="green">and</wc-tag>
 * </wc-cb-divider>
 * ```
 */
@IndividualComponent
export class CbDivider extends LitElement {
  static styles = [styles];

  /** Whether to render the divider vertically instead of horizontally. */
  @property({ type: Boolean, reflect: true })
  vertical = false;

  /** Whether to render a connecting line at the start. */
  @property({ type: Boolean, reflect: true, attribute: 'connect-start' })
  connectStart = false;

  /** Whether to render a connecting line at the end. */
  @property({ type: Boolean, reflect: true, attribute: 'connect-end' })
  connectEnd = false;

  render() {
    const classes = {
      divider: true,
      'connect-start': this.connectStart,
      'connect-end': this.connectEnd,
      vertical: this.vertical,
    };

    return html`
      <div class=${classMap(classes)}>
        <div class="line line-start"></div>
        <div class="content">
          <slot></slot>
        </div>
        <div class="line line-end"></div>
      </div>
    `;
  }
}
