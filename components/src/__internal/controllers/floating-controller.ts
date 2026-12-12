import { ReactiveController, ReactiveControllerHost } from 'lit';
import {
  setAnchorSource,
  shownAnchorSource,
  showAnchoredPopover,
} from '../utils/anchor-source.js';

/** A physical placement: a side, optionally followed by an alignment along it. */
export type Placement =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | `${'top' | 'bottom' | 'left' | 'right'}-${'start' | 'end'}`;

export type Strategy = 'absolute' | 'fixed';

let anchorSupport: boolean | null = null;

/**
 * Whether the browser supports CSS anchor positioning with `position-area`. Overlays are placed
 * with it alone (ADR-030006): without it they are not placed next to their anchor.
 */
export function supportsAnchorPositioning(): boolean {
  anchorSupport ??=
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('anchor-name: --a') &&
    CSS.supports('position-area: top');
  return anchorSupport;
}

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

  /** Name of the CSS anchor the reference declares, while anchor positioning is in use. */
  private anchorName: string | null = null;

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

  setElements(reference: HTMLElement, floating: HTMLElement) {
    this.removeEventListeners();
    this.clearAnchor();
    this.reference = reference;
    this.floating = floating;
    // The popover opens anchored to the reference, also across shadow roots.
    setAnchorSource(floating, reference);
    this.setupEventListeners();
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
    this.host.requestUpdate();
  };

  /**
   * How the floating element is placed. `name`: with a generated anchor name, when the reference
   * and the floating element are in the same tree. `implicit`: with the popover's implicit anchor,
   * which also works across shadow roots, for a popover opened with `showPopover({ source })`.
   * `none`: the browser has no anchor positioning, or the elements are in different trees and the
   * floating element is not a popover.
   */
  get positioningMode(): 'name' | 'implicit' | 'none' {
    const { reference, floating } = this;
    if (!supportsAnchorPositioning() || !reference || !floating) return 'none';
    if (reference.getRootNode() === floating.getRootNode()) return 'name';
    return floating.hasAttribute('popover') ? 'implicit' : 'none';
  }

  private updatePosition() {
    if (!this.reference || !this.floating) return;
    if (this.positioningMode !== 'none') this.applyAnchor();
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

    // `-start` and `-end` follow the writing direction beside a top or bottom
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
}
