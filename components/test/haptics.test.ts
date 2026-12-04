/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
// Ships with @web/test-runner, which registers these commands by default.
// eslint-disable-next-line import/no-extraneous-dependencies
import { sendMouse, resetMouse } from '@web/test-runner-commands';
import { Checkbox } from '../src/checkbox/index.js';
import { FabMenu } from '../src/fab-menu/index.js';

for (const [tag, element] of [
  ['wc-checkbox', Checkbox],
  ['wc-fab-menu', FabMenu],
] as const) {
  if (!customElements.get(tag)) customElements.define(tag, element);
}

/** Clicks the middle of `target` with the real mouse, which counts as a user gesture. */
async function clickOn(target: Element) {
  const rect = target.getBoundingClientRect();
  await sendMouse({
    type: 'click',
    position: [
      Math.round(rect.left + rect.width / 2),
      Math.round(rect.top + rect.height / 2),
    ],
  });
}

describe('haptics', () => {
  let calls: (number | number[])[] = [];
  const original = Object.getOwnPropertyDescriptor(navigator, 'vibrate');

  beforeEach(() => {
    calls = [];
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (pattern: number | number[]) => {
        calls.push(pattern);
        return true;
      },
    });
  });

  afterEach(async () => {
    if (original) Object.defineProperty(navigator, 'vibrate', original);
    else delete (navigator as { vibrate?: unknown }).vibrate;
    delete document.documentElement.dataset.haptics;
    await resetMouse();
  });

  it('vibrates when a person toggles a checkbox', async () => {
    const el = await fixture<Checkbox>(
      html`<wc-checkbox label="Remember me"></wc-checkbox>`,
    );
    await clickOn(el.shadowRoot!.querySelector('.container')!);
    await el.updateComplete;
    expect(el.checked).to.be.true;
    expect(calls).to.deep.equal([10]);
  });

  it('stays quiet when the page turns haptics off', async () => {
    document.documentElement.dataset.haptics = 'off';
    const el = await fixture<Checkbox>(
      html`<wc-checkbox label="Remember me"></wc-checkbox>`,
    );
    await clickOn(el.shadowRoot!.querySelector('.container')!);
    await el.updateComplete;
    expect(el.checked).to.be.true;
    expect(calls).to.deep.equal([]);
  });

  it('plays the confirm pattern when the FAB menu opens, not when it closes', async () => {
    const el = await fixture<FabMenu>(
      html`<wc-fab-menu label="Create"></wc-fab-menu>`,
    );
    const fab = el.shadowRoot!.querySelector('.fab')!;
    await clickOn(fab);
    await el.updateComplete;
    expect(el.open).to.be.true;
    expect(calls).to.deep.equal([[8, 40, 12]]);
    await clickOn(fab);
    await el.updateComplete;
    expect(el.open).to.be.false;
    expect(calls).to.have.length(1);
  });
});
