import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';

import {
  dispatchActivationClick,
  isActivationClick,
} from '@/__internal/utils/dispatch-event-utils.js';
import { observerSlotChangesWithCallback } from '@/__internal/utils/observe-slot-change.js';
import { createActivationGate } from '@/__internal/utils/activation-gate.js';
import { isLink } from '@/__internal/utils/is-link.js';
import '@/__internal/agent/toggle-surface.js';
import type { AgentToggleChangeEvent } from '@/__internal/agent/toggle-surface.js';
import { spread } from '@/__internal/directive/spread.js';

import styles from './tab.scss';
import type { Tabs } from './tabs.js';
import IndividualComponent from '@/individual-component.js';

/** An element that can point at the elements it controls (ARIA element reflection). */
type AriaControlsElement = HTMLElement & {
  ariaControlsElements?: Element[] | null;
};

/**
 * @label Tab
 * @tag wc-tab
 * @rawTag tab
 *
 * @summary One tab in a row of tabs, with an optional icon and badge; with a link address it navigates instead.
 * @overview
 * <p>A tab in a <code>wc-tabs</code> list renders a control with
 * <code>role="tab"</code> and <code>aria-selected</code>; inside a <code>wc-tab-group</code> the
 * control also points at its panel.</p>
 * <p>A tab with <code>href</code> is a link, not a tab: it renders a plain <code>&lt;a&gt;</code>
 * with <code>aria-current="page"</code> when selected. Tabs that navigate between pages are
 * navigation, so put link tabs in a <code>&lt;nav&gt;</code>.</p>
 *
 * @slot - The tab label.
 * @slot icon - An icon shown with the label.
 * @slot badge - A badge shown with the label.
 *
 * @example
 * ```html
 * <wc-tab selected>Tab Label</wc-tab>
 * ```
 * @tags navigation
 */
@IndividualComponent
export class Tab extends LitElement {
  // ── Static

  /** @nocollapse */ // eslint-disable-next-line
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static styles = [styles];

  // ── Properties

  /** Whether this is the chosen tab. Reflects to `aria-selected` (or `aria-current` on a link tab). */
  @property({ type: Boolean, reflect: true }) selected = false;

  /** Disables the tab: it can't be selected. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Why the tab is disabled; read to screen reader users. */
  @property({ type: String, attribute: 'disabled-reason' })
  disabledReason = '';

  /** Links the tab to the `wc-tab-panel` with the same `value`, and is sent in `change`. */
  @property({ type: String }) value?: string;

  /** ARIA attributes spread onto the inner control. */
  @property({ type: Object })
  configAria?: { [key: string]: any };

  /**
   * Sets or retrieves the window or frame at which to target content.
   */
  @property() target: string = '_self';

  /** The URL to link to. When set, the tab renders as a link for page navigation. */
  @property({ type: String, reflect: true }) href?: string;

  /**
   * Throttles activation by this many milliseconds: after a click, every click inside the delay
   * is swallowed, so neither `click` listeners nor `wc-tabs` see it. When unset (default), no
   * throttle is applied.
   */
  @property({ type: Number, attribute: 'throttle-delay' })
  throttleDelay?: number;

  /** The panel this tab controls; set by `wc-tab-group`. */
  @property({ attribute: false }) panel?: HTMLElement | null;

  // ── State

  @state() slotHasContent = false;

  @state() slotHasIcon = false;

  @state() slotHasBadge = false;

  // ── Queries

  @query('.tab-element') readonly tabElement!: HTMLElement | null;

  // ── Private fields

  #id = crypto.randomUUID();

  // ── Lifecycle

  constructor() {
    super();
    this.addEventListener('click', this.__handleHostClick);
  }

  override firstUpdated() {
    observerSlotChangesWithCallback(
      this.renderRoot.querySelector('slot:not([name])'),
      hasContent => {
        this.slotHasContent = hasContent;
      },
    );

    observerSlotChangesWithCallback(
      this.renderRoot.querySelector('slot[name="icon"]'),
      hasContent => {
        this.slotHasIcon = hasContent;
      },
    );

    observerSlotChangesWithCallback(
      this.renderRoot.querySelector('slot[name="badge"]'),
      hasContent => {
        this.slotHasBadge = hasContent;
      },
    );
  }

  override updated(changed: PropertyValues) {
    super.updated(changed);
    // The panel is in the light DOM and the control in this shadow root, so an id reference
    // cannot reach it; element reflection can (where the browser supports it).
    const control = this.tabElement as AriaControlsElement | null;
    if (control && 'ariaControlsElements' in control) {
      control.ariaControlsElements =
        this.panel && !isLink(this) ? [this.panel] : null;
    }
  }

  // ── Public

  override focus(options?: Parameters<HTMLElement['focus']>[0]) {
    this.tabElement?.focus(options);
  }

  override blur() {
    this.tabElement?.blur();
  }

  // ── Private

  /** Whether `throttle-delay` lets a click through now; opens a new delay when it does. */
  private readonly __throttleAllows = createActivationGate(
    () => this.throttleDelay,
  );

