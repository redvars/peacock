import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { styleMap } from 'lit/directives/style-map.js';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { isRtl } from '@/__internal/i18n/locale.js';
import styles from './carousel.scss';

/** Detail of the `change` event. */
export interface CarouselChangeDetail {
  /** The first slide in view, from 0. */
  index: number;
}

/**
 * Hero slides: small while they peek in at the end, full size once they reach the start, then a
 * little smaller as they leave. Written here because Sass cannot parse timeline-range selectors.
 */
const heroKeyframes = css`
  @keyframes carousel-hero {
    entry 0% {
      scale: 0.82;
    }
    contain 100% {
      scale: 1;
    }
    exit 100% {
      scale: 0.9;
    }
  }
`;

/** Width of the small items at the end of a multi-browse carousel, in pixels. */
const SMALL_ITEM = 56;

/** Below this width a multi-browse carousel shows a large and a small item, without a medium one. */
const MULTI_BROWSE_THREE_ITEMS = 480;

/** Share of the room left after the small item that the large item takes. */
const LARGE_SHARE = 0.65;

interface Keyline {
  /** Where the slide is drawn, from the start edge, in pixels. */
  at: number;
  /** How wide it is drawn. */
  width: number;
}

/** A slide is never drawn narrower than this, so `per-view` drops on narrow screens. */
const MIN_SLIDE_WIDTH = 240;

/** With more pages than this, a "3 of 9" counter replaces the picker buttons. */
const MAX_PICKERS = 7;

/** How long the track must be still before a scroll counts as settled, in milliseconds. */
const SETTLE_DELAY = 100;

/** Marks a slide name the carousel wrote, so it can rewrite it and leave the app's own alone. */
const OWN_LABEL = 'data-carousel-label';

/**
 * @label Carousel
 * @tag wc-carousel
 * @rawTag carousel
 *
 * @summary A row of slides shown one or a few at a time, with previous and next buttons and pickers.
 * @overview
 * <p>Carousel shows its children as slides, <code>per-view</code> at a time, for screenshots on a
 * product page or a row of testimonials. The slides scroll with snap points, so touch swipe,
 * trackpads and the scroll wheel work as they do anywhere else, and previous, next and picker
 * buttons sit under them. With more than seven pages a "3 of 9" counter replaces the pickers.</p>
 * <p>Each slide is never narrower than 15rem, so a carousel of three drops to two and then one as its
 * container narrows. Slides out of view are <code>inert</code>, so Tab never reaches a link the
 * person cannot see.</p>
 * <p>Slides do not move on their own unless you set <code>autoplay</code>, and then a button to stop
 * them comes first in the controls. Rotation pauses while the pointer rests on the carousel or focus
 * is inside it, stops for good when the person uses any control, and does not start at all when the
 * person asks for reduced motion.</p>
 *
 * @slot - The slides: any elements, one per slide. Give a slide an `aria-label` to name it; otherwise it is named "2 of 5".
 *
 * @csspart base - The carousel region.
 * @csspart track - The scrolling row of slides.
 * @csspart controls - The row of buttons under the slides.
 *
 * @cssprop --carousel-gap - Space between slides. Defaults to `--spacing-200`.
 * @cssprop --carousel-peek - With `layout="hero"`, how much of the next slide shows. Defaults to 25%.
 * @cssprop --carousel-slide-shape - With `layout="hero"` or `layout="multi-browse"`, the slides' corner radius. Defaults to var(--shape-corner-extra-large).
 *
 * @fires {CustomEvent<CarouselChangeDetail>} change - Dispatched when the slides in view change because the person used a control or scrolled, or autoplay moved on.
 *
 * @example
 * ```html
 * <wc-carousel label="Testimonials" per-view="3">
 *   <blockquote>We moved our incident process off spreadsheets in a week.</blockquote>
 *   <blockquote>Our customer portal runs on the same rules as the agents' workspace.</blockquote>
 *   <blockquote>Self-hosting took one command and a coffee.</blockquote>
 * </wc-carousel>
 * ```
 * @example
 * ```html
 * <wc-carousel label="Product screenshots" autoplay loop>
 *   <img src="/img/workspace.webp" alt="The ITSM workspace" />
 *   <img src="/img/portal.webp" alt="The customer portal" />
 * </wc-carousel>
 * ```
 * @tags media layout
 */
export class Carousel extends LitElement {
  // ── Static ───────────────────────────────────────────────────────────────

  static styles = [styles, heroKeyframes];

  // ── Properties ───────────────────────────────────────────────────────────

