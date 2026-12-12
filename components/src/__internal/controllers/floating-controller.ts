import type { Placement, Strategy, Middleware } from '@floating-ui/dom';
import { ReactiveController, ReactiveControllerHost } from 'lit';
import {
  setAnchorSource,
  shownAnchorSource,
  showAnchoredPopover,
  supportsPopoverSource,
} from '../utils/anchor-source.js';

type FloatingUi = typeof import('@floating-ui/dom');

let floatingUiPromise: Promise<FloatingUi> | null = null;
let floatingUi: FloatingUi | null = null;

/** Loads Floating UI on first use, so pages that only use CSS anchor positioning never fetch it. */
function loadFloatingUi(): Promise<FloatingUi> {
  floatingUiPromise ??= import('@floating-ui/dom').then(module => {
    floatingUi = module;
    return module;
  });
  return floatingUiPromise;
}

let anchorSupport: boolean | null = null;

/**
 * Whether the browser supports CSS anchor positioning with `position-area`, which positions
 * overlays without JavaScript. Floating UI takes over where it does not (ADR-030006).
 */
export function supportsAnchorPositioning(): boolean {
  anchorSupport ??=
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('anchor-name: --a') &&
    CSS.supports('position-area: top');
  return anchorSupport;
}

/** For tests: force the Floating UI fallback (`true`) or the browser's own support (`false`). */
export const floatingTestOverrides = { forceFallback: false };

let nextAnchorId = 0;

type Side = 'top' | 'bottom' | 'left' | 'right';

const OPPOSITE_SIDE: Record<Side, Side> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

/** Style properties the anchor mode writes, so switching modes can clear them. */
const ANCHOR_STYLE_PROPERTIES = [
  'position-anchor',
  'position-area',
  'position-try-fallbacks',
  'justify-self',
  'align-self',
  'margin',
  'inset',
];

export type TriggerType =
  | 'hover'
  | 'click'
  | 'context-menu'
  | 'manual'
  | 'focus'
  | 'hover-focus';

export interface FloatingOptions {
  placement?: Placement;
  strategy?: Strategy;
  offset?: number;
  trigger?: TriggerType;
  closeOnClickOutside?: boolean;
  /**
   * When true, writes the space left between the reference and the viewport edge to the
   * floating element as `--floating-available-height` / `--floating-available-width`, so it
   * can cap its size and scroll instead of overflowing the viewport.
   */
  fitViewport?: boolean;
  /** Minimum distance in pixels kept between the floating element and the viewport edge. */
  viewportPadding?: number;
  onOpenChange?: (isOpen: boolean) => void;
}

export class FloatingController implements ReactiveController {
  private host: ReactiveControllerHost;

  private reference: HTMLElement | null = null;

  private floating: HTMLElement | null = null;

  private arrowElement: HTMLElement | null = null;

  private cleanup: (() => void) | null = null;

  /** Name of the CSS anchor the reference declares, while anchor positioning is in use. */
  private anchorName: string | null = null;

  /** Bumped on every positioning pass, so a late Floating UI result of an older pass is dropped. */
  private generation = 0;

  private options: Required<FloatingOptions>;

  private isHostConnected = false;

  public isOpen = false;

  constructor(host: ReactiveControllerHost, options: FloatingOptions = {}) {
    this.options = {
      placement: options.placement || 'bottom',
      strategy: options.strategy || 'absolute',
      offset: options.offset ?? 8,
      trigger: options.trigger || 'hover',
      closeOnClickOutside: options.closeOnClickOutside ?? true,
      fitViewport: options.fitViewport ?? false,
      viewportPadding: options.viewportPadding ?? 5,
      onOpenChange: options.onOpenChange ?? (() => undefined),
    };
    this.host = host;
    this.host.addController(this);
  }

  hostConnected() {
    this.isHostConnected = true;
    if (this.options.closeOnClickOutside) {
      document.addEventListener('mousedown', this.handleOutsideClick);
    }
  }

  hostDisconnected() {
    this.isHostConnected = false;
    this.cleanup?.();
    this.cleanup = null;
    this.removeEventListeners();
    document.removeEventListener('mousedown', this.handleOutsideClick);
  }

  /**
   * Removes every listener and detaches the controller from its host. Call it before replacing
   * the controller with a new one, or the old listeners keep firing.
   */
  dispose() {
    this.hostDisconnected();
    this.reference = null;
    this.floating = null;
    this.host.removeController(this);
  }

  setElements(
    reference: HTMLElement,
    floating: HTMLElement,
    arrowElement?: HTMLElement,
  ) {
    this.cleanup?.();
    this.cleanup = null;
    this.removeEventListeners();
    this.clearAnchor();
    this.reference = reference;
    this.floating = floating;
    this.arrowElement = arrowElement || null;
    // The popover opens anchored to the reference, also across shadow roots.
    setAnchorSource(floating, reference);
    this.setupEventListeners();
    // Start loading the fallback now, so the first position does not wait for it.
    if (!this.usesAnchorPositioning()) loadFloatingUi().catch(() => undefined);
    if (this.isOpen) {
      this.updatePosition();
    }
  }

