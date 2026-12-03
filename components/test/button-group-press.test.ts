/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, aTimeout } from '@open-wc/testing';
import ButtonGroup from '../src/button/button-group/button-group.js';
import { Button } from '../src/button/button/button.js';

if (!customElements.get('wc-button'))
  customElements.define('wc-button', Button);
if (!customElements.get('wc-button-group')) {
  customElements.define('wc-button-group', ButtonGroup);
}

describe('ButtonGroup press feedback', () => {
  it('widens the pressed button, narrows its neighbours, and restores them', async () => {
    const group = await fixture<ButtonGroup>(html`
      <wc-button-group>
        <wc-button>One</wc-button>
        <wc-button>Two</wc-button>
        <wc-button>Three</wc-button>
      </wc-button-group>
    `);
    const [one, two, three] = Array.from(group.children) as HTMLElement[];
    await Promise.all([one, two, three].map(b => (b as Button).updateComplete));
    const restTwo = two.getBoundingClientRect().width;
    const restTotal = group.scrollWidth;

    two.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        button: 0,
      }),
    );
    await aTimeout(600);
    expect(two.getBoundingClientRect().width).to.be.greaterThan(restTwo);
    expect(group.scrollWidth).to.be.closeTo(restTotal, 1);

    window.dispatchEvent(new PointerEvent('pointerup'));
    await aTimeout(900);
    expect(two.getBoundingClientRect().width).to.be.closeTo(restTwo, 0.5);
    expect(
      group.shadowRoot!.querySelector('style:not([data-lit])')?.textContent ??
        '',
    ).to.not.contain('width');
  });
});
