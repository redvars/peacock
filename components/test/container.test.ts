/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
import { Container } from '../src/container/container.js';

if (!customElements.get('wc-container')) {
  customElements.define('wc-container', Container);
}

// The tests run without the token stylesheet, so provide the tokens used here.
const tokens = [
  '--container-sm:320px',
  '--container-md:672px',
  '--container-lg:1056px',
  '--container-xl:1312px',
  '--container-max:1584px',
  '--spacing-200:16px',
  '--spacing-300:24px',
  '--spacing-400:32px',
].join(';');

const inner = (el: Container) =>
  el.shadowRoot?.querySelector('.container') as HTMLElement;

const sized = async (width: string, attrs = '') => {
  const wrapper = await fixture<HTMLElement>(
    html`<div style="width:${width};${tokens}"></div>`,
  );
  wrapper.innerHTML = `<wc-container ${attrs}>Content</wc-container>`;
  const el = wrapper.querySelector('wc-container') as Container;
  await el.updateComplete;
  return el;
};

describe('Container', () => {
  it('defaults to full size with no maximum width', async () => {
    const el = await fixture<Container>(
      html`<wc-container>Content</wc-container>`,
    );
    expect(el.size).to.equal('full');
    expect(el.flush).to.equal(false);
    expect(getComputedStyle(inner(el)).maxWidth).to.equal('none');
  });

  it('caps the content at the width of each size token', async () => {
    const expected: Record<string, string> = {
      sm: '320px',
      md: '672px',
      lg: '1056px',
      xl: '1312px',
      max: '1584px',
    };
    for (const [size, width] of Object.entries(expected)) {
      // eslint-disable-next-line no-await-in-loop
      const el = await sized('2000px', `size="${size}"`);
      expect(getComputedStyle(inner(el)).maxWidth, size).to.equal(width);
    }
  });

  it('lets --container-max-width override the size', async () => {
    const el = await sized(
      '2000px',
      'size="md" style="--container-max-width: 500px"',
    );
    expect(getComputedStyle(inner(el)).maxWidth).to.equal('500px');
    expect(inner(el).getBoundingClientRect().width).to.equal(500);
  });

  it('reflects size and flush to attributes', async () => {
    const el = await fixture<Container>(
      html`<wc-container>Content</wc-container>`,
    );
    el.size = 'lg';
    el.flush = true;
    await el.updateComplete;
    expect(el.getAttribute('size')).to.equal('lg');
    expect(el.hasAttribute('flush')).to.equal(true);
  });

  it('grows the side gutter with the width of the container', async () => {
    const gutter = async (width: string, attrs = '') =>
      getComputedStyle(inner(await sized(width, attrs))).paddingLeft;
    expect(await gutter('400px')).to.equal('16px');
    expect(await gutter('800px')).to.equal('24px');
    expect(await gutter('1400px')).to.equal('32px');
  });

  it('uses --container-gutter at every width', async () => {
    const el = await sized('1400px', 'style="--container-gutter: 10px"');
    const style = getComputedStyle(inner(el));
    expect(style.paddingLeft).to.equal('10px');
    expect(style.paddingRight).to.equal('10px');
  });

  it('adds no vertical padding', async () => {
    const style = getComputedStyle(inner(await sized('800px')));
    expect(style.paddingTop).to.equal('0px');
    expect(style.paddingBottom).to.equal('0px');
  });

  it('removes the gutter when flush', async () => {
    const el = await sized('800px', 'flush');
    expect(getComputedStyle(inner(el)).paddingLeft).to.equal('0px');
  });

  it('centres capped content', async () => {
    const el = await sized('1000px', 'size="md"');
    const rect = inner(el).getBoundingClientRect();
    const host = el.getBoundingClientRect();
    expect(rect.left - host.left).to.be.closeTo(host.right - rect.right, 1);
  });

  it('slots its children and exposes the container part', async () => {
    const el = await fixture<Container>(
      html`<wc-container><p>Hi</p></wc-container>`,
    );
    expect(inner(el).getAttribute('part')).to.equal('container');
    expect(el.shadowRoot?.querySelector('slot')).to.exist;
  });
});
