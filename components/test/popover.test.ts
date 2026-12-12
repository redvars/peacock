/// <reference types="mocha" />
import { html, LitElement } from 'lit';
import { fixture, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { Popover, PopoverContent } from '../src/popover/index.js';
import { Modal } from '../src/modal/index.js';
import { Item } from '../src/item/index.js';
import { Menu } from '../src/menu/menu/menu.js';
import { MenuItem } from '../src/menu/menu-item/menu-item.js';
import { FloatingController } from '../src/__internal/controllers/floating-controller.js';

for (const [tag, element] of [
  ['wc-popover', Popover],
  ['wc-popover-content', PopoverContent],
  ['wc-modal', Modal],
  ['wc-item', Item],
  ['wc-menu', Menu],
  ['wc-menu-item', MenuItem],
] as const) {
  if (!customElements.get(tag)) customElements.define(tag, element);
}

async function basic() {
  const el = await fixture<Popover>(html`
    <wc-popover>
      <button>Open</button>
      <wc-popover-content><p>Content</p></wc-popover-content>
    </wc-popover>
  `);
  await el.updateComplete;
  return el;
}

function pointerdown(target: Element) {
  target.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, composed: true }),
  );
}

class FloatingHost extends LitElement {}
if (!customElements.get('test-floating-host')) {
  customElements.define('test-floating-host', FloatingHost);
}

/** Counts click listeners that are still attached to an element. */
function trackClickListeners(element: HTMLElement) {
  let count = 0;
  const add = element.addEventListener.bind(element);
  const remove = element.removeEventListener.bind(element);
  Object.assign(element, {
    addEventListener: (type: string, ...rest: unknown[]) => {
      if (type === 'click') count += 1;
      return (add as (...a: unknown[]) => void)(type, ...rest);
    },
    removeEventListener: (type: string, ...rest: unknown[]) => {
      if (type === 'click') count -= 1;
      return (remove as (...a: unknown[]) => void)(type, ...rest);
    },
  });
  return () => count;
}

describe('FloatingController', () => {
  it('stops reacting to its trigger after dispose()', async () => {
    const host = await fixture<FloatingHost>(
      html`<test-floating-host></test-floating-host>`,
    );
    const reference = document.createElement('button');
    const floating = document.createElement('div');
    host.append(reference, floating);

    let changes = 0;
    const controller = new FloatingController(host, {
      trigger: 'click',
      onOpenChange: () => {
        changes += 1;
      },
    });
    controller.setElements(reference, floating);
    controller.dispose();

    reference.click();
    expect(changes).to.equal(0);
  });
});