  setOptions(options: Partial<FloatingOptions>) {
    const previousTrigger = this.options.trigger;
    const previousCloseOnClickOutside = this.options.closeOnClickOutside;

    this.options = {
      ...this.options,
      ...options,
      onOpenChange: options.onOpenChange ?? this.options.onOpenChange,
    };

    if (this.reference && previousTrigger !== this.options.trigger) {
      this.removeEventListeners();
      this.setupEventListeners();
    }

    if (
      this.isHostConnected &&
      previousCloseOnClickOutside !== this.options.closeOnClickOutside
    ) {
      document.removeEventListener('mousedown', this.handleOutsideClick);
      if (this.options.closeOnClickOutside) {
        document.addEventListener('mousedown', this.handleOutsideClick);
      }
    }

    if (this.isOpen) {
      this.updatePosition();
    }
  }

  private setupEventListeners() {
    if (!this.reference) return;

    if (
      this.options.trigger === 'hover' ||
      this.options.trigger === 'hover-focus'
    ) {
      this.reference.addEventListener('mouseenter', this.open);
      this.reference.addEventListener('mouseleave', this.close);
    }

    if (this.options.trigger === 'click') {
      this.reference.addEventListener('click', this.toggle);
    }

    if (this.options.trigger === 'context-menu') {
      this.reference.addEventListener('contextmenu', this.handleContextMenu);
    }

    if (
      this.options.trigger === 'focus' ||
      this.options.trigger === 'hover-focus'
    ) {
      this.reference.addEventListener('focusin', this.open);
      this.reference.addEventListener('focusout', this.handleFocusOut);
    }
  }

  private removeEventListeners() {
    if (!this.reference) return;
    this.reference.removeEventListener('mouseenter', this.open);
    this.reference.removeEventListener('mouseleave', this.close);
    this.reference.removeEventListener('click', this.toggle);
    this.reference.removeEventListener('contextmenu', this.handleContextMenu);
    this.reference.removeEventListener('focusin', this.open);
    this.reference.removeEventListener('focusout', this.handleFocusOut);
  }

  private toggle = () => {
    if (this.isOpen) this.close();
    else this.open();
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    this.open();
  };

  private handleFocusOut = (e: FocusEvent) => {
    if (!this.reference || this.reference.contains(e.relatedTarget as Node))
      return;
    this.close();
  };

  private isEventInsideElement(event: Event, element: HTMLElement) {
    return event.composedPath().some(target => target === element);
  }

  private handleOutsideClick = (e: MouseEvent) => {
    if (
      this.isOpen &&
      this.reference &&
      this.floating &&
      !this.isEventInsideElement(e, this.reference) &&
      !this.isEventInsideElement(e, this.floating)
    ) {
      this.close();
    }
  };

  open = () => {
    if (this.isOpen) return;
    this.isOpen = true;
    this.options.onOpenChange(this.isOpen);
    this.host.requestUpdate();
    this.updatePosition();
  };

  close = () => {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.options.onOpenChange(this.isOpen);
    this.cleanup?.();
    this.cleanup = null;
    this.host.requestUpdate();
  };

  /**
   * How the floating element is placed. `name`: CSS anchor positioning with a named anchor, when
   * the reference and the floating element are in the same tree. `implicit`: CSS anchor
   * positioning with the popover's implicit anchor, which also works across shadow roots, for a
   * popover opened with `showPopover({ source })`. `fallback`: Floating UI, for browsers without
   * anchor positioning and for an arrow, which it places.
   */
  get positioningMode(): 'name' | 'implicit' | 'fallback' {
    const { reference, floating } = this;
    if (
      floatingTestOverrides.forceFallback ||
      !supportsAnchorPositioning() ||
      !reference ||
      !floating ||
      this.arrowElement
    ) {
      return 'fallback';
    }
    if (reference.getRootNode() === floating.getRootNode()) return 'name';
    return floating.hasAttribute('popover') && supportsPopoverSource()
      ? 'implicit'
      : 'fallback';
  }

  usesAnchorPositioning(): boolean {
    return this.positioningMode !== 'fallback';
  }

  private updatePosition() {
    if (!this.reference || !this.floating) return;
    this.generation += 1;
    this.cleanup?.();
    this.cleanup = null;

    if (this.usesAnchorPositioning()) {
      this.applyAnchor();
    } else {
      this.applyFloatingUi();
    }
  }

  /** Removes the anchor declared on the reference and the anchor styles on the floating element. */
  private clearAnchor() {
    if (this.anchorName) {
      this.reference?.style.removeProperty('anchor-name');
      this.anchorName = null;
    }
    if (this.floating) {
      for (const property of ANCHOR_STYLE_PROPERTIES) {
        this.floating.style.removeProperty(property);
      }
    }
  }

