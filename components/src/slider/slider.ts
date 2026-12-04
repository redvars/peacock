import { html, nothing } from 'lit';
import { property, state, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { styleMap } from 'lit/directives/style-map.js';
import type { FormRestoreState } from '@/__internal/mixins/form-associated.js';
import type { ScaleSize } from '@/__internal/utils/size.js';
import InputBase, { type ControlValidity } from '@/__internal/input-base.js';
import sliderStyles from './slider.scss';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { haptic } from '../__internal/utils/haptics.js';

let sliderCount = 0;

/** Handle half-width plus the gap on each side of it, in px (matches `--_handle-space`). */
const HANDLE_SPACE_PX = 8;

/** Room the inset icon needs on the active track: icon plus inset on both sides, in px. */
const ICON_ROOM = { md: 40, lg: 48, xl: 64 } as const;

/** Where the slider shows its value: on the thumb while it is used, after the track, or not. */
export type SliderValueLabel = 'thumb' | 'end' | 'none';

/**
 * @label Slider
 * @tag wc-slider
 * @rawTag slider
 *
 * @summary A track with a thumb the person drags to pick a number from a range.
 * @overview
 * <p>The slider is form-associated: its <code>value</code> is submitted under its <code>name</code>,
 * and <code>form.reset()</code> restores the starting value. Without a <code>value</code> it starts
 * at the middle of <code>min</code>–<code>max</code>, like a native range input.</p>
 * <p><code>label</code> is shown above the track, as on fields, and names the thumb; without it the
 * thumb is named "Slider". <code>value-text</code> (the <code>valueText</code> property) formats
 * the value for <code>aria-valuetext</code> and the visible value, for example
 * <code>v =&gt; `${v}%`</code>.</p>
 * <p><code>required</code> does not apply: a slider always has a value. <code>readonly</code> keeps
 * it focusable but its value cannot change.</p>
 * <p>The look follows Material 3 Expressive: a thick track split around a slim handle, a stop
 * dot at the end, five <code>size</code>s, and an optional <code>icon</code> inside the track.</p>
 * <p>Keyboard: the arrows move one step (ten with Shift), Page Up and Page Down move ten steps,
 * Home and End go to <code>min</code> and <code>max</code>.</p>
 *
 * @fires {CustomEvent<{value: number}>} input - Dispatched when the slider value changes during interaction.
 * @fires {CustomEvent<{value: number}>} change - Dispatched when the slider interaction ends.
 *
 * @example
 * ```html
 * <wc-slider label="Volume" min="0" max="100" value="50"></wc-slider>
 * ```
 * @tags input, form
 */
export class Slider extends InputBase {
  // ── Static ───────────────────────────────────────────────────────────────

  static styles = [sliderStyles];

  // ── Properties ───────────────────────────────────────────────────────────
  // `name` and `disabled` come from mixinFormAssociated; `readonly` and `required` from InputBase.

  /**
   * The minimum value of the slider.
   */
  @property({ type: Number }) min = 0;

  /**
   * The maximum value of the slider.
   */
  @property({ type: Number }) max = 100;

  /**
   * The current value of the slider. Defaults to the middle of `min`–`max`.
   */
  @property({ type: Number })
  get value(): number {
    return this.explicitValue ?? this.snapToStep((this.min + this.max) / 2);
  }

  set value(value: number | undefined | null) {
    const old = this.value;
    this.explicitValue =
      value === undefined || value === null || Number.isNaN(Number(value))
        ? undefined
        : Number(value);
    this.requestUpdate('value', old);
  }

  /**
   * The step increment for the slider.
   */
  @property({ type: Number }) step = 1;

  /** Label shown above the slider; also the thumb's accessible name. */
  @property({ type: String }) label = '';

  /** Help text shown below the slider. */
  @property({ type: String, attribute: 'helper-text' }) helperText = '';

  /** Shows the slider in its error state with `error-text`. */
  @property({ type: Boolean, reflect: true }) error = false;

  /** Error message shown below the slider while `error` is set; replaces the help text. */
  @property({ type: String, attribute: 'error-text' }) errorText = '';

  /**
   * Size of the track and handle, from the M3 Expressive scale: `xs` (16px track, the default),
   * `sm` (24px), `md` (40px), `lg` (56px) or `xl` (96px).
   */
  @property({ type: String, reflect: true }) size: ScaleSize = 'xs';

  /**
   * Name of an icon shown inside the track, at its start (`md` and larger). It sits on the active
   * part while it fits there, else just after the handle.
   */
  @property({ type: String }) icon?: string;

  /**
   * Where the value shows: `thumb` (on the thumb while it is used; the default), `end` (after the
   * track) or `none`.
   */
  @property({ type: String, attribute: 'value-label' })
  valueLabel: SliderValueLabel = 'thumb';

  /** Formats the value for `aria-valuetext` and the visible value. */
  @property({ attribute: false })
  valueText?: (value: number) => string;

  // ── State ────────────────────────────────────────────────────────────────

  /** True while the user is actively dragging the thumb. */
  @state() private isDragging = false;

  /** Width of the track in px, for placing the inset icon. */
  @state() private trackWidth = 0;

  private resizeObserver?: ResizeObserver;

  // ── Queries ──────────────────────────────────────────────────────────────

  @query('.slider-container') private container!: HTMLElement;

  @query('.thumb') private thumbElement!: HTMLElement;

  // ── Private fields ───────────────────────────────────────────────────────

  /** The value set by the consumer or the person; `undefined` means the midpoint. */
  private explicitValue?: number;

  /** Whether a value was given when first connected; reset returns to the midpoint otherwise. */
  private startedWithValue?: boolean;

  private readonly idPrefix = `wc-slider-${(sliderCount += 1)}`;

  /** Peacock's strings for the thumb label. */
  private readonly i18n = new I18nController(this);

  // ── Lifecycle ────────────────────────────────────────────────────────────

  override connectedCallback() {
    this.startedWithValue ??= this.explicitValue !== undefined;
    super.connectedCallback();
  }

  override firstUpdated() {
    this.resizeObserver = new ResizeObserver(([entry]) => {
      this.trackWidth = entry.contentRect.width;
    });
    this.resizeObserver.observe(this.container);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
  }

  // ── Public methods ───────────────────────────────────────────────────────

  override focus() {
    this.thumbElement?.focus();
  }

  override blur() {
    this.thumbElement?.blur();
  }

  // ── Form association ─────────────────────────────────────────────────────

  override formResetCallback() {
    super.formResetCallback();
    if (!this.startedWithValue) this.value = undefined;
  }

  protected override parseRestoreState(restored: FormRestoreState): unknown {
    const value = Number(restored);
    return typeof restored === 'string' && !Number.isNaN(value)
      ? value
      : this.value;
  }

  // ── Protected methods ────────────────────────────────────────────────────

  /** A slider always has a value in range, so only `setCustomValidity()` makes it invalid. */
  protected override computeValidity(): ControlValidity {
    return { flags: {}, message: '' };
  }

  protected override validityAnchor() {
    return this.thumbElement;
  }

  // ── Private methods ──────────────────────────────────────────────────────

  private get isInteractive(): boolean {
    return !this.disabled && !this.readonly;
  }

  /** Where the value shows, from `value-label`. */
  private get valuePlacement(): { thumb: boolean; end: boolean } {
    return {
      thumb: this.valueLabel === 'thumb',
      end: this.valueLabel === 'end',
    };
  }

  private formatValue(value: number): string {
    return this.valueText ? this.valueText(value) : String(value);
  }

  private emit(type: 'input' | 'change') {
    this.dispatchEvent(
      new CustomEvent(type, {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handleInput(event: MouseEvent | TouchEvent) {
    if (!this.isInteractive) return;

    const rect = this.container.getBoundingClientRect();
    const clientX =
      'touches' in event
        ? event.touches[0].clientX
        : (event as MouseEvent).clientX;

    // Calculate percentage relative to track width
    let percentage = (clientX - rect.left) / rect.width;
    percentage = Math.max(0, Math.min(1, percentage));

    const rawValue = this.min + percentage * (this.max - this.min);
    const steppedValue = this.snapToStep(rawValue);

    const oldValue = this.value;
    this.value = Math.max(this.min, Math.min(this.max, steppedValue));

    if (oldValue !== this.value) {
      // A tick per step on a stepped slider; a near-continuous one stays quiet.
      if ((this.max - this.min) / this.step <= 20) haptic('tick');
      this.emit('input');
    }
  }

  private onMouseDown(e: MouseEvent | TouchEvent) {
    if (!this.isInteractive) return;

    e.preventDefault();
    this.isDragging = true;

    // Add dragging class for CSS state
    this.container.classList.add('dragging');
    this.thumbElement.classList.add('dragging');

    this.handleInput(e);

    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('touchmove', this.onMouseMove, { passive: false });
    window.addEventListener('touchend', this.onMouseUp);
    window.addEventListener('touchcancel', this.onMouseUp);
  }

  private onMouseMove = (e: MouseEvent | TouchEvent) => {
    if (this.isDragging) {
      e.preventDefault();
      this.handleInput(e);
    }
  };

  private onMouseUp = () => {
    if (!this.isDragging) return;

    this.isDragging = false;
    this.container.classList.remove('dragging');
    this.thumbElement.classList.remove('dragging');

    this.emit('change');

    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('touchmove', this.onMouseMove);
    window.removeEventListener('touchend', this.onMouseUp);
    window.removeEventListener('touchcancel', this.onMouseUp);
  };

  /**
   * Rounds a value to the nearest step counted from `min`, like a native range input, so a slider
   * with `min="1" step="5"` lands on 1, 6, 11. Rounds away float noise from fractional steps.
   */
  private snapToStep(raw: number): number {
    if (!(this.step > 0)) return raw;
    const stepped =
      this.min + Math.round((raw - this.min) / this.step) * this.step;
    const decimals = Math.max(
      (String(this.step).split('.')[1] ?? '').length,
      (String(this.min).split('.')[1] ?? '').length,
    );
    return Number(stepped.toFixed(decimals));
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (!this.isInteractive) return;

    const increment = e.shiftKey ? this.step * 10 : this.step;
    const page = this.step * 10;
    const current = this.value;
    let newValue = current;

    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      newValue = Math.min(this.max, current + increment);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      newValue = Math.max(this.min, current - increment);
    } else if (e.key === 'PageUp') {
      newValue = Math.min(this.max, current + page);
    } else if (e.key === 'PageDown') {
      newValue = Math.max(this.min, current - page);
    } else if (e.key === 'Home') {
      newValue = this.min;
    } else if (e.key === 'End') {
      newValue = this.max;
    } else {
      return;
    }
    e.preventDefault();

    if (newValue !== current) {
      this.value = newValue;
      this.emit('input');
      this.emit('change');
    }
  }

  /** A suggestion for a slider is a number. */
  protected override writeSuggestionValue(value: unknown): void {
    this.value = Number(value);
  }

  // ── Render ───────────────────────────────────────────────────────────────

  /**
   * The inset icon: on the active part of the track while it fits there, else on the inactive part
   * just after the handle. Shown from `md` up, where the track is tall enough.
   */
  private renderIcon(percentage: number) {
    if (!this.icon || !['md', 'lg', 'xl'].includes(this.size)) return nothing;
    const iconSpace = ICON_ROOM[this.size as 'md' | 'lg' | 'xl'];
    const activeWidth = (percentage / 100) * this.trackWidth - HANDLE_SPACE_PX;
    const onActive = activeWidth >= iconSpace;
    return html`<wc-icon
      class=${classMap({ 'track-icon': true, 'on-active': onActive })}
      name=${this.icon}
      aria-hidden="true"
      style=${styleMap({
        left: onActive
          ? 'var(--_icon-inset)'
          : `calc(${percentage}% + var(--_handle-space) + var(--_icon-inset))`,
      })}
    ></wc-icon>`;
  }

  render() {
    const { value } = this;
    const range = this.max - this.min;
    const percentage = range > 0 ? ((value - this.min) / range) * 100 : 0;
    const placement = this.valuePlacement;
    const formatted = this.formatValue(value);
    const labelId = `${this.idPrefix}-label`;
    const descriptionId = `${this.idPrefix}-description`;
    const errorText = this.error ? this.errorText : this.validationText;
    const invalid = this.error || !!errorText;
    const description = errorText || this.suggestionReason || this.helperText;

    return html`
      <div
        class=${classMap({
          wrapper: true,
          [`size-${this.size}`]: true,
          disabled: this.disabled,
          readonly: this.readonly,
          error: invalid,
        })}
      >
        ${this.label
          ? this.labelWithSuggestion(
              html`<div class="label" id=${labelId}>${this.label}</div>`,
            )
          : this.suggestionBadge()}
        <div class="slider ${placement.end ? 'with-value' : ''}">
          <div
            class="slider-container ${this.disabled ? 'disabled' : ''}"
            @mousedown=${this.onMouseDown}
            @touchstart=${this.onMouseDown}
          >
            <div
              class="track track-active"
              style=${styleMap({
                width: `max(0px, calc(${percentage}% - var(--_handle-space)))`,
              })}
            ></div>
            <div
              class="track track-inactive"
              style=${styleMap({
                left: `calc(${percentage}% + var(--_handle-space))`,
              })}
            >
              ${percentage < 100 ? html`<span class="stop"></span>` : nothing}
            </div>
            ${this.renderIcon(percentage)}

            <div
              class="thumb"
              role="slider"
              aria-label=${this.label ? nothing : this.i18n.t('slider')}
              aria-labelledby=${this.label ? labelId : nothing}
              aria-describedby=${description ? descriptionId : nothing}
              tabindex="${this.disabled ? -1 : 0}"
              aria-valuemin=${this.min}
              aria-valuemax=${this.max}
              aria-valuenow=${value}
              aria-valuetext=${this.valueText ? formatted : nothing}
              aria-disabled=${this.disabled ? 'true' : nothing}
              aria-readonly=${this.readonly ? 'true' : nothing}
              aria-invalid=${invalid ? 'true' : nothing}
              style=${styleMap({
                left: `calc(${percentage}% - var(--_handle-width) / 2)`,
              })}
              @keydown=${this.handleKeyDown}
            >
              ${placement.thumb
                ? html`<div class="value-label">${formatted}</div>`
                : ''}
            </div>
          </div>

          ${placement.end
            ? html`<output class="value-display" aria-hidden="true"
                >${formatted}</output
              >`
            : ''}
        </div>
        ${description
          ? html`<div class="helper" id=${descriptionId}>${description}</div>`
          : nothing}
      </div>
    `;
  }
}