describe('Popover', () => {
  it('keeps one click listener on its trigger when re-configured', async () => {
    const el = await fixture<Popover>(html`
      <wc-popover>
        <button>Open</button>
        <wc-popover-content>Content</wc-popover-content>
      </wc-popover>
    `);
    await el.updateComplete;
    const trigger = el.querySelector('button')!;
    const listeners = trackClickListeners(trigger);

    for (const placement of ['top', 'bottom', 'end'] as const) {
      el.placement = placement;
      // eslint-disable-next-line no-await-in-loop
      await el.updateComplete;
    }

    // Each re-setup removes the old listener and adds one new one.
    expect(listeners()).to.equal(0);

    trigger.click();
    await el.updateComplete;
    expect(el.open).to.be.true;
  });

  it('shows the content in the top layer while open', async () => {
    const el = await basic();
    const content = el.querySelector<PopoverContent>('wc-popover-content')!;
    // A click popover is an auto popover: the browser handles Escape and light dismiss.
    expect(content.getAttribute('popover')).to.equal('auto');
    expect(content.matches(':popover-open')).to.be.false;

    el.show();
    await el.updateComplete;
    expect(content.matches(':popover-open')).to.be.true;
    expect(content.open).to.be.true;

    el.hide();
    await el.updateComplete;
    expect(content.matches(':popover-open')).to.be.false;
  });

  it('closes on Escape with reason escape', async () => {
    const el = await basic();
    el.show();
    await el.updateComplete;

    // A real key press: the browser, not a listener, closes an auto popover on Escape.
    setTimeout(() => sendKeys({ press: 'Escape' }));
    const event = (await oneEvent(el, 'close')) as CustomEvent<{
      reason: string;
    }>;
    expect(event.detail.reason).to.equal('escape');
    expect(el.open).to.be.false;
  });

  it('closes on a press outside, not on the trigger or the content', async () => {
    const el = await basic();
    el.show();
    await el.updateComplete;

    pointerdown(el.querySelector('button')!);
    pointerdown(el.querySelector('p')!);
    await el.updateComplete;
    expect(el.open).to.be.true;

    // A real press: the browser light dismisses an auto popover.
    setTimeout(() => sendMouse({ type: 'click', position: [700, 500] }));
    const event = (await oneEvent(el, 'close')) as CustomEvent<{
      reason: string;
    }>;
    expect(event.detail.reason).to.equal('light-dismiss');
    expect(el.open).to.be.false;
  });

  it('stays open on a press outside with no-light-dismiss', async () => {
    const el = await basic();
    el.noLightDismiss = true;
    el.show();
    await el.updateComplete;

    pointerdown(document.body);
    await el.updateComplete;
    expect(el.open).to.be.true;
  });

  it('closes with reason action when the trigger is clicked again', async () => {
    const el = await basic();
    const trigger = el.querySelector('button')!;
    trigger.click();
    await el.updateComplete;
    expect(el.open).to.be.true;

    setTimeout(() => trigger.click());
    const event = (await oneEvent(el, 'close')) as CustomEvent<{
      reason: string;
    }>;
    expect(event.detail.reason).to.equal('action');
  });

  it('fires open and close', async () => {
    const el = await basic();
    const seen: string[] = [];
    for (const type of ['open', 'close']) {
      el.addEventListener(type, event => {
        const { detail } = event as CustomEvent<{ reason?: string } | null>;
        seen.push(detail?.reason ? `${type}:${detail.reason}` : type);
      });
    }

    el.show();
    await el.updateComplete;
    el.hide();
    await el.updateComplete;
    el.open = true;
    await el.updateComplete;
    el.open = false;
    await el.updateComplete;

    expect(seen).to.deep.equal(['open', 'close:api', 'open', 'close:api']);
  });

  it('links the trigger to the content', async () => {
    const el = await basic();
    const trigger = el.querySelector('button')!;
    const content = el.querySelector<PopoverContent>('wc-popover-content')!;

    expect(content.id).to.match(/^wc-popover-content-/);
    expect(trigger.getAttribute('aria-haspopup')).to.equal('dialog');
    expect(trigger.getAttribute('aria-controls')).to.equal(content.id);
    expect(trigger.getAttribute('aria-expanded')).to.equal('false');

    el.show();
    await el.updateComplete;
    expect(trigger.getAttribute('aria-expanded')).to.equal('true');

    el.remove();
    expect(trigger.hasAttribute('aria-expanded')).to.be.false;
    expect(trigger.hasAttribute('aria-controls')).to.be.false;
    expect(trigger.hasAttribute('aria-haspopup')).to.be.false;
  });

  it('leaves the trigger ARIA to the consumer with trigger="manual"', async () => {
    const el = await fixture<Popover>(html`
      <wc-popover trigger="manual">
        <button>Open</button>
        <wc-popover-content>Content</wc-popover-content>
      </wc-popover>
    `);
    await el.updateComplete;
    expect(el.querySelector('button')!.hasAttribute('aria-expanded')).to.be
      .false;
  });

  it('names the dialog from label, else from the heading slot', async () => {
    const el = await fixture<Popover>(html`
      <wc-popover>
        <button>Open</button>
        <wc-popover-content>
          <h3 slot="heading">Filters</h3>
          <p>Body</p>
        </wc-popover-content>
      </wc-popover>
    `);
    await el.updateComplete;
    const content = el.querySelector<PopoverContent>('wc-popover-content')!;
    const heading = el.querySelector('h3')!;

    expect(content.getAttribute('role')).to.equal('dialog');
    expect(content.getAttribute('aria-labelledby')).to.equal(heading.id);
    expect(content.hasAttribute('aria-label')).to.be.false;

    el.label = 'Filter options';
    await el.updateComplete;
    expect(content.getAttribute('aria-label')).to.equal('Filter options');
    expect(content.hasAttribute('aria-labelledby')).to.be.false;
  });

  it('keeps a consumer aria-label on the content', async () => {
    const el = await fixture<Popover>(html`
      <wc-popover>
        <button>Open</button>
        <wc-popover-content aria-label="Pick a date">Body</wc-popover-content>
      </wc-popover>
    `);
    await el.updateComplete;
    const content = el.querySelector<PopoverContent>('wc-popover-content')!;
    expect(content.getAttribute('aria-label')).to.equal('Pick a date');
  });

  /** The arrow's and the panel's boxes, with the popover open. */
  async function arrowBoxes(markup: ReturnType<typeof html>) {
    const wrapper = await fixture<HTMLDivElement>(markup);
    const el = wrapper.querySelector<Popover>('wc-popover')!;
    await el.updateComplete;
    el.show();
    await el.updateComplete;
    const content = el.querySelector<PopoverContent>('wc-popover-content')!;
    await content.updateComplete;
    const arrow = content.shadowRoot!.querySelector<HTMLElement>('.arrow')!;
    await new Promise(resolve => {
      setTimeout(resolve, 400);
    });
    return {
      arrow: arrow.getBoundingClientRect(),
      panel: content.getBoundingClientRect(),
      trigger: el.querySelector('button')!.getBoundingClientRect(),
      display: getComputedStyle(arrow).display,
    };
  }

  const mid = (box: DOMRect) => box.left + box.width / 2;

  it('puts the arrow on the panel edge facing the trigger, pointing at it', async () => {
    const { arrow, panel, trigger, display } = await arrowBoxes(html`
      <div style="padding: 200px">
        <wc-popover arrow placement="bottom">
          <button>Open</button>
          <wc-popover-content>Content</wc-popover-content>
        </wc-popover>
      </div>
    `);
    expect(display).to.equal('block');
    // Below the trigger, the arrow sits on the panel's top edge, over the trigger's centre.
    expect(arrow.top + arrow.height / 2).to.be.closeTo(panel.top, 8);
    expect(mid(arrow)).to.be.closeTo(mid(trigger), 2);
  });

  it('moves the arrow to the other edge when the panel flips', async () => {
    const { arrow, panel, trigger } = await arrowBoxes(html`
      <div
        style="padding: 0; height: 100vh; display: flex; align-items: flex-end"
      >
        <wc-popover arrow placement="bottom">
          <button>Open</button>
          <wc-popover-content>Content</wc-popover-content>
        </wc-popover>
      </div>
    `);
    // No room below, so the panel is above the trigger and the arrow on its bottom edge.
    expect(panel.bottom).to.be.at.most(trigger.top);
    expect(arrow.top + arrow.height / 2).to.be.closeTo(panel.bottom, 8);
  });

  it('keeps the arrow near the aligned edge for -start', async () => {
    const { arrow, panel } = await arrowBoxes(html`
      <div style="padding: 200px">
        <wc-popover arrow placement="bottom-start">
          <button>Open</button>
          <wc-popover-content>Content</wc-popover-content>
        </wc-popover>
      </div>
    `);
    expect(arrow.left - panel.left).to.be.within(8, 24);
  });

  it('maps the logical start placement to the side the text starts on', async () => {
    const el = await fixture<Popover>(html`
      <wc-popover placement="start" dir="rtl">
        <button>Open</button>
        <wc-popover-content>Content</wc-popover-content>
      </wc-popover>
    `);
    await el.updateComplete;
    el.show();
    await el.updateComplete;
    const trigger = el.querySelector('button')!;
    const content = el.querySelector<PopoverContent>('wc-popover-content')!;
    await waitUntil(
      () =>
        content.getBoundingClientRect().left >=
        trigger.getBoundingClientRect().right,
      'panel on the right of the trigger',
    );
  });
});