  /** CSS anchor positioning: the browser keeps the element at its anchor, also while scrolling. */
  private applyAnchor() {
    const { reference, floating } = this;
    if (!reference || !floating) return;

    const named = this.positioningMode === 'name';
    if (named) {
      if (!this.anchorName) {
        nextAnchorId += 1;
        this.anchorName = `--wc-anchor-${nextAnchorId}`;
      }
      reference.style.setProperty('anchor-name', this.anchorName);
    } else if (shownAnchorSource(floating) !== reference) {
      // Open without the reference as its source: open it again with it, in the same frame.
      if (floating.matches(':popover-open')) floating.hidePopover();
      showAnchoredPopover(floating, reference);
    }

    const [sideName, alignment] = this.options.placement.split('-');
    const side = sideName as Side;
    const vertical = side === 'top' || side === 'bottom';
    const facing = OPPOSITE_SIDE[side];
    const pad = `${this.options.viewportPadding}px`;

    // Like Floating UI, `-start` and `-end` follow the writing direction beside a top or bottom
    // placement, so they swap in right-to-left.
    const rtl = vertical && getComputedStyle(floating).direction === 'rtl';
    const alignStart = (alignment === 'start') !== rtl;
    let area: string = side;
    let aligned: Side | null = null;
    if (alignment) {
      if (vertical) {
        area = `${side} ${alignStart ? 'span-right' : 'span-left'}`;
        aligned = alignStart ? 'left' : 'right';
      } else {
        area = `${side} ${alignment === 'start' ? 'span-bottom' : 'span-top'}`;
        aligned = alignment === 'start' ? 'top' : 'bottom';
      }
    }

    const { style } = floating;
    style.setProperty('position', this.options.strategy);
    if (named && this.anchorName) {
      style.setProperty('position-anchor', this.anchorName);
    } else {
      style.removeProperty('position-anchor');
    }
    style.setProperty('position-area', area);
    // flip: the opposite side when the preferred one has no room.
    style.setProperty(
      'position-try-fallbacks',
      vertical ? 'flip-block' : 'flip-inline',
    );
    // Centre on the anchor; start and end alignment come from the area itself.
    style.setProperty(
      vertical ? 'justify-self' : 'align-self',
      alignment ? 'normal' : 'anchor-center',
    );
    style.setProperty(vertical ? 'align-self' : 'justify-self', 'normal');
    // Keep the viewport padding on the three sides that are not next to the anchor.
    const inset: Record<Side, string> = {
      top: pad,
      bottom: pad,
      left: pad,
      right: pad,
    };
    inset[facing] = '0';
    if (aligned) inset[aligned] = '0';
    style.setProperty(
      'inset',
      `${inset.top} ${inset.right} ${inset.bottom} ${inset.left}`,
    );
    // The gap to the anchor is a margin on the side next to it; flipping moves it with the side.
    style.setProperty('margin', '0');
    style.setProperty(`margin-${facing}`, `${this.options.offset}px`);
    if (this.options.fitViewport) {
      // A percentage resolves against the free space beside the anchor.
      style.setProperty('--floating-available-height', '100%');
      style.setProperty('--floating-available-width', '100%');
    }
  }

  /** Floating UI fallback for browsers without anchor positioning, and for an arrow. */
  private applyFloatingUi() {
    this.clearAnchor();
    const { generation } = this;
    if (!floatingUi) {
      loadFloatingUi()
        .then(() => {
          if (generation === this.generation && this.isOpen) {
            this.updatePosition();
          }
        })
        .catch(() => undefined);
      return;
    }
    const { autoUpdate, computePosition, offset, flip, shift, size, arrow } =
      floatingUi;

    this.cleanup = autoUpdate(this.reference!, this.floating!, () => {
      if (!this.reference || !this.floating) return;

      const middleware: Middleware[] = [
        offset(this.options.offset),
        flip({ padding: this.options.viewportPadding }),
        shift({ padding: this.options.viewportPadding }),
      ];

      if (this.options.fitViewport) {
        middleware.push(
          size({
            padding: this.options.viewportPadding,
            apply: ({ availableWidth, availableHeight, elements }) => {
              elements.floating.style.setProperty(
                '--floating-available-height',
                `${Math.max(0, Math.floor(availableHeight))}px`,
              );
              elements.floating.style.setProperty(
                '--floating-available-width',
                `${Math.max(0, Math.floor(availableWidth))}px`,
              );
            },
          }),
        );
      }

      if (this.arrowElement) {
        middleware.push(arrow({ element: this.arrowElement }));
      }

      computePosition(this.reference, this.floating, {
        placement: this.options.placement,
        strategy: this.options.strategy,
        middleware,
      }).then(({ x, y, placement, middlewareData }) => {
        if (!this.floating || generation !== this.generation) return;

        Object.assign(this.floating.style, {
          left: `${x}px`,
          top: `${y}px`,
          position: this.options.strategy,
        });

        if (this.arrowElement && middlewareData.arrow) {
          const { x: ax, y: ay } = middlewareData.arrow;
          const staticSide = {
            top: 'bottom',
            right: 'left',
            bottom: 'top',
            left: 'right',
          }[placement.split('-')[0]]!;

          Object.assign(this.arrowElement.style, {
            left: ax != null ? `${ax}px` : '',
            top: ay != null ? `${ay}px` : '',
            right: '',
            bottom: '',
            [staticSide]: '-4px',
          });
        }
      });
    });
  }
}