  /** What the slides are, such as "Testimonials": the name of the carousel region. */
  @property({ reflect: true })
  label = '';

  /** How many slides show at once. Fewer show when the carousel is too narrow for them. */
  @property({ type: Number, attribute: 'per-view', reflect: true })
  perView = 1;

  /** The first slide in view, from 0. */
  @property({ type: Number, reflect: true })
  index = 0;

  /** Whether previous and next wrap around from the last page to the first and back. */
  @property({ type: Boolean, reflect: true })
  loop = false;

  /** Whether the slides move on by themselves. A stop button comes first in the controls. */
  @property({ type: Boolean, reflect: true })
  autoplay = false;

  /** How long each page shows while `autoplay` runs, in milliseconds. */
  @property({ type: Number })
  interval = 5000;

  /**
   * `default` lays out `per-view` equal slides. `hero` is the M3 Expressive hero layout: one large
   * slide with the next one peeking in at the end, rounded corners, and slides that grow as they
   * scroll into place. `multi-browse` is the M3 Expressive multi-browse layout: a large slide, then a
   * medium and a small one, and slides grow and shrink as they scroll through those places. Both
   * page one slide at a time and ignore `per-view`. Browsers without scroll-driven animations show
   * `multi-browse` slides at the large size.
   */
  @property({ type: String, reflect: true })
  layout: 'default' | 'hero' | 'multi-browse' = 'default';

  // ── State ────────────────────────────────────────────────────────────────

  @state() private slideCount = 0;

  /** How many slides fit: `per-view`, or fewer when the carousel is narrow. */
  @state() private visible = 1;

  /** Whether autoplay rotates the slides: off once the person stops it or uses a control. */
  @state() private rotating = false;

  /** Whether the pointer or focus is inside, which pauses rotation. */
  @state() private held = false;

  // ── Queries ──────────────────────────────────────────────────────────────

  @query('.track') private readonly track?: HTMLElement;

  // ── Private fields ───────────────────────────────────────────────────────

  private readonly i18n = new I18nController(this);

  private slides: HTMLElement[] = [];

  /** Whether the person started rotation with the button, so hover and focus no longer pause it. */
  private startedByPerson = false;

  /** Whether the person stopped rotation or used a control, so autoplay never starts again. */
  private stoppedByPerson = false;

  /** Whether the next `index` update came from scrolling, so it needs no scroll of its own. */
  private indexFromScroll = false;

  /** Whether the next scroll to `index` is animated. */
  private smoothScroll = false;

  private timer?: ReturnType<typeof setInterval>;

  /** Holds the multi-browse keyframes, which depend on the carousel's width. */
  private multiBrowseStyle?: HTMLStyleElement;

  /** Scroll distance from one multi-browse slide to the next, in pixels. 0 in other layouts. */
  private multiBrowseStep = 0;

  private settleTimer?: ReturnType<typeof setTimeout>;