  /**
   * Host click listener. Every activation reaches it once: a click on the inner control
   * bubbling out, or a click fired at the host. A disabled link must not navigate, and a click
   * inside the `throttle-delay` window must not act; both are swallowed so no other listener
   * (including `wc-tabs`) sees them. A disabled link's click does not open a throttle window.
   */
  private __handleHostClick = (event: MouseEvent) => {
    if ((this.disabled && this.href) || !this.__throttleAllows()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    this.__dispatchClick(event);
  };

  __dispatchClick = (event: MouseEvent | KeyboardEvent) => {
    if (!isActivationClick(event) || !this.tabElement) {
      return;
    }

    this.focus();
    dispatchActivationClick(this.tabElement);
  };

  /**
   * An agent's `select`, made as a click is: the tab's own activation reaches `wc-tabs` and the
   * tab group. Choosing the tab already selected, or a disabled tab, does nothing.
   */
  private _handleAgentSelect(event: AgentToggleChangeEvent) {
    event.stopPropagation();
    if (!event.detail.value || this.selected || this.disabled) {
      event.preventDefault();
      return;
    }
    // A composed click on the host is an external click: the host's listener activates the
    // button and `wc-tabs` sees it, as it sees a person's.
    this.dispatchEvent(
      new MouseEvent('click', { bubbles: true, composed: true }),
    );
  }

  __getParentTabsVariant(): Tabs['variant'] {
    return (this.closest('wc-tabs') as Tabs | null)?.variant ?? 'primary';
  }

  __getDisabledReasonID() {
    return this.disabled && this.disabledReason
      ? `disabled-reason-${this.#id}`
      : nothing;
  }

  // ── Render helpers

  renderTabContent(variant: Tabs['variant']) {
    switch (variant) {
      case 'secondary':
        return this.renderSecondaryTabContent();
      case 'contained':
        return this.renderContainedTabContent();
      case 'filled':
        return this.renderFilledTabContent();
      case 'primary':
      default:
        return this.renderPrimaryTabContent();
    }
  }

  renderPrimaryTabContent() {
    return html`
      <wc-focus-ring class="focus-ring" for="button"></wc-focus-ring>
      <wc-elevation class="elevation"></wc-elevation>
      <div class="background"></div>
      <div class="outline"></div>
      <wc-ripple class="ripple"></wc-ripple>

      <div class="tab-content">
        <div class="icon-section">
          <slot name="badge"></slot>
          <slot name="icon"></slot>
        </div>
        <div class="slot-container">
          <slot></slot>
        </div>

        <div class="indicator"></div>
      </div>

      ${this.__renderDisabledReason()}
    `;
  }

  renderSecondaryTabContent() {
    return html`
      <wc-focus-ring class="focus-ring" for="button"></wc-focus-ring>
      <wc-elevation class="elevation"></wc-elevation>
      <div class="background"></div>
      <div class="outline"></div>
      <wc-ripple class="ripple"></wc-ripple>

      <div class="tab-content">
        <slot name="icon"></slot>

        <div class="slot-container">
          <slot></slot>
        </div>

        <slot name="badge"></slot>
      </div>

      <div class="indicator"></div>

      ${this.__renderDisabledReason()}
    `;
  }

  renderContainedTabContent() {
    return this.renderSegmentedTabContent();
  }

  renderFilledTabContent() {
    return this.renderSegmentedTabContent();
  }

  renderSegmentedTabContent() {
    return html`
      <wc-focus-ring class="focus-ring" for="button"></wc-focus-ring>
      <wc-elevation class="elevation"></wc-elevation>
      <div class="background"></div>
      <div class="outline"></div>
      <wc-ripple class="ripple"></wc-ripple>

      <div class="tab-content">
        <slot name="icon"></slot>

        <div class="slot-container">
          <slot></slot>
        </div>

        <slot name="badge"></slot>
      </div>

      ${this.__renderDisabledReason()}
    `;
  }

  __renderDisabledReason() {
    if (this.disabled && this.disabledReason)
      return html`<div
        id="disabled-reason-${this.#id}"
        role="tooltip"
        aria-label=${this.disabledReason}
        class="screen-reader-only"
      >
        ${this.disabledReason}
      </div>`;
    return nothing;
  }

  // ── Render

  render() {
    const variant = this.__getParentTabsVariant();

    const cssClasses = {
      tab: true,
      'tab-element': true,
      disabled: this.disabled,
      active: this.selected,
      [`variant-${variant}`]: true,
      'has-content': this.slotHasContent,
      'has-icon': this.slotHasIcon,
      'has-badge': this.slotHasBadge,
    };

    if (!isLink(this)) {
      return html`<peacock-agent-tab
        .selected=${this.selected}
        .disabled=${this.disabled}
        @selectedchange=${this._handleAgentSelect}
        ><button
          id="button"
          class=${classMap(cssClasses)}
          role="tab"
          aria-selected=${this.selected ? 'true' : 'false'}
          aria-describedby=${this.__getDisabledReasonID()}
          aria-disabled=${`${this.disabled}`}
          ?disabled=${this.disabled}
          ${spread({
            // Named for the agent bridge (ADR-030004): its name is the tab's label.
            'aria-label': this.textContent?.trim() || undefined,
            ...this.configAria,
          })}
        >
          ${this.renderTabContent(variant)}
        </button></peacock-agent-tab
      >`;
    }

    // A link tab navigates: it is a plain link, marked as the current page when selected.
    return html`<a
      class=${classMap(cssClasses)}
      id="button"
      href=${this.href}
      target=${this.target}
      aria-current=${this.selected ? 'page' : nothing}
      aria-describedby=${this.__getDisabledReasonID()}
      aria-disabled=${`${this.disabled}`}
      ${spread(this.configAria)}
    >
      ${this.renderTabContent(variant)}
    </a>`;
  }
}
