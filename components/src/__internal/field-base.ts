import { html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';

import '@/__internal/agent/value-surface.js';
import type { AgentValueChangeEvent } from '@/__internal/agent/value-surface.js';
import { peacockString } from '@/__internal/i18n/strings.js';
import { registerTextField } from '@/__internal/implicit-submission.js';
import type { Size } from '@/__internal/utils/size.js';
import InputBase from '@/__internal/input-base.js';

/** Below this width, in pixels, a field's Suggested badge shows just the sparkle. */
const NARROW_FIELD_WIDTH = 320;

/** What a field component passes to `renderField()`. */
export interface FieldRenderOptions {
  /** Whether the field has a value; outlined fields float their label when it does. */
  populated: boolean;
  /** Overrides the field's own focus state, for fields whose popup keeps them active. */
  focused?: boolean;
  /** An error the control found itself, such as text that does not parse. */
  controlError?: string;
  /** Extra content before the control (after the `start` slot). */
  start?: unknown;
  /** Extra content after the control (after the `end` slot), such as a picker button. */
  end?: unknown;
  /** Character counter shown in the footer, such as `12/100`; empty or unset for none. */
  textCount?: string;
  /**
   * Whether an agent may offer a value to the control through the field's agent surface. `false`
   * for a control with its own surface, so it is not wrapped twice.
   */
  agent?: boolean;
}

let fieldCount = 0;

/**
 * Base class for Peacock's text-like fields (input, textarea, number, URL, select, date/time,
 * color). It adds the props every field shares (label, helper/error/warning text, variant, size,
 * clearable, `start`/`end` slots) and renders the `wc-field` frame.
 *
 * It also makes the inner control accessible across the shadow boundary: `fieldAria()` gives it
 * an accessible name from `label`, `aria-invalid` while an error shows, and `aria-describedby`
 * pointing at a hidden copy of the helper or error text in the same shadow root.
 *
 * Subclasses call `renderField(control, options)` in `render()`, spread `fieldAria()` onto the
 * native control, call `emitValue('input' | 'change')` instead of re-dispatching native events
 * (the field event contract: `CustomEvent<{ value }>`, bubbling and composed), and override
 * `clearValue()` if clearing means more than `value = ''`.
 */
export default abstract class FieldBase extends InputBase {
  // ── Properties ───────────────────────────────────────────────────────────

  /** Label shown above the field; also the control's accessible name. */
  @property({ type: String }) label = '';

  /** Hint shown inside the empty control. */
  @property({ type: String }) placeholder = '';

  /** Help text shown below the field. */
  @property({ type: String, attribute: 'helper-text' }) helperText = '';

  /** Shows the field in its error state with `error-text`. */
  @property({ type: Boolean }) error = false;

  /** Error message shown below the field while `error` is set; replaces the help text. */
  @property({ type: String, attribute: 'error-text' }) errorText = '';

  /** Shows the field in its warning state with `warning-text`. */
  @property({ type: Boolean }) warning = false;

  /** Warning message shown below the field while `warning` is set; replaces the help text. */
  @property({ type: String, attribute: 'warning-text' }) warningText = '';

  /** Visual variant of the field. */
  @property({ type: String }) variant: 'default' | 'filled' | 'outlined' =
    'default';

  /** Height of the field: `sm` (2.5rem, default), `md` (3.5rem) or `lg` (4rem). */
  @property({ type: String, reflect: true }) size: Size = 'sm';

  /** Shows a button that clears the value while the field has one. */
  @property({ type: Boolean }) clearable = false;

  /** ARIA attributes moved from the host onto the inner control. */
  @property({ type: Object }) configAria: Record<string, string> = {};

  // ── State ────────────────────────────────────────────────────────────────

  @state() protected focused = false;

  /** The field is too narrow for the Suggested badge's label; it shows just the sparkle. */
  @state() private __narrow = false;

  // ── Private fields ───────────────────────────────────────────────────────

  /** Id of the hidden description the inner control points at. */
  protected readonly fieldDescriptionId = `wc-field-description-${(fieldCount += 1)}`;

  /** A `tabindex` set on the host, moved to the inner control. */
  protected controlTabIndex?: string;

  /** Watches the field's width while it holds a suggestion, so the badge can shrink. */
  private __widthObserver?: ResizeObserver;

  // ── Lifecycle ────────────────────────────────────────────────────────────

  constructor() {
    super();
    // A single-line field keeps Enter in another field from submitting a form without a
    // submit button, as a second native text input would.
    if (this.singleLineTextField) registerTextField(this);
  }

  override connectedCallback() {
    super.connectedCallback();
    // `aria-*` and `tabindex` set on the host belong to the inner control; move them there.
    for (const attr of Array.from(this.attributes)) {
      if (attr.name.startsWith('aria-')) {
        this.configAria = { ...this.configAria, [attr.name]: attr.value };
        this.removeAttribute(attr.name);
      }
    }
    if (this.hasAttribute('tabindex')) {
      this.controlTabIndex = this.getAttribute('tabindex') ?? undefined;
      this.removeAttribute('tabindex');
    }
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.__widthObserver?.disconnect();
    this.__widthObserver = undefined;
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    // Only a field showing a suggestion pays for an observer.
    if (this.suggestionVisible && !this.__widthObserver) {
      this.__widthObserver = new ResizeObserver(([entry]) => {
        this.__narrow = entry.contentRect.width < NARROW_FIELD_WIDTH;
      });
      this.__widthObserver.observe(this);
    } else if (!this.suggestionVisible && this.__widthObserver) {
      this.__widthObserver.disconnect();
      this.__widthObserver = undefined;
    }
  }

  // ── Protected ────────────────────────────────────────────────────────────

  /**
   * Whether the Suggested badge always shows just the sparkle, whatever the width. A textarea
   * sets it: a label beside it would narrow every line of the text.
   */
  protected get suggestionBadgeIconOnly(): boolean {
    return false;
  }

  /**
   * Whether the field is a single-line text field, which counts like a native text input when
   * Enter decides whether to submit a form that has no submit button. Multi-line fields and
   * selects turn it off. Read in the constructor, so an override must not use instance fields.
   */
  protected get singleLineTextField(): boolean {
    return true;
  }

  /** Also invalid while the consumer's `error` is set. */
  protected override get showsUserInvalid(): boolean {
    return this.error || super.showsUserInvalid;
  }

  /**
   * The error text the field shows: the consumer's `error-text` while `error` is set, else an
   * error the control found itself, else the validation message once it should show.
   */
  protected fieldErrorText(controlError = ''): string {
    if (this.error) return this.errorText;
    return controlError || this.validationText;
  }

  /**
   * Attributes for the native control: accessible name, invalid state, description and the
   * host's `tabindex`, plus `configAria`. Spread them onto it with `spread(this.fieldAria())`.
   */
  protected fieldAria(controlError = ''): Record<string, string | undefined> {
    const invalid = this.error || !!this.fieldErrorText(controlError);
    return {
      tabindex: this.controlTabIndex,
      'aria-label': this.label || undefined,
      'aria-invalid': invalid ? 'true' : undefined,
      'aria-describedby': this.fieldDescription(controlError)
        ? this.fieldDescriptionId
        : undefined,
      ...this.configAria,
    };
  }

  /** Renders the `wc-field` frame around `control`, plus the hidden description. */
  protected renderField(
    control: unknown,
    options: FieldRenderOptions,
  ): TemplateResult {
    const errorText = this.fieldErrorText(options.controlError);
    const description = this.fieldDescription(options.controlError);
    // While a suggestion shows, its reason takes the helper text's place.
    const helperText = this.suggestionReason || this.helperText;
    return html`
      <wc-field
        label=${this.label}
        size=${this.size}
        variant=${this.variant}
        helper-text=${helperText}
        ?required=${this.required}
        ?disabled=${this.disabled}
        ?readonly=${this.readonly}
        ?skeleton=${this.skeleton}
        ?error=${this.error || !!errorText}
        error-text=${errorText}
        ?warning=${this.warning}
        warning-text=${this.warningText}
        text-count=${options.textCount ?? ''}
        ?populated=${options.populated}
        ?focused=${options.focused ?? this.focused}
        .host=${this}
        class="field"
      >
        <slot name="start" slot="field-start"></slot>
        ${options.start ?? nothing} ${this.agentWrap(control, options)}
        <slot name="end" slot="field-end"></slot>
        ${this.suggestionBadge({
          slot: 'field-end',
          iconOnly: this.__narrow || this.suggestionBadgeIconOnly,
        })}
        ${this.renderClearButton(options.populated)} ${options.end ?? nothing}
      </wc-field>
      ${description
        ? html`<span id=${this.fieldDescriptionId} hidden>${description}</span>`
        : nothing}
    `;
  }

  /** Wraps the control in the field's agent surface (ADR-030004), unless the field has its own. */
  private agentWrap(control: unknown, options: FieldRenderOptions) {
    if (options.agent === false) return control;
    return html`<agent-field
      .value=${this.agentValue()}
      .disabled=${this.disabled || !this.agentAvailable}
      .readOnly=${this.readonly}
      .required=${this.required}
      @valuechange=${this._handleAgentValue}
      >${control}</agent-field
    >`;
  }

  /** The value the agent surface reports. Fields whose value is not text override it. */
  protected agentValue(): unknown {
    return this.value ?? '';
  }

  /** Turns an agent's value into the field's own type, such as a number. */
  protected coerceAgentValue(value: unknown): unknown {
    return value;
  }

  private _handleAgentValue(event: AgentValueChangeEvent) {
    event.stopPropagation();
    if (!this.applyAgentValue(event.detail.value)) event.preventDefault();
  }

  /**
   * Offers an agent's value as a suggestion (ADR-030002): the field fills and marks it, and the
   * person commits it. Refused while the field is disabled or read-only, when AI is off or the
   * field is sensitive, or when it already holds that value.
   */
  protected applyAgentValue(value: unknown): boolean {
    if (this.disabled || this.readonly || !this.agentAvailable) return false;
    const next = this.coerceAgentValue(value);
    if (next === this.value) return false;
    this.suggestion = { value: next };
    return true;
  }

  /** Dispatches `input` or `change` with the current value: the field event contract. */
  protected emitValue(type: 'input' | 'change') {
    this.dispatchEvent(
      new CustomEvent(type, {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected override emitSuggestionValue() {
    this.emitValue('input');
    this.emitValue('change');
  }

  /** Clears the value for the clear button. Fields with another empty value override it. */
  protected clearValue() {
    this.value = '';
    this.emitValue('input');
    this.emitValue('change');
  }

  /** The counter text for a field with a `maxlength`: `12/100`, or '' when there is no limit. */
  protected characterCount(maxLength: number | null | undefined): string {
    if (typeof maxLength !== 'number' || !Number.isFinite(maxLength)) return '';
    if (maxLength < 0) return '';
    const count = String(this.value ?? '').length;
    return peacockString('characterCount')(count, maxLength);
  }

  /** Tracks focus of the inner control; bind it to the control's `focus` and `blur`. */
  protected handleFieldFocus = (event: FocusEvent) => {
    this.focused = event.type === 'focus';
  };

  // ── Private ──────────────────────────────────────────────────────────────

  /** The text the description carries: the error, else the warning, else the help. */
  private fieldDescription(controlError = ''): string {
    const errorText = this.fieldErrorText(controlError);
    if (errorText) return errorText;
    if (this.warning && this.warningText) return this.warningText;
    if (this.suggestionVisible) {
      return peacockString('aiSuggestedDescription')(this.suggestionReason);
    }
    return this.helperText;
  }

  private renderClearButton(populated: boolean) {
    if (!this.clearable || !populated || this.disabled || this.readonly) {
      return nothing;
    }
    return html`<wc-icon-button
      slot="field-end"
      class="clear-button"
      shape="round"
      variant="text"
      size="sm"
      aria-label=${peacockString('clear')}
      @click=${() => {
        this.clearValue();
        this.focus();
      }}
    >
      <wc-icon name="close"></wc-icon>
    </wc-icon-button>`;
  }
}
