import { LitElement, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import {
  internals,
  mixinElementInternals,
} from '@/__internal/mixins/element-internals.js';
import { RovingFocusController } from '@/__internal/controllers/roving-focus-controller.js';
import styles from './toolbar.scss';
import colorStyles from './toolbar-colors.scss';

/** How far the page must scroll in one direction before a `hide-on-scroll` toolbar reacts, in pixels. */
const SCROLL_THRESHOLD = 8;

/** Slotted elements that separate groups and never take focus. */
const SEPARATOR_SELECTOR = 'wc-divider, hr, [role="separator"]';

/**
 * @label Toolbar
 * @tag wc-toolbar
 * @rawTag toolbar
 *
 * @summary A group of related actions, such as editor formatting controls.
 * @overview
 * <p>The toolbar groups related actions into one control. The <code>floating</code> variant
 * (default) is an elevated pill that sits over content, such as a canvas or a selection. The
 * <code>flat</code> variant has no container of its own, for embedding in existing chrome like a
 * card or editor header. Both variants lay their actions out horizontally or vertically.</p>
 *
 * <p>Render actions directly as children. Use a <code>wc-divider</code> to separate groups of
 * actions; in a horizontal toolbar give it <code>orientation="vertical"</code>.</p>
 *
 * <p>The toolbar follows the WAI-ARIA toolbar pattern: it is a single tab stop, and the arrow
 * keys along its orientation move focus between actions (Home and End jump to the first and last).
 * Disabled actions and dividers are skipped, and when the action that holds the tab stop becomes
 * disabled or hidden, the next enabled action (else the previous one) takes it over. Give the
 * toolbar an <code>aria-label</code>.</p>
 *
 * <p>With <code>hide-on-scroll</code>, a floating toolbar slides away while the page scrolls down
 * and comes back as soon as it scrolls up, the M3 Expressive behavior for a toolbar docked over
 * long content. It stays while focus is inside it.</p>
 *
 * @cssprop --toolbar-container-color - Background color of the toolbar.
 * @cssprop --toolbar-container-shape - Border radius of the floating toolbar.
 * @cssprop --toolbar-padding - Padding of the floating toolbar.
 * @cssprop --toolbar-gap - Gap between toolbar actions.
 * @cssprop --toolbar-icon-color - Color of icons inside the toolbar.
 * @cssprop --toolbar-content-color - Color of text inside the toolbar.
 * @cssprop --toolbar-hide-distance - How far a `hide-on-scroll` toolbar travels as it slides away. Defaults to 150% of its size; set it to clear a gap below a docked toolbar.
 * @cssprop --toolbar-wrap - `wrap` lets actions flow onto more lines when the toolbar is narrow. Defaults to `nowrap`.
 *
 * @example
 * ```html
 * <!-- Floating toolbar -->
 * <wc-toolbar aria-label="Formatting">
 *   <wc-icon-button variant="text" color="surface" aria-label="Undo"><wc-icon name="undo"></wc-icon></wc-icon-button>
 *   <wc-icon-button variant="text" color="surface" aria-label="Redo"><wc-icon name="redo"></wc-icon></wc-icon-button>
 *   <wc-divider orientation="vertical"></wc-divider>
 *   <wc-icon-button variant="tonal" aria-label="Bold"><wc-icon name="format_bold"></wc-icon></wc-icon-button>
 *   <wc-icon-button variant="text" color="surface" aria-label="Italic"><wc-icon name="format_italic"></wc-icon></wc-icon-button>
 * </wc-toolbar>
 * ```
 *
 * @example
 * ```html
 * <!-- Vertical floating toolbar -->
 * <wc-toolbar orientation="vertical" aria-label="Tools">
 *   <wc-icon-button variant="tonal" aria-label="Select"><wc-icon name="arrow_selector_tool"></wc-icon></wc-icon-button>
 *   <wc-icon-button variant="text" color="surface" aria-label="Draw"><wc-icon name="draw"></wc-icon></wc-icon-button>
 *   <wc-icon-button variant="text" color="surface" aria-label="Text"><wc-icon name="text_fields"></wc-icon></wc-icon-button>
 * </wc-toolbar>
 * ```
 *
 * @example
 * ```html
 * <!-- Flat toolbar inside existing chrome -->
 * <wc-toolbar variant="flat" aria-label="Row actions">
 *   <wc-icon-button variant="text" color="surface" aria-label="Edit"><wc-icon name="edit"></wc-icon></wc-icon-button>
 *   <wc-icon-button variant="text" color="surface" aria-label="Delete"><wc-icon name="delete"></wc-icon></wc-icon-button>
 * </wc-toolbar>
 * ```
 * @tags display
 */
export class Toolbar extends mixinElementInternals(LitElement) {
  // ── Static
  static styles = [styles, colorStyles];

  // ── Properties

  /**
   * Visual variant of the toolbar.
   * - `"floating"`: An elevated pill that floats over content (default).
   * - `"flat"`: No container, fill or elevation; for embedding in existing chrome.
   */
  @property({ type: String, reflect: true })
  variant: 'floating' | 'flat' = 'floating';

  /**
   * Orientation of the toolbar. It sets the layout direction and the arrow keys that move focus
   * (Left/Right for horizontal, Up/Down for vertical).
   */
  @property({ type: String, reflect: true })
  orientation: 'horizontal' | 'vertical' = 'horizontal';

  /**
   * Color scheme of a floating toolbar: `standard` (surface container, the default) or `vibrant`
   * (primary container), the M3 Expressive scheme for a toolbar that should stand out.
   */
  @property({ type: String, reflect: true })
  color: 'standard' | 'vibrant' = 'standard';

  /**
   * Raises the floating toolbar to a higher elevation. Has no effect on the flat variant.
   */
  @property({ type: Boolean, reflect: true })
  elevated: boolean = false;

  /**
   * Slides the toolbar away while the page, or any scroll container in it, scrolls down, and back
   * when it scrolls up. A horizontal toolbar moves down, a vertical one towards the end edge.
   */
  @property({ type: Boolean, attribute: 'hide-on-scroll', reflect: true })
  hideOnScroll = false;

  // ── State

  /** Whether `hide-on-scroll` has slid the toolbar away. */
  @state() private scrolledAway = false;

  // ── Private fields

  /** The toolbar's single tab stop, moved with the arrow keys along its orientation. */
  private readonly roving = new RovingFocusController(this, {
    items: () => this.__getItems(),
    orientation: () => this.orientation,
  });

  /**
   * Re-applies the tab stop when an action becomes disabled, aria-disabled or hidden, so it moves
   * to the next enabled action instead of leaving the toolbar out of the Tab order.
   */
  private readonly __actionStateObserver = new MutationObserver(() => {
    this.roving.sync();
  });

  /** Last scroll offset seen per scroll container, and where the current run of scrolling began. */
  private readonly __scrollOffsets = new WeakMap<
    EventTarget,
    { last: number; anchor: number }
  >();

  // ── Lifecycle

  override connectedCallback() {
    super.connectedCallback();
    // The role lives on the host so the host's aria-label names the toolbar.
    this[internals].role = 'toolbar';
    this.__actionStateObserver.observe(this, {
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'aria-disabled', 'hidden'],
    });
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.__actionStateObserver.disconnect();
    document.removeEventListener('scroll', this.__handleScroll, true);
  }

  override updated(changed: Map<string, unknown>) {
    if (changed.has('orientation')) {
      this[internals].ariaOrientation = this.orientation;
    }
    if (changed.has('hideOnScroll')) {
      // Capture catches scrolls of any container on the page, not only the document.
      if (this.hideOnScroll) {
        document.addEventListener('scroll', this.__handleScroll, {
          capture: true,
          passive: true,
        });
      } else {
        document.removeEventListener('scroll', this.__handleScroll, true);
        this.scrolledAway = false;
      }
    }
  }

  // ── Private methods

  /**
   * The actions, in slot order. Disabled and hidden ones are included: the roving controller skips
   * them, takes the tab stop off them and hands it to the next enabled action.
   */
  private __getItems(): HTMLElement[] {
    const slot = this.shadowRoot?.querySelector('slot');
    if (!slot) return [];
    return slot
      .assignedElements({ flatten: true })
      .filter(
        (el): el is HTMLElement =>
          el instanceof HTMLElement && !el.matches(SEPARATOR_SELECTOR),
      );
  }

  private __handleSlotChange = () => {
    this.roving.sync();
  };

  private __handleScroll = (event: Event) => {
    const target = event.target as Element | Document;
    // A scroll inside the toolbar itself, such as a wrapped overflow, is not page scrolling.
    if (target instanceof Node && this.contains(target)) return;
    const offset =
      target instanceof Document
        ? (target.scrollingElement?.scrollTop ?? 0)
        : target.scrollTop;
    // Before the first event there is no earlier offset: count from the top.
    const seen = this.__scrollOffsets.get(target) ?? { last: 0, anchor: 0 };
    // Start a new run whenever the direction flips, so a small reversal brings the toolbar back.
    const down = offset > seen.last;
    if (down !== seen.anchor < seen.last || offset === seen.last) {
      seen.anchor = seen.last;
    }
    seen.last = offset;
    this.__scrollOffsets.set(target, seen);

    const travelled = offset - seen.anchor;
    if (travelled > SCROLL_THRESHOLD && !this.matches(':focus-within')) {
      this.scrolledAway = true;
    } else if (travelled < -SCROLL_THRESHOLD || offset <= 0) {
      this.scrolledAway = false;
    }
  };

  // ── Render

  override render() {
    const floating = this.variant === 'floating';
    const cssClasses = {
      toolbar: true,
      [`variant-${this.variant}`]: true,
      [`orientation-${this.orientation}`]: true,
      elevated: floating && this.elevated,
      'scrolled-away': this.hideOnScroll && this.scrolledAway,
    };

    return html`
      <div
        class=${classMap(cssClasses)}
        @keydown=${this.roving.handleKeyDown}
        @focusin=${this.roving.handleFocusIn}
      >
        ${floating
          ? html`<wc-elevation class="elevation"></wc-elevation>`
          : nothing}
        <div class="background"></div>
        <div class="toolbar-content">
          <slot @slotchange=${this.__handleSlotChange}></slot>
        </div>
      </div>
    `;
  }
}
