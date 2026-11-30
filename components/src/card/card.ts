import { LitElement, html, nothing } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import {
  dispatchActivationClick,
  isActivationClick,
} from '../__internal/utils/dispatch-event-utils.js';
import { isLink } from '@/__internal/utils/is-link.js';
import { observerSlotChangesWithCallback } from '@/__internal/utils/observe-slot-change.js';
import { throttle } from '@/__internal/utils/throttle.js';
import IndividualComponent from '@/individual-component.js';
import styles from './card.scss';
import colorStyles from './card-colors.scss';
import NativeHyperlinkMixin from '@/__internal/mixins/native-hyperlink-mixin.js';

type CardVariant = 'elevated' | 'filled' | 'outlined';

const DISABLED_REASON_ID = 'disabled-reason';

/**
 * @label Card
 * @tag wc-card
 * @rawTag card
 * @summary A surface that groups content and actions about one subject.
 *
 * @overview
 * <p>A card is <code>elevated</code> (the default), <code>filled</code> or <code>outlined</code>.
 * It adds no padding of its own: put text in <code>wc-card-content</code>, which can sit next to
 * edge-to-edge media.</p>
 * <p>Set <code>actionable</code> to make the whole card a single button that fires
 * <code>click</code>, or <code>href</code> (with <code>target</code>, <code>rel</code> and
 * <code>download</code>) to make it a link. The content of an actionable or link card names the
 * button or link, and anything focusable or clickable inside it stops responding, so don't put
 * buttons or links inside one; use a plain card with its own actions instead.
 * <code>throttle-delay</code> throttles activation.</p>
 * <p><code>disabled</code> dims the card. A static card's content becomes inert; an actionable or
 * link card stops responding to clicks and leaves the tab order. With <code>disabled-reason</code> it
 * stays focusable and screen readers read the reason with it.</p>
 *
 * @cssprop --card-container-shape - Corner radius of the card. Defaults to `--shape-corner-large`.
 * @cssprop --card-padding - Padding inside the card, around its children. Defaults to 0; `wc-card-content` adds its own padding.
 * @cssprop --card-gap - Gap between the card's children. Defaults to 0.
 *
 * @example
 * ```html
 * <wc-card variant="outlined">
 *   <wc-card-content>
 *     <h3 class="text-title-large">Title</h3>
 *     <p class="text-body-medium">Supporting text</p>
 *   </wc-card-content>
 * </wc-card>
 * ```
 */
@IndividualComponent
export class Card extends NativeHyperlinkMixin(LitElement) {
  // ── Static ────────────────────────────────────────────────────────────────

  static styles = [styles, colorStyles];

  // ── Properties ────────────────────────────────────────────────────────────

  /**
   * Visual style of the card: `elevated` (a raised surface with a shadow), `filled` (a tonal surface)
   * or `outlined` (a bordered surface). Defaults to `elevated`.
   */
  @property({ type: String, reflect: true })
  variant: CardVariant = 'elevated';

  /**
   * Dims the card. A static card's content becomes inert. An actionable or link card stops
   * responding to clicks and leaves the tab order, unless `disabled-reason` is set.
   */
  @property({ type: Boolean, reflect: true })
  disabled: boolean = false;

  /**
   * Makes the whole card a single button that fires `click`. Its content names the button, and
   * anything focusable or clickable inside it stops responding, so don't put buttons or links
   * inside an actionable card.
   */
  @property({ type: Boolean, reflect: true })
  actionable: boolean = false;

  /**
   * Why an actionable or link card is disabled. The card stays focusable and screen readers read
   * the reason with it.
   */
  @property({ attribute: 'disabled-reason' })
  disabledReason: string = '';

  /**
   * Delay in milliseconds for throttling activation of an actionable or link card. When unset
   * (default), no throttle is applied.
   */
  @property({ type: Number, attribute: 'throttle-delay' })
  throttleDelay?: number;

  /** Whether the default slot holds meaningful content. */
  @state()
  private slotHasContent = false;

  // ── Queries ───────────────────────────────────────────────────────────────

  @query('.card') readonly cardElement!: HTMLElement | null;

  // ── Constructor ───────────────────────────────────────────────────────────

