import { property } from 'lit/decorators.js';
import { IndicatorNavigationItem } from '@/__internal/indicator-navigation-item.js';

/**
 * @label Navigation Rail Item
 * @tag wc-navigation-rail-item
 * @rawTag navigation-rail-item
 *
 * @summary A destination in a navigation rail.
 * @overview
 * <p>In a collapsed rail it shows an icon inside the active-indicator pill with the label below;
 * in an expanded rail the pill spans the item with the label beside the icon. The current
 * item (<code>current</code>) gets the indicator and <code>aria-current="page"</code>. With
 * <code>href</code> it renders a link, otherwise a button.</p>
 *
 * @slot - The label.
 * @slot icon - The icon.
 * @slot active-icon - Icon shown instead of `icon` while the item is current, such as a filled variant.
 * @slot badge - Badge on the icon, such as a count. Overrides the `badge` attribute.
 *
 * @example
 * ```html
 * <wc-navigation-rail-item current>
 *   <wc-icon slot="icon" name="home"></wc-icon>
 *   Home
 * </wc-navigation-rail-item>
 * ```
 * @tags navigation
 */
export class NavigationRailItem extends IndicatorNavigationItem {
  // ── Properties ───────────────────────────────────────────────────────────

  /** Whether the parent rail is expanded: the label sits beside the icon. Set by the rail. */
  @property({ type: Boolean, reflect: true }) expanded = false;

  /**
   * Whether the label is hidden visually (the parent rail's `icon-only`). It stays in the
   * accessible name. Set by the rail.
   */
  @property({ type: Boolean, reflect: true, attribute: 'icon-only' })
  iconOnly = false;

  // ── Private fields ───────────────────────────────────────────────────────

  private readonly internals = this.attachInternals();

  // ── Lifecycle ────────────────────────────────────────────────────────────

  constructor() {
    super();
    // Each destination is a list item, so screen readers announce "item 2 of 5".
    this.internals.role = 'listitem';
  }

  // ── Protected methods ────────────────────────────────────────────────────

  protected override get labelHidden(): boolean {
    return this.iconOnly && !this.expanded;
  }

  protected override get expandedLayout(): boolean {
    return this.expanded;
  }
}
