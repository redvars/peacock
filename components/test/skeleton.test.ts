/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
import { Skeleton } from '../src/skeleton/index.js';

if (!customElements.get('wc-skeleton')) {
  customElements.define('wc-skeleton', Skeleton);
}

describe('Skeleton', () => {
  it('is hidden from assistive technology by default', async () => {
    const el = await fixture<Skeleton>(html`<wc-skeleton visible></wc-skeleton>`);
    expect(el.getAttribute('aria-hidden')).to.equal('true');
    expect(el.hasAttribute('role')).to.equal(false);
  });

  it('becomes a labelled status when label is set', async () => {
    const el = await fixture<Skeleton>(html`<wc-skeleton label="Loading comments"></wc-skeleton>`);
    expect(el.getAttribute('role')).to.equal('status');
    expect(el.getAttribute('aria-label')).to.equal('Loading comments');
    expect(el.hasAttribute('aria-hidden')).to.equal(false);
    el.label = '';
    await el.updateComplete;
    expect(el.getAttribute('aria-hidden')).to.equal('true');
  });
});
