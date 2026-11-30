import { html, LitElement, nothing } from 'lit';
import { property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import IndividualComponent from '@/individual-component.js';
import type { ARIAMixinStrict } from '@/__internal/aria/aria.js';
import { mixinDelegatesAria } from '@/__internal/aria/delegate.js';
import '@/__internal/agent/toggle-surface.js';
import type { AgentToggleChangeEvent } from '@/__internal/agent/toggle-surface.js';
import { MenuTriggerController } from '@/__internal/menu-trigger-controller.js';
import type { OverlayPlacement } from '@/__internal/utils/placement.js';
import styles from './dropdown-button.scss';
import type { Menu, MenuFocusTarget } from '../menu/menu/menu.js';

/**
 * @label Dropdown Button
 * @tag wc-dropdown-button
 * @rawTag dropdown-button
 *
 * @summary A button that opens a menu of actions or options.
 * @overview
 * <p>Clicking the button opens its menu, and clicking it again closes it.</p>
 * <p>An <code>aria-label</code> on the dropdown button names its button. Give one to a dropdown
 * button that shows only an icon.</p>
 *
 * @cssprop --dropdown-button-container-shape: Defines the border radius of the dropdown button container shape.
 *
 * @fires {CustomEvent} open - Dispatched after the menu opens.
 * @fires {CustomEvent<{reason: 'escape' | 'light-dismiss' | 'action' | 'api'}>} close - Dispatched after the menu closes: an item pick is `action`, Escape `escape`, a press outside or Tab `light-dismiss`, `close()` `api`.
 *
 * @example
 * ```html
 * <wc-dropdown-button>
 *   Actions
 *   <wc-menu-item slot="menu">Edit</wc-menu-item>
 *   <wc-menu-item slot="menu">Delete</wc-menu-item>
 * </wc-dropdown-button>
 * ```
 * @tags controls
 */
@IndividualComponent
export class DropdownButton extends mixinDelegatesAria(LitElement) {
  static override styles = [styles];

  /**
   * Button size.
   * Possible values are `"xs"`, `"sm"`, `"md"`, `"lg"`, `"xl"`. Defaults to `"sm"`.
   */
  @property({ reflect: true }) size: 'xs' | 'sm' | 'md' | 'lg' | 'xl' = 'sm';

  /**
   * The visual style of the dropdown button.
   *
   * Possible variant values:
   * `"filled"` is a filled button.
   * `"outlined"` is an outlined button.
   * `"text"` is a transparent button.
   * `"tonal"` is a light color button.
   * `"elevated"` is an elevated button.
   */
  @property({ reflect: true }) variant:
    | 'elevated'
    | 'filled'
    | 'tonal'
    | 'outlined'
    | 'text' = 'filled';

  /**
   * Defines the primary color of the dropdown button.
   */
  @property({ reflect: true }) color:
    | 'primary'
    | 'secondary'
    | 'tertiary'
    | 'success'
    | 'danger'
    | 'warning'
    | 'surface'
    | 'on-surface' = 'primary';

  /**
   * Whether the dropdown button is disabled.
   */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /**
   * Where the menu opens relative to the button: `top`, `bottom`, `start` or `end`, optionally
   * followed by `-start` or `-end` (ADR-030001). `start` and `end` follow the writing direction.
   * Defaults to `"bottom-start"`.
   */
  @property({ reflect: true }) placement: OverlayPlacement = 'bottom-start';

  /** Visual variant of the menu: one surface (`"standard"`) or segmented groups (`"expressive"`). */
  @property({ attribute: 'menu-variant' }) menuVariant:
    | 'standard'
    | 'expressive' = 'standard';

  @query('.trigger-button') private readonly _triggerButton?: HTMLElement;

  @query('wc-menu') private readonly _menu?: Menu;

  /** Opens and closes the menu and fires `open` / `close`. */
  private readonly _trigger = new MenuTriggerController(this, {
    menu: () => this._menu,
    disabled: () => this.disabled,
    idPrefix: 'dropdown-menu',
  });

  override focus() {
    this._triggerButton?.focus();
  }

  /** Opens the menu and focuses its first (or last) item. */
  show(focusTarget: MenuFocusTarget = 'first') {
    this._trigger.show(focusTarget);
  }

  /** Closes the menu. */
  close() {
    this._trigger.close();
  }

  /** An agent's open or close, made as the trigger's `show()` or `close()` makes it. */
  private _handleAgentOpen(event: AgentToggleChangeEvent) {
    event.stopPropagation();
    if (this.disabled || event.detail.value === this._trigger.open) {
      event.preventDefault();
      return;
    }
    if (event.detail.value) this._trigger.show();
    else this._trigger.close();
  }

  /** The text the button shows, which names it for the agent bridge when no label is set. */
  private _agentName(): string {
    return Array.from(this.childNodes)
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent ?? '')
      .join('')
      .trim();
  }

  override render() {
    const buttonClasses = {
      'trigger-button': true,
      active: this._trigger.open,
      disabled: this.disabled,
    };

    return html`
      <peacock-agent-dropdown
        .open=${this._trigger.open}
        .disabled=${this.disabled}
        @openchange=${this._handleAgentOpen}
        ><wc-button
          class=${classMap(buttonClasses)}
          size=${this.size}
          variant=${this.variant}
          color=${this.color}
          trailing-icon
          ?disabled=${this.disabled}
          aria-label=${(this as ARIAMixinStrict).ariaLabel ||
          this._agentName() ||
          nothing}
          aria-haspopup="menu"
          aria-expanded=${String(this._trigger.open)}
          @click=${this._trigger.handleTriggerClick}
          @keydown=${this._trigger.handleTriggerKeyDown}
        >
          <slot></slot>
          <wc-icon
            slot="icon"
            name="arrow_drop_down"
            class="dropdown-icon"
            aria-hidden="true"
          ></wc-icon> </wc-button
      ></peacock-agent-dropdown>

      <wc-menu
        id=${this._trigger.menuId}
        .placement=${this.placement}
        variant=${this.menuVariant}
        @open=${this._trigger.handleMenuOpen}
        @close=${this._trigger.handleMenuClose}
      >
        <slot name="menu"></slot>
      </wc-menu>
    `;
  }
}
