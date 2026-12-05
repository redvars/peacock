import { html, LitElement, PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import styles from './navigation-rail.scss';
import { NavigationRailItem } from './navigation-rail-item.js';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { selectNavigationItem } from '@/__internal/navigation-item-base.js';

/**
 * @label Navigation Rail
 * @tag wc-navigation-rail
 * @rawTag navigation-rail
 *
 * @summary A vertical side navigation with a collapsed and an expanded form.
 * @overview
 * <p>Navigation rail provides access to primary destinations in an app on a vertical rail. It follows
 * Material 3 Expressive: the collapsed rail shows each icon with its label below it, the expanded rail
 * is wide and puts the label beside the icon in a full-width pill. Toggle between them with
 * <code>mode</code>; the width and the indicator move on the spatial spring.</p>
 * <p>Use a rail on medium and larger windows with 3–7 destinations, and switch to
 * <code>wc-navigation-bar</code> on compact windows. Clicking an item makes it the current one
 * (<code>aria-current="page"</code>) and fires <code>change</code>.</p>
 * <p>An expanded rail can be <code>modal</code>: it overlays the page above a scrim and closes
 * (fires <code>close</code> and returns to collapsed) on a scrim click or Escape. A modal rail
 * does not trap focus.</p>
 *
 * @slot - The rail items.
 * @slot menu - A menu button at the top, usually toggling `mode`.
 * @slot fab - A FAB or extended FAB below the menu button.
 * @slot header - Other content displayed above the rail items.
 * @slot footer - Content pinned to the bottom of the rail.
 *
 * @fires {CustomEvent<{value: string | undefined, index: number, item: NavigationRailItem}>} change - Dispatched when the user activates an item.
 * @fires {Event} close - Dispatched when a modal rail closes from a scrim click or Escape. The rail has already returned to `collapsed`.
 * @cssprop --nav-rail-width - Width of the collapsed rail. Defaults to 6rem (96dp).
 * @cssprop --nav-rail-expanded-width - Width of the expanded rail. Defaults to 13.75rem (220dp).
 * @cssprop --nav-rail-container-color - Background color of the rail. Defaults to surface color.
 * @cssprop --nav-rail-label-text-color - Text color of the rail container. Defaults to on-surface.
 * @cssprop --nav-rail-indicator-color - Color of the active indicator. Defaults to secondary-container.
 * @cssprop --nav-rail-indicator-shape - Shape (border-radius) of the active indicator. Defaults to full (pill).
 * @cssprop --nav-rail-indicator-width - Width of the active indicator in a collapsed rail. Defaults to 3.5rem (56dp).
 * @cssprop --nav-rail-indicator-height - Height of the active indicator in a collapsed rail. Defaults to 2rem (32dp).
 * @cssprop --nav-rail-inactive-icon-color - Color of inactive icons. Defaults to on-surface-variant.
 * @cssprop --nav-rail-active-icon-color - Color of active icons. Defaults to on-secondary-container.
 * @cssprop --nav-rail-inactive-label-color - Color of inactive labels. Defaults to on-surface-variant.
 * @cssprop --nav-rail-active-label-color - Color of active labels. Defaults to on-surface.
 *
 * @example
 * ```html
 * <wc-navigation-rail>
 *   <wc-navigation-rail-item current>
 *     <wc-icon slot="icon" name="home"></wc-icon>
 *     Home
 *   </wc-navigation-rail-item>
 *   <wc-navigation-rail-item>
 *     <wc-icon slot="icon" name="search"></wc-icon>
 *     Search
 *   </wc-navigation-rail-item>
 * </wc-navigation-rail>
 * ```
 * @tags navigation
 */
export class NavigationRail extends LitElement {
  // ── Static ───────────────────────────────────────────────────────────────

  static styles = [styles];

  static Item = NavigationRailItem;

  // ── Properties ───────────────────────────────────────────────────────────

  /**
   * Form of the navigation rail.
   * - `"collapsed"`: the narrow rail, each icon with its label below.
   * - `"expanded"`: the wide rail, the label beside the icon.
   */
  @property({ reflect: true }) mode: 'collapsed' | 'expanded' = 'collapsed';

  /** Hides the labels of a collapsed rail visually. They stay in each item's accessible name. */
  @property({ type: Boolean, reflect: true, attribute: 'icon-only' })
  iconOnly = false;

  /** Makes an expanded rail overlay the page above a scrim. Ignored while collapsed. */
  @property({ type: Boolean, reflect: true }) modal = false;

  /** Whether to show a divider between the top slots and the items. */
  @property({ type: Boolean, attribute: 'show-divider' }) showDivider = false;

  // ── State ────────────────────────────────────────────────────────────────

  /** True when the menu, fab or header slot has content. */
  @state() private hasTop = false;

  // ── Private fields ───────────────────────────────────────────────────────

  /** Peacock's strings for the default landmark label. */
  private readonly i18n = new I18nController(this);

  private readonly internals = this.attachInternals();

  /** The `aria-label` the rail set itself, so it follows the string table until the author sets one. */
  private defaultLabel?: string;

  // ── Lifecycle ────────────────────────────────────────────────────────────

  constructor() {
    super();
    this.internals.role = 'navigation';
  }

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('click', this.handleItemClick);
    this.addEventListener('keydown', this.handleKeydown);
    this.syncLabel();
  }

  override disconnectedCallback() {
    this.removeEventListener('click', this.handleItemClick);
    this.removeEventListener('keydown', this.handleKeydown);
    super.disconnectedCallback();
  }

  protected override willUpdate() {
    this.syncLabel();
  }

  protected override firstUpdated() {
    this.syncItems();
    this.syncTop();
  }

  protected override updated(changedProperties: PropertyValues<this>) {
    if (changedProperties.has('mode') || changedProperties.has('iconOnly')) {
      this.syncItems();
    }
  }

  // ── Public methods ───────────────────────────────────────────────────────

  /** Switches between the collapsed and the expanded form. */
  toggle() {
    this.mode = this.mode === 'expanded' ? 'collapsed' : 'expanded';
  }

  // ── Private methods ──────────────────────────────────────────────────────

  private get isModalOpen() {
    return this.modal && this.mode === 'expanded';
  }

  private handleItemClick = (event: Event) => {
    selectNavigationItem<NavigationRailItem>(
      this,
      event,
      'wc-navigation-rail-item',
    );
  };

  private handleKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.isModalOpen) {
      event.stopPropagation();
      this.closeModal();
    }
  };

  private closeModal() {
    this.mode = 'collapsed';
    this.dispatchEvent(new Event('close'));
  }

  /** Gives the landmark the default label unless the author set one. */
  private syncLabel() {
    const current = this.getAttribute('aria-label');
    if (current !== null && current !== this.defaultLabel) return;
    this.defaultLabel = this.i18n.t('mainNavigation');
    this.setAttribute('aria-label', this.defaultLabel);
  }

  private syncTop = () => {
    this.hasTop =
      this.querySelector(
        ':scope > [slot="menu"], :scope > [slot="fab"], :scope > [slot="header"]',
      ) !== null;
  };

  private getItems(): NavigationRailItem[] {
    return Array.from(
      this.querySelectorAll<NavigationRailItem>('wc-navigation-rail-item'),
    );
  }

  private syncItems = () => {
    const expanded = this.mode === 'expanded';
    for (const railItem of this.getItems()) {
      railItem.expanded = expanded;
      railItem.iconOnly = this.iconOnly;
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  render() {
    const cssClasses = {
      rail: true,
      [`mode-${this.mode}`]: true,
    };

    return html`
      ${this.isModalOpen
        ? /* Escape (handled on the host) is the keyboard route to close. */
          /* eslint-disable-next-line lit-a11y/click-events-have-key-events */
          html`<div class="scrim" @click=${this.closeModal}></div>`
        : ''}
      <div class=${classMap(cssClasses)}>
        <div class=${classMap({ top: true, 'has-content': this.hasTop })}>
          <slot name="menu" @slotchange=${this.syncTop}></slot>
          <slot name="fab" @slotchange=${this.syncTop}></slot>
          <slot name="header" @slotchange=${this.syncTop}></slot>
        </div>
        ${this.showDivider ? html`<wc-divider></wc-divider>` : ''}
        <div class="items" role="list">
          <slot @slotchange=${this.syncItems}></slot>
        </div>
        <div class="footer">
          <slot name="footer"></slot>
        </div>
      </div>
    `;
  }
}
