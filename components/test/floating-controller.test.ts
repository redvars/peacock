/// <reference types="mocha" />
import { html, LitElement } from 'lit';
import { fixture, expect, waitUntil } from '@open-wc/testing';
import {
  FloatingController,
  supportsAnchorPositioning,
} from '../src/__internal/controllers/floating-controller.js';
import { showAnchoredPopover } from '../src/__internal/utils/anchor-source.js';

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

async function setup(attrs = '') {
  const host = await fixture<FloatingHost>(
    html`<floating-test-host></floating-test-host>`,
  );
  if (attrs) host.setAttribute('dir', attrs);
  return host;
}

/** Places the floating element and returns its box and the reference's. */
async function place(
  host: FloatingHost,
  placement: string,
  fitViewport = false,
) {
  host.controller.close();
  host.controller.setOptions({ placement: placement as never, fitViewport });
  host.controller.setElements(host.reference, host.floating);
  if (host.floating.matches(':popover-open')) host.floating.hidePopover();
  showAnchoredPopover(host.floating);
  host.controller.open();
  await new Promise(resolve => {
    setTimeout(resolve, 30);
  });
  return {
    pop: host.floating.getBoundingClientRect(),
    ref: host.reference.getBoundingClientRect(),
  };
}

describe('FloatingController', () => {
  it('uses CSS anchor positioning, without observers', async () => {
    expect(supportsAnchorPositioning()).to.equal(true);
    const host = await setup();
    await place(host, 'bottom');
    expect(host.controller.positioningMode).to.equal('name');
    expect(host.floating.style.getPropertyValue('position-area')).to.equal(
      'bottom',
    );
    expect(host.reference.style.getPropertyValue('anchor-name')).to.match(
      /^--wc-anchor-/,
    );
  });

  const sides = {
    bottom: (pop: DOMRect, ref: DOMRect) =>
      Math.abs(pop.top - (ref.bottom + 6)) < 1,
    top: (pop: DOMRect, ref: DOMRect) =>
      Math.abs(pop.bottom - (ref.top - 6)) < 1,
    left: (pop: DOMRect, ref: DOMRect) =>
      Math.abs(pop.right - (ref.left - 6)) < 1,
    right: (pop: DOMRect, ref: DOMRect) =>
      Math.abs(pop.left - (ref.right + 6)) < 1,
  };

  for (const side of ['bottom', 'top', 'left', 'right'] as const) {
    for (const alignment of ['', '-start', '-end']) {
      it(`places ${side}${alignment} beside the reference`, async () => {
        const host = await setup();
        const { pop, ref } = await place(host, `${side}${alignment}`);
        expect(sides[side](pop, ref), 'on the right side').to.equal(true);
        const vertical = side === 'top' || side === 'bottom';
        const start = vertical ? 'left' : 'top';
        const end = vertical ? 'right' : 'bottom';
        if (alignment === '-start') {
          expect(pop[start]).to.be.closeTo(ref[start], 1);
        } else if (alignment === '-end') {
          expect(pop[end]).to.be.closeTo(ref[end], 1);
        } else {
          const mid = (box: DOMRect) =>
            vertical ? box.left + box.width / 2 : box.top + box.height / 2;
          expect(mid(pop)).to.be.closeTo(mid(ref), 1);
        }
      });
    }
  }

  it('mirrors -start and -end alignment in right-to-left', async () => {
    const host = await setup('rtl');
    const { pop, ref } = await place(host, 'bottom-start');
    expect(pop.right).to.be.closeTo(ref.right, 1);
  });

  it('flips to the other side when there is no room', async () => {
    const host = await setup();
    host.reference.style.margin = '4px 0 0 300px';
    const { pop, ref } = await place(host, 'top');
    expect(pop.top).to.be.at.least(ref.bottom);
  });

  it('caps the size to the free space with fitViewport', async () => {
    const host = await setup();
    host.floating.style.height = '2000px';
    host.floating.style.maxHeight = 'var(--floating-available-height, none)';
    const { pop } = await place(host, 'bottom', true);
    expect(pop.bottom).to.be.at.most(window.innerHeight);
  });

  it('anchors across a shadow root with the popover source', async () => {
    const outer = await fixture<HTMLDivElement>(
      html`<div>
        <button id="out" style="margin: 200px">Out</button
        ><span id="slot-host"></span>
      </div>`,
    );
    const button = outer.querySelector('#out') as HTMLElement;
    const root = (
      outer.querySelector('#slot-host') as HTMLElement
    ).attachShadow({ mode: 'open' });
    root.innerHTML =
      '<style>div { position: fixed; inset: auto; margin: 0; width: 100px; height: 30px; border: 0; padding: 0 }</style><div popover="manual"></div>';
    const pop = root.querySelector('div') as HTMLElement;
    const host = await setup();
    host.controller.setOptions({ placement: 'bottom-start' });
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
});
