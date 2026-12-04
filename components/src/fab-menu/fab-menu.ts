import { html, LitElement } from 'lit';
import { property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import styles from './fab-menu.scss';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { FabMenuItem } from './fab-menu-item.js';
import { haptic } from '../__internal/utils/haptics.js';

let fabMenuCount = 0;

/**
 * @label FAB Menu
 * @tag wc-fab-menu
 * @rawTag fab-menu
 * @summary A floating action button that opens into a short list of related actions.
 * @overview
 * <p>The M3 Expressive FAB menu. Put two to six <code>wc-fab-menu-item</code> elements inside.
 * Pressing the FAB morphs it into a round close button and springs the items in, nearest first.
 * Choosing an item, pressing Escape or clicking outside closes the menu.</p>
 * <p><code>icon</code> sets the FAB's icon (<code>add</code> by default) and <code>label</code> its
 * accessible name. <code>color</code> picks the color set: <code>primary</code> (default),
 * <code>secondary</code> or <code>tertiary</code>. Items line up at the end of the FAB, or at its
 * start with <code>align="start"</code>.</p>
 * <p>The FAB is a button with <code>aria-expanded</code>. When the menu opens from the keyboard,
 * focus moves to the first item; closing returns it to the FAB.</p>
 * @tags controls
 *
 * @fires {CustomEvent<{open: boolean}>} toggle - Dispatched when the menu opens or closes.
 *
 * @example
 * ```html
 * <wc-fab-menu label="Create">
 *   <wc-fab-menu-item icon="edit">Note</wc-fab-menu-item>
 *   <wc-fab-menu-item icon="checklist">List</wc-fab-menu-item>
 *   <wc-fab-menu-item icon="image">Image</wc-fab-menu-item>
 * </wc-fab-menu>
 * ```
 */
export class FabMenu extends LitElement {
  static styles = [styles];

  static Item = FabMenuItem;

  /** Whether the menu is open. */
  @property({ type: Boolean, reflect: true }) open = false;

  /** Icon of the closed FAB. */
  @property({ type: String }) icon = 'add';

  /** Accessible name of the FAB. Defaults to "Open menu". */
  @property({ type: String }) label?: string;

  /** Color set of the FAB and the items. */
  @property({ type: String, reflect: true }) color:
    | 'primary'
    | 'secondary'
    | 'tertiary' = 'primary';

  /** Which edge the items line up with. */
  @property({ type: String, reflect: true }) align: 'start' | 'end' = 'end';

  @query('.fab') private _fab?: HTMLButtonElement;

  private readonly _i18n = new I18nController(this);

  private readonly _listId = `wc-fab-menu-${(fabMenuCount += 1)}`;

  /** Whether the last open came from the keyboard, so focus moves into the list. */
  private _openedByKeyboard = false;

  override disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('pointerdown', this._onOutside, true);
  }

  /** Opens the menu. */
  show() {
    this._setOpen(true);
  }

  /** Closes the menu. */
  hide() {
    this._setOpen(false);
  }

  private _items(): FabMenuItem[] {
    return Array.from(this.children).filter(
      (el): el is FabMenuItem => el instanceof FabMenuItem,
    );
  }

  private _setOpen(open: boolean) {
    if (this.open === open) return;
    this.open = open;
    if (open) haptic('confirm');
    this.dispatchEvent(
      new CustomEvent('toggle', {
        detail: { open },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected override updated(changed: Map<string, unknown>) {
    if (changed.has('open') || changed.has('color')) this._syncItems();
    if (!changed.has('open')) return;
    if (this.open) {
      document.addEventListener('pointerdown', this._onOutside, true);
      if (this._openedByKeyboard) {
        this._items()
          .find(item => !item.disabled)
          ?.focus();
      }
    } else {
      document.removeEventListener('pointerdown', this._onOutside, true);
      if (changed.get('open') && this.matches(':focus-within')) {
        this._fab?.focus();
      }
    }
  }

  /** Tells each item whether it is shown, its stagger delay, and the color set. */
  private _syncItems() {
    const items = this._items();
    items.forEach((item, index) => {
      Object.assign(item, { shown: this.open, color: this.color });
      // The item nearest the FAB (the last one) moves first.
      item.style.setProperty(
        '--_fab-menu-delay',
        `${(items.length - 1 - index) * 30}ms`,
      );
    });
  }

  private _onOutside = (event: PointerEvent) => {
    if (!event.composedPath().includes(this)) this.hide();
  };

  private _onFabClick(event: MouseEvent) {
    // A click with no pointer position came from the keyboard (Enter or Space).
    this._openedByKeyboard = event.detail === 0;
    this._setOpen(!this.open);
  }

  private _onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && this.open) {
      event.stopPropagation();
      this.hide();
      this._fab?.focus();
    }
  }

  private _onItemClick(event: Event) {
    const item = event
      .composedPath()
      .find((el): el is FabMenuItem => el instanceof FabMenuItem);
    if (item && !item.disabled) this.hide();
  }

  override render() {
    const name = this.label || this._i18n.t('openMenu');
    // Clicks on the group bubble up from the items' own buttons, which handle the keyboard.
    /* eslint-disable lit-a11y/click-events-have-key-events */
    return html`
      <div
        class=${classMap({ 'fab-menu': true, open: this.open })}
        @keydown=${this._onKeyDown}
      >
        <div
          class="items"
          id=${this._listId}
          role="group"
          aria-label=${name}
          ?inert=${!this.open}
          @click=${this._onItemClick}
        >
          <slot @slotchange=${this._syncItems}></slot>
        </div>
        <button
          class="fab"
          type="button"
          aria-label=${this.open ? this._i18n.t('close') : name}
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls=${this._listId}
          @click=${this._onFabClick}
        >
          <wc-icon class="icon icon-open" name=${this.icon}></wc-icon>
          <wc-icon class="icon icon-close" name="close"></wc-icon>
        </button>
      </div>
    `;
    /* eslint-enable lit-a11y/click-events-have-key-events */
  }
}
