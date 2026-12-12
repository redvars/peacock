/// <reference types="mocha" />
import { html, LitElement } from 'lit';
import { fixture, expect, waitUntil } from '@open-wc/testing';
import {
  FloatingController,
  floatingTestOverrides,
  supportsAnchorPositioning,
} from '../src/__internal/controllers/floating-controller.js';
import {
  showAnchoredPopover,
  supportsPopoverSource,
} from '../src/__internal/utils/anchor-source.js';

class FloatingHost extends LitElement {
  reference!: HTMLElement;

  floating!: HTMLElement;

  controller = new FloatingController(this, {
    trigger: 'manual',
    strategy: 'fixed',
    closeOnClickOutside: false,
    offset: 6,
    viewportPadding: 8,
  });

  render() {
    return html`<button id="ref" style="margin: 300px 0 0 300px">Ref</button>
      <style>
        #pop {
          position: fixed;
          inset: auto;
          margin: 0;
          width: 120px;
          height: 40px;
          border: 0;
          padding: 0;
          overflow: visible;
        }
      </style>
      <div id="pop" popover="manual"></div>`;
  }

  firstUpdated() {
    this.reference = this.renderRoot.querySelector('#ref') as HTMLElement;
    this.floating = this.renderRoot.querySelector('#pop') as HTMLElement;
  }
}
if (!customElements.get('floating-test-host'))
  customElements.define('floating-test-host', FloatingHost);

/** Places the floating element and returns its box once it has settled. */
async function place(
  host: FloatingHost,
  placement: string,
  fallback: boolean,
  fitViewport = false,
) {
  floatingTestOverrides.forceFallback = fallback;
  host.controller.close();
  host.controller.setOptions({
    placement: placement as never,
    fitViewport,
  });
  host.controller.setElements(host.reference, host.floating);
  if (host.floating.matches(':popover-open')) host.floating.hidePopover();
  showAnchoredPopover(host.floating);
  host.controller.open();
  const mode = host.controller.positioningMode;
  await new Promise(resolve => {
    setTimeout(resolve, 60);
  });
  const rect = host.floating.getBoundingClientRect();
  floatingTestOverrides.forceFallback = false;
  return { rect, mode };
}

describe('FloatingController', () => {
  afterEach(() => {
    floatingTestOverrides.forceFallback = false;
  });

  it('uses CSS anchor positioning where the browser has it', async () => {
    expect(supportsAnchorPositioning()).to.equal(true);
    const host = await fixture<FloatingHost>(
      html`<floating-test-host></floating-test-host>`,
    );
    const { mode } = await place(host, 'bottom', false);
    expect(mode).to.equal('name');
    // No scroll or resize observers: the browser keeps it in place.
    expect(host.floating.style.getPropertyValue('position-area')).to.equal(
      'bottom',
    );
    expect(host.reference.style.getPropertyValue('anchor-name')).to.match(
      /^--wc-anchor-/,
    );
  });

  for (const placement of [
    'bottom',
    'top',
    'left',
    'right',
    'bottom-start',
    'bottom-end',
    'top-start',
    'top-end',
    'right-start',
    'right-end',
    'left-start',
    'left-end',
  ]) {
    it(`places ${placement} where Floating UI does`, async () => {
      const host = await fixture<FloatingHost>(
        html`<floating-test-host></floating-test-host>`,
      );
      const anchored = await place(host, placement, false);
      const fallback = await place(host, placement, true);
      expect(anchored.mode).to.equal('name');
      expect(fallback.mode).to.equal('fallback');
      expect(anchored.rect.left).to.be.closeTo(fallback.rect.left, 1);
      expect(anchored.rect.top).to.be.closeTo(fallback.rect.top, 1);
    });
  }

  it('mirrors -start and -end alignment in right-to-left, as Floating UI does', async () => {
    const host = await fixture<FloatingHost>(
      html`<floating-test-host dir="rtl"></floating-test-host>`,
    );
    const anchored = await place(host, 'bottom-start', false);
    const fallback = await place(host, 'bottom-start', true);
    expect(anchored.rect.left).to.be.closeTo(fallback.rect.left, 1);
    expect(anchored.rect.right).to.be.closeTo(
      host.reference.getBoundingClientRect().right,
      1,
    );
  });

  it('flips to the other side when there is no room', async () => {
    const host = await fixture<FloatingHost>(
      html`<floating-test-host></floating-test-host>`,
    );
    host.reference.style.margin = '4px 0 0 300px';
    const anchored = await place(host, 'top', false);
    const reference = host.reference.getBoundingClientRect();
    expect(anchored.rect.top).to.be.at.least(reference.bottom);
  });

  it('caps the size to the free space with fitViewport', async () => {
    const host = await fixture<FloatingHost>(
      html`<floating-test-host></floating-test-host>`,
    );
    host.floating.style.height = '2000px';
    host.floating.style.maxHeight = 'var(--floating-available-height, none)';
    const anchored = await place(host, 'bottom', false, true);
    expect(anchored.rect.bottom).to.be.at.most(window.innerHeight);
  });

  it('anchors across a shadow root with the popover source', async () => {
    if (!supportsPopoverSource()) return;
    const outer = await fixture<HTMLDivElement>(
      html`<div>
        <button id="out" style="margin: 200px">Out</button
        ><span id="slot-host"></span>
      </div>`,
    );
    const button = outer.querySelector('#out') as HTMLElement;
    const shadowHost = outer.querySelector('#slot-host') as HTMLElement;
    const root = shadowHost.attachShadow({ mode: 'open' });
    root.innerHTML =
      '<div popover="manual" style="position: fixed; inset: auto; margin: 0; width: 100px; height: 30px; border: 0; padding: 0"></div>';
    const pop = root.firstElementChild as HTMLElement;
    const host = await fixture<FloatingHost>(
      html`<floating-test-host></floating-test-host>`,
    );
    host.controller.setOptions({
      placement: 'bottom-start',
      fitViewport: false,
    });
    host.controller.setElements(button, pop);
    expect(host.controller.positioningMode).to.equal('implicit');
    showAnchoredPopover(pop);
    host.controller.open();
    await waitUntil(
      () =>
        pop.getBoundingClientRect().top >=
        button.getBoundingClientRect().bottom,
      'popover below the button',
    );
    expect(pop.getBoundingClientRect().left).to.be.closeTo(
      button.getBoundingClientRect().left,
      1,
    );
  });

  it('falls back to Floating UI for an arrow', async () => {
    const host = await fixture<FloatingHost>(
      html`<floating-test-host></floating-test-host>`,
    );
    const arrow = document.createElement('div');
    host.controller.setElements(host.reference, host.floating, arrow);
    expect(host.controller.positioningMode).to.equal('fallback');
  });
});