  constructor() {
    super();
    // Look the handler up on every click, so the throttled version set in
    // firstUpdated() is the one that runs.
    this.addEventListener('click', event => this.__handleClick(event));
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  override firstUpdated() {
    if (typeof this.throttleDelay === 'number') {
      this.__dispatchClickWithThrottle = throttle(
        this.__dispatchClick,
        this.throttleDelay,
      );
    }
    observerSlotChangesWithCallback(
      this.renderRoot.querySelector('slot'),
      hasContent => {
        this.slotHasContent = hasContent;
      },
    );
  }

  // ── Private methods ───────────────────────────────────────────────────────

  __handleClick(event: MouseEvent | KeyboardEvent) {
    // A disabled card never activates, and consumer click listeners on it never run.
    if (this.disabled) {
      event.stopImmediatePropagation();
      event.preventDefault();
      return;
    }
    this.__dispatchClickWithThrottle(event);
  }

  __dispatchClickWithThrottle: (event: MouseEvent | KeyboardEvent) => void =
    event => {
      this.__dispatchClick(event);
    };

  __dispatchClick = (event: MouseEvent | KeyboardEvent) => {
    if (!isActivationClick(event) || !this.cardElement) {
      return;
    }

    this.focus();
    dispatchActivationClick(this.cardElement);
  };

  /** True when a disabled interactive card should stay focusable to expose its reason. */
  __isSoftDisabled() {
    return this.disabled && !!this.disabledReason;
  }

  __getDisabledReasonID() {
    return this.__isSoftDisabled() ? DISABLED_REASON_ID : undefined;
  }

  // ── Render helpers ────────────────────────────────────────────────────────

  renderDisabledReason() {
    if (!this.__isSoftDisabled()) return nothing;
    // aria-hidden keeps the reason out of the control's name (it sits inside the button or link);
    // aria-describedby still reads it as the description.
    return html`<div
      id=${DISABLED_REASON_ID}
      aria-hidden="true"
      role="tooltip"
      aria-label=${this.disabledReason}
      class="screen-reader-only"
    >
      ${this.disabledReason}
    </div>`;
  }

  renderCardElement(isLinkElement: boolean) {
    const interactive = this.actionable || isLinkElement;
    const cssClasses = {
      card: true,
      'card-element': true,
      [`variant-${this.variant}`]: true,
      actionable: interactive && !this.disabled,
      disabled: this.disabled,
      'has-content': this.slotHasContent,
    };
    if (!interactive) {
      return html`<div class=${classMap(cssClasses)} id="card">
        ${this.renderCardContent(false)}
      </div>`;
    }

    const softDisabled = this.__isSoftDisabled();
    const removedFromTabOrder = this.disabled && !softDisabled;

    if (!isLinkElement) {
      return html`<button
        class=${classMap(cssClasses)}
        id="card"
        type="button"
        aria-describedby=${ifDefined(this.__getDisabledReasonID())}
        aria-disabled=${ifDefined(this.disabled ? 'true' : undefined)}
        ?disabled=${removedFromTabOrder}
      >
        ${this.renderCardContent(true)} ${this.renderDisabledReason()}
      </button>`;
    }

    return html`<a
      class=${classMap(cssClasses)}
      id="card"
      href=${ifDefined(this.disabled ? undefined : this.href)}
      target=${ifDefined(this.disabled ? undefined : this.target)}
      rel=${ifDefined(this.disabled ? undefined : this.rel)}
      download=${ifDefined(this.disabled ? undefined : this.download)}
      role=${ifDefined(this.disabled ? 'link' : undefined)}
      tabindex=${removedFromTabOrder ? '-1' : '0'}
      aria-describedby=${ifDefined(this.__getDisabledReasonID())}
      aria-disabled=${ifDefined(this.disabled ? 'true' : undefined)}
    >
      ${this.renderCardContent(true)} ${this.renderDisabledReason()}
    </a>`;
  }

  /**
   * Renders the slotted content. Inside the button or link of an actionable or link card the
   * content stays in the accessibility tree, because it gives the control its name: `inert` would
   * remove it and leave screen readers announcing just "button" or "link". Instead, a slot with a
   * negative tabindex takes everything assigned to it out of sequential focus navigation, and
   * `.card-content` ignores the pointer (see card.scss). A disabled static card has no control to
   * name, so its content is simply inert.
   */
  renderCardContent(interactive: boolean) {
    return html`
      <div class="card-content">
        <div class="slot-container" ?inert=${!interactive && this.disabled}>
          <slot tabindex=${ifDefined(interactive ? '-1' : undefined)}></slot>
        </div>
      </div>
    `;
  }

  // ── Render ────────────────────────────────────────────────────────────────

  render() {
    return html`
      <wc-focus-ring class="focus-ring" for="card"></wc-focus-ring>
      <wc-elevation class="elevation"></wc-elevation>
      <div class="background"></div>
      <div class="outline"></div>
      <wc-ripple class="ripple" for="card"></wc-ripple>

      ${this.renderCardElement(isLink(this))}
    `;
  }
}
