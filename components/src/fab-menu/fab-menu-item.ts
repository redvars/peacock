import { html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import styles from './fab-menu-item.scss';

/**
 * @label FAB Menu Item
 * @tag wc-fab-menu-item
 * @rawTag fab-menu-item
 * @summary One action in a `wc-fab-menu`: a pill with an icon and a label.
 * @overview
 * <p>Use inside <code>wc-fab-menu</code>. The default slot holds the label and <code>icon</code>
 * names the leading icon. Listen for <code>click</code> to run the action; the menu closes
 * itself.</p>
 * @tags controls
 *
 * @example
 * ```html
 * <wc-fab-menu-item icon="edit">Note</wc-fab-menu-item>
 * ```
 */
export class FabMenuItem extends LitElement {
  static styles = [styles];

  /** @nocollapse */ // eslint-disable-next-line
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  /** Name of the leading icon. */
  @property({ type: String }) icon?: string;

  /** Disables the item. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Set by the menu: whether the item is shown. */
  @property({ type: Boolean, reflect: true }) shown = false;

  /** Set by the menu: its color set. */
  @property({ type: String, reflect: true }) color:
    | 'primary'
    | 'secondary'
    | 'tertiary' = 'primary';

  override render() {
    return html`<button
      class="item"
      type="button"
      ?disabled=${this.disabled}
      tabindex=${this.shown ? 0 : -1}
    >
      ${this.icon
        ? html`<wc-icon class="icon" name=${this.icon}></wc-icon>`
        : ''}
      <span class="label"><slot></slot></span>
    </button>`;
  }
}