  private readonly resizeObserver = new ResizeObserver(() =>
    this.syncVisible(),
  );

  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  // ── Lifecycle ────────────────────────────────────────────────────────────

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('pointerenter', this.handlePointerEnter);
    this.addEventListener('pointerleave', this.handlePointerLeave);
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('focusout', this.handleFocusOut);
  }

  override disconnectedCallback() {
    this.removeEventListener('pointerenter', this.handlePointerEnter);
    this.removeEventListener('pointerleave', this.handlePointerLeave);
    this.removeEventListener('focusin', this.handleFocusIn);
    this.removeEventListener('focusout', this.handleFocusOut);
    this.resizeObserver.disconnect();
    this.stopTimer();
    clearTimeout(this.settleTimer);
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues<this>) {
    super.willUpdate(changed);
    if (changed.has('autoplay')) {
      this.rotating =
        this.autoplay && !this.stoppedByPerson && !this.reducedMotion.matches;
    }
    const clamped = this.clamp(this.index);
    if (clamped !== this.index) this.index = clamped;
  }

  protected override firstUpdated() {
    if (this.track) this.resizeObserver.observe(this.track);
  }

  // Untyped, because it reads private state.
  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    if (changed.has('layout') && changed.get('layout') !== undefined) {
      this.syncVisible();
    }
    if (
      changed.has('index') ||
      changed.has('visible') ||
      changed.has('slideCount')
    ) {
      this.syncSlides();
    }
    if (changed.has('index') && !this.indexFromScroll) {
      this.scrollToIndex(this.smoothScroll);
    }
    this.indexFromScroll = false;
    this.smoothScroll = false;
    this.syncTimer();
  }

  // ── Public methods ───────────────────────────────────────────────────────

  /** Shows the page after the current one, or the first after the last when `loop` is set. */
  next() {
    this.goToPage(this.page + 1, this.loop);
  }

  /** Shows the page before the current one, or the last before the first when `loop` is set. */
  previous() {
    this.goToPage(this.page - 1, this.loop);
  }

  /** Scrolls the slide at `index`, from 0, into the first place in view. */
  goTo(index: number) {
    this.moveTo(index);
  }

  // ── Private methods ──────────────────────────────────────────────────────

  /** The first slide index that still fills the view. */
  private get maxStart() {
    return Math.max(0, this.slideCount - this.visible);
  }

  private get pageCount() {
    return Math.max(1, Math.ceil(this.slideCount / this.visible));
  }

  /** The page in view: the last one once the view reaches the end. */
  private get page() {
    if (this.index >= this.maxStart) return this.pageCount - 1;
    return Math.floor(this.index / this.visible);
  }

  private pageStart(page: number) {
    return Math.min(page * this.visible, this.maxStart);
  }

  private clamp(index: number) {
    return Math.min(Math.max(0, Math.round(index) || 0), this.maxStart);
  }

  private goToPage(page: number, wrap: boolean) {
    const last = this.pageCount - 1;
    let target = page;
    if (target > last) target = wrap ? 0 : last;
    if (target < 0) target = wrap ? last : 0;
    this.moveTo(this.pageStart(target));
  }

  private moveTo(index: number) {
    const target = this.clamp(index);
    if (target === this.index) return;
    this.smoothScroll = true;
    this.index = target;
    this.dispatchChange();
  }

  private dispatchChange() {
    this.dispatchEvent(
      new CustomEvent<CarouselChangeDetail>('change', {
        detail: { index: this.index },
      }),
    );
  }

  private syncVisible() {
    const { track } = this;
    if (!track) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const fit = Math.floor((track.clientWidth + gap) / (MIN_SLIDE_WIDTH + gap));
    const visible =
      this.layout === 'default'
        ? Math.max(1, Math.min(Math.floor(this.perView) || 1, fit))
        : 1;
    if (visible !== this.visible) this.visible = visible;
    this.syncMultiBrowse(track, gap);
  }

  /**
   * Lays out `multi-browse`. Every slide is as wide as the large item, and slides overlap so one
   * scroll step is a third (or half) of the carousel. A scroll-driven animation then moves and
   * clips each slide onto the keylines: large at the start, then medium, then small. Neighbours
   * pass between the same pair of keylines at the same time, so they stay a gap apart.
   */
  private syncMultiBrowse(track: HTMLElement, gap: number) {
    const supported = CSS.supports('animation-timeline', 'view()');
    if (this.layout !== 'multi-browse') {
      this.multiBrowseStep = 0;
      if (this.multiBrowseStyle) this.multiBrowseStyle.textContent = '';
      return;
    }
    const width = track.clientWidth;
    const small = Math.min(SMALL_ITEM, width / 4);
    const three = width >= MULTI_BROWSE_THREE_ITEMS;
    const room = width - small - (three ? 2 : 1) * gap;
    const large = three ? room * LARGE_SHARE : room;
    const medium = room - large;
    const count = three ? 3 : 2;
    const step = supported ? (width + gap) / count : large + gap;
    this.multiBrowseStep = step;

    track.style.setProperty('--_mb-large', `${large}px`);
    track.style.setProperty('--_mb-step', `${step}px`);
    track.style.setProperty('--_mb-width', `${width}px`);
    if (!supported) return;

    // Keyline k is where a slide is drawn when its box starts k steps from the start edge.
    const keylines: Keyline[] = [
      { at: -(small + gap), width: small },
      { at: 0, width: large },
      ...(three ? [{ at: large + gap, width: medium }] : []),
      { at: width - small, width: small },
      { at: width + gap, width: small },
    ];
    // The `cover` range runs from the box's start at the end edge to its end at the start edge.
    const range = width + large;
    const points = keylines.map((keyline, i) => ({
      ...keyline,
      box: (i - 1) * step,
    }));
    const frame = (box: number) => {
      // Before the first keyline or after the last, slides keep their offset and size.
      const after = points.findIndex(point => point.box >= box);
      let line: Keyline;
      if (after <= 0) {
        const edge = after === 0 ? points[0] : points[points.length - 1];
        line = { at: edge.at - edge.box + box, width: edge.width };
      } else {
        const [a, b] = [points[after - 1], points[after]];
        const t = (box - a.box) / (b.box - a.box);
        line = {
          at: a.at + (b.at - a.at) * t,
          width: a.width + (b.width - a.width) * t,
        };
      }
      return { shift: line.at - box, clip: large - line.width };
    };
    const rtl = isRtl(this);
    const boxes = [
      width,
      ...points
        .map(point => point.box)
        .filter(box => box < width && box > -large),
      -large,
    ];
    const rules = boxes
      .map(box => {
        const { shift, clip } = frame(box);
        const progress = ((width - box) / range) * 100;
        const inset = rtl ? `0 0 0 ${clip}px` : `0 ${clip}px 0 0`;
        return `${progress.toFixed(3)}% { translate: ${(rtl ? -shift : shift).toFixed(2)}px 0; clip-path: inset(${inset} round var(--_mb-shape)); }`;
      })
      .join('\n');

    if (!this.multiBrowseStyle) {
      this.multiBrowseStyle = document.createElement('style');
      this.renderRoot.append(this.multiBrowseStyle);
    }
    this.multiBrowseStyle.textContent = `@keyframes carousel-multi-browse {\n${rules}\n}`;
  }

  /** Names each slide and makes the ones out of view inert. */
  private syncSlides() {
    const total = String(this.slides.length);
    const label = this.i18n.t('carouselSlideLabel');
    this.slides.forEach((slide, i) => {
      slide.setAttribute('role', 'group');
      slide.setAttribute(
        'aria-roledescription',
        this.i18n.t('carouselSlideRole'),
      );
      const named =
        slide.hasAttribute('aria-labelledby') ||
        (slide.hasAttribute('aria-label') && !slide.hasAttribute(OWN_LABEL));
      if (!named) {
        slide.setAttribute('aria-label', label(String(i + 1), total));
        slide.setAttribute(OWN_LABEL, '');
      }
      const inView = i >= this.index && i < this.index + this.visible;
      slide.toggleAttribute('inert', !inView);
    });
  }

  private scrollToIndex(smooth: boolean) {
    const { track } = this;
    const slide = this.slides[this.index];
    if (!track || !slide) return;
    const behavior =
      smooth && !this.reducedMotion.matches ? 'smooth' : 'instant';
    // Multi-browse slides are drawn away from their boxes, so their place comes from the step.
    if (this.multiBrowseStep) {
      const left = this.index * this.multiBrowseStep * (isRtl(this) ? -1 : 1);
      if (Math.abs(track.scrollLeft - left) >= 1)
        track.scrollTo({ left, behavior });
      return;
    }
    const trackBox = track.getBoundingClientRect();
    const slideBox = slide.getBoundingClientRect();
    const delta = isRtl(this)
      ? slideBox.right - trackBox.right
      : slideBox.left - trackBox.left;
    if (Math.abs(delta) < 1) return;
    track.scrollBy({ left: delta, behavior });
  }

  /** The slide nearest the start edge of the track. */
  private nearestIndex() {
    const { track } = this;
    if (!track || !this.slides.length) return 0;
    if (this.multiBrowseStep) {
      return Math.round(Math.abs(track.scrollLeft) / this.multiBrowseStep);
    }
    const trackBox = track.getBoundingClientRect();
    const rtl = isRtl(this);
    let nearest = 0;
    let best = Infinity;
    this.slides.forEach((slide, i) => {
      const box = slide.getBoundingClientRect();
      const distance = Math.abs(
        rtl ? box.right - trackBox.right : box.left - trackBox.left,
      );
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    });
    return nearest;
  }

  private get shouldRotate() {
    return (
      this.rotating &&
      this.pageCount > 1 &&
      (this.startedByPerson || !this.held)
    );
  }

  private syncTimer() {
    if (this.shouldRotate && this.isConnected) {
      if (this.timer === undefined) {
        this.timer = setInterval(
          () => this.advance(),
          Math.max(1000, this.interval),
        );
      }
    } else {
      this.stopTimer();
    }
  }

  private stopTimer() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private advance() {
    this.goToPage(this.page + 1, true);
  }

  /** The person took over: autoplay stops and does not start again. */
  private stopRotation() {
    this.rotating = false;
    this.stoppedByPerson = true;
    this.startedByPerson = false;
  }

  // ── Event handlers ───────────────────────────────────────────────────────

  private readonly handleSlotChange = (event: Event) => {
    const slot = event.target as HTMLSlotElement;
    const slides = slot
      .assignedElements()
      .filter((el): el is HTMLElement => el instanceof HTMLElement);
    this.slides
      .filter(slide => !slides.includes(slide))
      .forEach(slide => slide.removeAttribute('inert'));
    this.slides = slides;
    this.slideCount = slides.length;
    this.syncSlides();
  };

  private readonly handleScroll = () => {
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => {
      const index = this.clamp(this.nearestIndex());
      if (index === this.index) return;
      this.indexFromScroll = true;
      this.index = index;
      this.dispatchChange();
    }, SETTLE_DELAY);
  };

  // The ends' buttons are soft-disabled, which keeps them focusable but sends no click.
  private readonly handlePrevious = () => {
    this.stopRotation();
    this.previous();
  };

  private readonly handleNext = () => {
    this.stopRotation();
    this.next();
  };

  private handlePicker(page: number) {
    this.stopRotation();
    this.goToPage(page, false);
  }

  private readonly handleRotation = () => {
    if (this.rotating) {
      this.stopRotation();
    } else {
      this.rotating = true;
      this.stoppedByPerson = false;
      this.startedByPerson = true;
    }
  };

  private readonly handlePointerEnter = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') this.held = true;
  };

  private readonly handlePointerLeave = () => {
    if (!this.matches(':focus-within')) this.held = false;
  };

  private readonly handleFocusIn = () => {
    this.held = true;
  };

  private readonly handleFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !this.contains(next)) {
      if (!this.matches(':hover')) this.held = false;
    }
  };

  // ── Render helpers ───────────────────────────────────────────────────────

  private renderPickers() {
    const pages = this.pageCount;
    const { page } = this;
    if (pages > MAX_PICKERS) {
      return html`<span class="counter"
        >${this.i18n.t('carouselCounter')(
          String(page + 1),
          String(pages),
        )}</span
      >`;
    }
    const picker = this.i18n.t('carouselPicker');
    const total = String(this.slideCount);
    return html`<div
      class="pickers"
      role="group"
      aria-label=${this.i18n.t('chooseSlide')}
    >
      ${Array.from({ length: pages }, (_, p) => {
        const first = this.pageStart(p);
        const last = Math.min(first + this.visible, this.slideCount);
        const current = p === page;
        return html`<button
          class=${classMap({ picker: true, current })}
          type="button"
          aria-label=${picker(String(first + 1), String(last), total)}
          aria-current=${current ? 'true' : nothing}
          @click=${() => this.handlePicker(p)}
        ></button>`;
      })}
    </div>`;
  }

  private renderControls() {
    if (this.pageCount < 2) return nothing;
    const atStart = !this.loop && this.page === 0;
    const atEnd = !this.loop && this.page === this.pageCount - 1;
    return html`<div class="controls" part="controls">
      ${this.autoplay
        ? html`<wc-icon-button
            class="rotation"
            variant="text"
            shape="round"
            aria-label=${this.rotating
              ? this.i18n.t('stopSlideRotation')
              : this.i18n.t('startSlideRotation')}
            @click=${this.handleRotation}
          >
            <wc-icon name=${this.rotating ? 'pause' : 'play_arrow'}></wc-icon>
          </wc-icon-button>`
        : nothing}
      <wc-icon-button
        class="previous"
        variant="tonal"
        shape="round"
        aria-label=${this.i18n.t('previousSlide')}
        ?soft-disabled=${atStart}
        @click=${this.handlePrevious}
      >
        <wc-icon class="chevron" name="chevron_left"></wc-icon>
      </wc-icon-button>
      ${this.renderPickers()}
      <wc-icon-button
        class="next"
        variant="tonal"
        shape="round"
        aria-label=${this.i18n.t('nextSlide')}
        ?soft-disabled=${atEnd}
        @click=${this.handleNext}
      >
        <wc-icon class="chevron" name="chevron_right"></wc-icon>
      </wc-icon-button>
    </div>`;
  }

  // ── Render ───────────────────────────────────────────────────────────────

  render() {
    return html`<div
      class="carousel"
      part="base"
      role="region"
      aria-roledescription=${this.i18n.t('carouselRole')}
      aria-label=${this.label || nothing}
    >
      <div
        class="track"
        part="track"
        aria-live=${this.shouldRotate ? 'off' : 'polite'}
        style=${styleMap({ '--_per-view': String(this.visible) })}
        @scroll=${this.handleScroll}
      >
        <slot @slotchange=${this.handleSlotChange}></slot>
      </div>
      ${this.renderControls()}
    </div>`;
  }
}
