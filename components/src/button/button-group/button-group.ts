import { html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import styles from './button-group.scss';
import { Button, ButtonColor } from '../button/button.js';
import { IconButton } from '../icon-button/icon-button.js';

/** How much a pressed button widens, as a fraction of its width. */
const PRESS_GROWTH = 0.15;

/** Longer than the fast spatial spring takes to settle. */
const SETTLE_MS = 450;

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  );
}

/**
 * @label Button Group
 * @tag wc-button-group
 * @rawTag button-group
 *
 * @summary A row of related buttons or icon buttons that share one size, color and style.
 *
 * @overview
 * <p>Put <code>wc-button</code> or <code>wc-icon-button</code> elements inside. The group passes
 * its <code>size</code> (<code>sm</code> by default), and its <code>color</code> and
 * <code>variant</code> when set, to every button, overriding what the buttons set themselves.</p>
 * <p>By default the buttons sit with a small gap between them. With <code>connected</code> they sit
 * 2px apart with rounded outer corners, for a set such as bold, italic and underline toggles.</p>
 * <p>Pressing a button widens it while its neighbours make room, on a spring (not with reduced
 * motion).</p>
 * <p>The group is layout only: it adds no group role, keyboard handling or selection, so each
 * button keeps its own focus stop and toggle state. For choosing one or several options from a
 * set use <code>wc-segmented-button-group</code>.</p>
 *
 * @example
 * ```html
 * <wc-button-group connected>
 *  <wc-icon-button toggle="true" shape="wide" selected>
 *    <wc-icon name="format_bold"></wc-icon>
 *  </wc-icon-button>
 *  <wc-icon-button toggle="true" shape="wide">
 *    <wc-icon name="format_italic"></wc-icon>
 *  </wc-icon-button>
 *  <wc-icon-button toggle="true" shape="wide">
 *    <wc-icon name="format_underlined"></wc-icon>
 *  </wc-icon-button>
 * </wc-button-group>
 * ```
 *
 * @tags controls
 */
class ButtonGroup extends LitElement {
  // Lit prefers CSS-in-JS for better performance and scoping.
  // If you prefer keeping the SCSS file, you'll need a build tool (like Vite or Webpack)
  // that can import .scss files as lit-css.
  static styles = [styles];

  static Button = Button;

  static IconButton = IconButton;

  /**
   * Button size.
   * Possible values are `"xs"`, `"sm"`, `"md"`, `"lg"`, `"xl"`. Defaults to `"sm"`.
   */
  @property({ reflect: true }) size: 'xs' | 'sm' | 'md' | 'lg' | 'xl' = 'sm';

  /**
   * Layout variant of the button group.
   * `"standard"` shows buttons with a small gap between them.
   * `"connected"` places buttons with a 2px gap;
   * rounded outer corners and middle buttons keep standard rounded corners.
   * Defaults to `"standard"`.
   */
  @property({ type: Boolean, reflect: true }) connected = false;

  /**
   * Color applied to all buttons in the group.
   * Possible values are `"primary"`, `"success"`, `"danger"`, `"warning"`, `"surface"`, `"on-surface"`.
   */
  @property({ reflect: true }) color?: ButtonColor;

  /**
   * Visual style applied to all buttons in the group.
   * Possible values are `"filled"`, `"tonal"`, `"outlined"`.
   */
  @property({ attribute: 'variant', reflect: true }) variant?:
    | 'filled'
    | 'tonal'
    | 'outlined';

  override updated() {
    this._syncButtonProperties();
  }

  // ── Press feedback (M3 Expressive) ─────────────────────────────────
  // While a button is pressed it widens by PRESS_GROWTH of its width and its neighbours give up
  // the same room, so the group keeps its overall width. Widths are set from a <style> in the
  // shadow root (`::slotted(:nth-child(n))`), so the buttons' own attributes stay untouched.

  private _pressStyle?: HTMLStyleElement;

  /** Widths at rest, measured on press and kept until the release has settled. */
  private _restWidths?: Map<HTMLElement, number>;

  private _settleTimer?: ReturnType<typeof setTimeout>;

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('pointerdown', this._onPointerDown);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('pointerdown', this._onPointerDown);
    this._removeReleaseListeners();
    clearTimeout(this._settleTimer);
  }

  private _onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || prefersReducedMotion()) return;
    const children = this._getSlottedElements();
    if (children.length < 2) return;
    const path = event.composedPath();
    const pressed = children.find(child => path.includes(child));
    if (!pressed || pressed.hasAttribute('disabled')) return;

    clearTimeout(this._settleTimer);
    if (!this._restWidths) {
      this._restWidths = new Map(
        children.map(child => [child, child.getBoundingClientRect().width]),
      );
    }
    const rest = this._restWidths;
    // Pin every button at its rest width first, so the change to the pressed widths animates.
    this._applyWidths(rest);

    const index = children.indexOf(pressed);
    const neighbours = [children[index - 1], children[index + 1]].filter(
      (child): child is HTMLElement =>
        !!child && !child.hasAttribute('disabled'),
    );
    if (neighbours.length === 0) return;
    const growth = (rest.get(pressed) ?? 0) * PRESS_GROWTH;
    const target = new Map(rest);
    target.set(pressed, (rest.get(pressed) ?? 0) + growth);
    neighbours.forEach(child =>
      target.set(child, (rest.get(child) ?? 0) - growth / neighbours.length),
    );
    requestAnimationFrame(() => this._applyWidths(target));

    window.addEventListener('pointerup', this._onRelease);
    window.addEventListener('pointercancel', this._onRelease);
  };

  private _onRelease = () => {
    this._removeReleaseListeners();
    const rest = this._restWidths;
    if (!rest) return;
    this._applyWidths(rest);
    // Once the spring has settled, hand the widths back to the layout.
    this._settleTimer = setTimeout(() => {
      this._restWidths = undefined;
      if (this._pressStyle) this._pressStyle.textContent = '';
    }, SETTLE_MS);
  };

  private _removeReleaseListeners() {
    window.removeEventListener('pointerup', this._onRelease);
    window.removeEventListener('pointercancel', this._onRelease);
  }

  private _applyWidths(widths: Map<HTMLElement, number>) {
    if (!this._pressStyle) {
      this._pressStyle = document.createElement('style');
      this.shadowRoot?.append(this._pressStyle);
    }
    const all = Array.from(this.children);
    this._pressStyle.textContent = Array.from(widths)
      .map(
        ([child, width]) =>
          `::slotted(:nth-child(${all.indexOf(child) + 1})) { width: ${width.toFixed(2)}px; min-width: 0; }`,
      )
      .join('\n');
  }

  private _getSlottedElements(): HTMLElement[] {
    const slot = this.shadowRoot?.querySelector('slot');
    return (slot?.assignedElements({ flatten: true }) ?? []) as HTMLElement[];
  }

  private _syncButtonProperties() {
    const children = this._getSlottedElements();
    children.forEach((child, index) => {
      ['color', 'variant', 'toggle', 'size'].forEach(prop => {
        // @ts-ignore
        if (this[prop] && prop in child) {
          // @ts-ignore
          (child as any)[prop] = this[prop];
        }
      });
    });
  }

  render() {
    return html`
      <slot @slotchange=${() => this._syncButtonProperties()}></slot>
    `;
  }
}

export default ButtonGroup;
