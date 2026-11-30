import { html, LitElement, nothing, PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { sanitizeSvg } from '@/__internal/utils/sanitize-svg.js';
import { fetchSVG } from '../icon/datasource.js';

import styles from './svg.scss';
import IndividualComponent from '@/individual-component.js';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';

/**
 * @label SVG
 * @tag wc-svg
 * @rawTag svg
 * @summary An SVG image from a URL, drawn inline so it takes the text color, loaded once it scrolls into view.
 * @overview
 * <p>Renders an inline SVG fetched from a URL, with lazy loading via IntersectionObserver and an
 * optional click-to-preview lightbox.</p>
 * <ul>
 * <li><code>src</code> is the URL of the SVG. It is fetched when the element enters the viewport,
 * sanitized, and rendered inline; a placeholder shows until then.</li>
 * <li><code>alt</code> is the text alternative, as on a native <code>&lt;img&gt;</code>: with it
 * the SVG is <code>role="img"</code>; without it, it is decorative.</li>
 * <li><code>preview</code> opens the SVG enlarged in a modal lightbox on click. Focus moves to its
 * close button, Escape closes it, and focus returns to the SVG.</li>
 * <li><code>--svg-color</code>, or the inherited <code>color</code>, tints the SVG;
 * <code>--svg-size</code> sets its size.</li>
 * </ul>
 *
 * @cssprop --svg-color - Controls the fill color of the SVG.
 * @cssprop [--svg-size=1rem] - Controls the size of the SVG. Defaults to "1rem"
 *
 * @example
 * ```html
 * <wc-svg src="/icons/my-icon.svg" alt="My icon"></wc-svg>
 * ```
 */
@IndividualComponent
export class Svg extends LitElement {
  static styles = [styles];

  /** URL of the SVG asset to fetch and render inline. */
  @property({ type: String, reflect: true }) src = '';

  /**
   * Text alternative for the SVG, as `alt` on a native `<img>`. With it the SVG is `role="img"`
   * named by it; leave it empty for a decorative SVG.
   */
  @property() alt = '';

  /** Enable click-to-preview lightbox. */
  @property({ type: Boolean, reflect: true }) preview = false;

  /** True once the element has entered the viewport and the SVG fetch has been initiated. */
  @state() private _loaded = false;

  /** True when the lightbox preview overlay is visible. */
  @state() private _previewOpen = false;

  /** Sanitized inline SVG markup ready for rendering. */
  @state() private _svgContent: string = '';

  // ── Private fields ────────────────────────────────────────────────────────

  /** Monotonically incrementing token used to discard stale fetch results. */
  private _fetchId = 0;

  /** IntersectionObserver that triggers the SVG fetch when the element enters the viewport. */
  private _intersectionObserver: IntersectionObserver | null = null;

  /** Peacock's strings for the preview dialog labels. */
  private readonly i18n = new I18nController(this);

  disconnectedCallback() {
    super.disconnectedCallback();
    this._intersectionObserver?.disconnect();
  }

  firstUpdated() {
    this._setupIntersectionObserver();
  }

  updated(changedProperties: PropertyValues<this>) {
    if (changedProperties.has('src')) {
      // Reset lazy-load state so the new src is fetched when visible
      this._loaded = false;
      this._svgContent = '';
      this._setupIntersectionObserver();
    }
  }

  private _setupIntersectionObserver() {
    this._intersectionObserver?.disconnect();

    const wrapper = this.shadowRoot?.querySelector('.svg-wrapper');
    if (!wrapper) return;

    this._intersectionObserver = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) {
          this._loaded = true;
          this._intersectionObserver?.disconnect();
          this._fetchSvg();
        }
      },
      { rootMargin: '200px' },
    );

    this._intersectionObserver.observe(wrapper);
  }

  private async _fetchSvg() {
    if (!this.src) return;

    this._fetchId += 1;
    const currentId = this._fetchId;

    try {
      const raw = await fetchSVG(this.src);
      if (currentId !== this._fetchId) return;

      this._svgContent = raw ? sanitizeSvg(raw) : '';
    } catch {
      if (currentId === this._fetchId) {
        this._svgContent = '';
      }
    }
  }

  private _handleClick() {
    if (this.preview) {
      this._previewOpen = true;
      // Move focus into the dialog after render
      this.updateComplete.then(() => {
        const closeBtn =
          this.shadowRoot?.querySelector<HTMLElement>('.preview-close');
        closeBtn?.focus();
      });
    }
  }

  private _closePreview(e: Event) {
    e.stopPropagation();
    const wasOpen = this._previewOpen;
    this._previewOpen = false;
    if (wasOpen) {
      // Return focus to the trigger
      const trigger =
        this.shadowRoot?.querySelector<HTMLElement>('.svg-content');
      trigger?.focus();
    }
  }

  render() {
    return html`
      <div class="svg-wrapper">
        ${this._loaded && this._svgContent
          ? html`<div
              class="svg-content ${this.preview ? 'clickable' : ''}"
              role=${this.alt ? 'img' : 'presentation'}
              aria-label=${this.alt || nothing}
              @click=${this._handleClick}
            >
              ${unsafeSVG(this._svgContent)}
            </div>`
          : html`<span class="placeholder" aria-hidden="true"></span>`}
      </div>

      <div
        class="preview-overlay ${this._previewOpen ? 'open' : ''}"
        role="dialog"
        aria-modal="true"
        aria-label=${this.alt
          ? this.i18n.t('previewTitle')(this.alt)
          : this.i18n.t('svgPreview')}
        @click=${this._closePreview}
        @keydown=${(e: KeyboardEvent) =>
          e.key === 'Escape' && this._closePreview(e)}
      >
        <button
          class="preview-close"
          aria-label=${this.i18n.t('closePreview')}
          @click=${this._closePreview}
        >
          &#x2715;
        </button>
        <div
          class="preview-content"
          @click=${(e: Event) => e.stopPropagation()}
        >
          ${unsafeSVG(this._svgContent)}
        </div>
      </div>
    `;
  }
}
