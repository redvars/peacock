/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, oneEvent } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import { FabMenu } from '../src/fab-menu/fab-menu.js';
import { FabMenuItem } from '../src/fab-menu/fab-menu-item.js';

if (!customElements.get('wc-fab-menu')) {
  customElements.define('wc-fab-menu', FabMenu);
}
if (!customElements.get('wc-fab-menu-item')) {
  customElements.define('wc-fab-menu-item', FabMenuItem);
}

async function menu() {
  return fixture<FabMenu>(html`
    <wc-fab-menu label="Create">
      <wc-fab-menu-item icon="edit">Note</wc-fab-menu-item>
      <wc-fab-menu-item icon="image">Image</wc-fab-menu-item>
    </wc-fab-menu>
  `);
}

const fab = (el: FabMenu) =>
  el.shadowRoot!.querySelector<HTMLButtonElement>('.fab')!;

describe('FabMenu', () => {
  it('opens from the FAB, shows its items and fires toggle', async () => {
    const el = await menu();
    expect(fab(el).getAttribute('aria-expanded')).to.equal('false');
    expect(fab(el).getAttribute('aria-label')).to.equal('Create');
    const items = Array.from(el.children) as FabMenuItem[];
    expect(items.every(item => !item.shown)).to.be.true;

    setTimeout(() => fab(el).click());
    const event = await oneEvent(el, 'toggle');
    expect(event.detail.open).to.be.true;
    await el.updateComplete;
    expect(el.open).to.be.true;
    expect(fab(el).getAttribute('aria-expanded')).to.equal('true');
    expect(fab(el).getAttribute('aria-label')).to.equal('Close');
    expect(items.every(item => item.shown)).to.be.true;
    // The item nearest the FAB moves first.
    expect(items[1].style.getPropertyValue('--_fab-menu-delay')).to.equal(
      '0ms',
    );
    expect(items[0].style.getPropertyValue('--_fab-menu-delay')).to.equal(
      '30ms',
    );
  });

  it('closes when an item is chosen', async () => {
    const el = await menu();
    el.show();
    await el.updateComplete;
    const item = el.children[0] as FabMenuItem;
    item.shadowRoot!.querySelector('button')!.click();
    await el.updateComplete;
    expect(el.open).to.be.false;
  });

  it('closes on Escape and returns focus to the FAB', async () => {
    const el = await menu();
    fab(el).focus();
    await sendKeys({ press: 'Enter' });
    await el.updateComplete;
    expect(el.open).to.be.true;
    await sendKeys({ press: 'Escape' });
    await el.updateComplete;
    expect(el.open).to.be.false;
    expect(el.shadowRoot!.activeElement).to.equal(fab(el));
  });

  it('closes on a click outside', async () => {
    const el = await menu();
    el.show();
    await el.updateComplete;
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, composed: true }),
    );
    await el.updateComplete;
    expect(el.open).to.be.false;
  });

  it('passes its color to the items', async () => {
    const el = await menu();
    el.color = 'tertiary';
    await el.updateComplete;
    expect((el.children[0] as FabMenuItem).color).to.equal('tertiary');
  });
});