describe('Popover in a modal', () => {
  it('shows above the modal and Escape closes only the popover', async () => {
    const wrapper = await fixture<HTMLDivElement>(html`
      <div>
        <wc-modal open heading="Settings">
          <wc-popover>
            <button>Open</button>
            <wc-popover-content>Content</wc-popover-content>
          </wc-popover>
        </wc-modal>
      </div>
    `);
    const modal = wrapper.querySelector<Modal>('wc-modal')!;
    const el = wrapper.querySelector<Popover>('wc-popover')!;
    await modal.updateComplete;
    el.show();
    await el.updateComplete;
    const content = el.querySelector<PopoverContent>('wc-popover-content')!;
    expect(content.matches(':popover-open')).to.be.true;

    await sendKeys({ press: 'Escape' });
    await el.updateComplete;
    expect(el.open).to.be.false;
    expect(modal.open).to.be.true;
    modal.open = false;
    await modal.updateComplete;
  });
});

describe('Popover as an auto popover', () => {
  it('closes with a click on its trigger and does not reopen', async () => {
    const el = await basic();
    const trigger = el.querySelector('button')!;
    const box = () => trigger.getBoundingClientRect();
    const click = () =>
      sendMouse({
        type: 'click',
        position: [Math.round(box().x + 4), Math.round(box().y + 4)],
      });
    await click();
    await waitUntil(() => el.open, 'the popover did not open');
    await click();
    await waitUntil(() => !el.open, 'the popover did not close');
    // The trigger is the popover's source: a press on it is not a light dismiss.
    await new Promise(resolve => {
      setTimeout(resolve, 50);
    });
    expect(el.open).to.be.false;
  });

  it('stays open while a menu opens inside it', async () => {
    const el = await fixture<Popover>(html`
      <wc-popover>
        <button>Open</button>
        <wc-popover-content>
          <button id="actions">Actions</button>
          <wc-menu anchor="actions">
            <wc-menu-item>Rename</wc-menu-item>
          </wc-menu>
        </wc-popover-content>
      </wc-popover>
    `);
    el.show();
    await el.updateComplete;
    const menu = el.querySelector<Menu>('wc-menu')!;
    menu.open = true;
    await menu.updateComplete;
    // The menu opened from a button inside the popover, so the browser keeps both open.
    expect(menu.shadowRoot!.querySelector('.menu')!.matches(':popover-open')).to
      .be.true;
    expect(el.open).to.be.true;
    expect(el.querySelector('wc-popover-content')!.matches(':popover-open')).to
      .be.true;
  });

  it('stays a manual popover with no-light-dismiss and for hover', async () => {
    const el = await basic();
    el.noLightDismiss = true;
    await el.updateComplete;
    expect(
      el.querySelector('wc-popover-content')!.getAttribute('popover'),
    ).to.equal('manual');
    el.noLightDismiss = false;
    el.trigger = 'hover';
    await el.updateComplete;
    expect(
      el.querySelector('wc-popover-content')!.getAttribute('popover'),
    ).to.equal('manual');
  });
});
