/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, aTimeout } from '@open-wc/testing';
import { LoadingIndicator } from '../src/loading-indicator/loading-indicator.js';
import {
  SHAPE_POINTS,
  SHAPE_RADII,
  blendPath,
} from '../src/loading-indicator/shapes.js';

if (!customElements.get('wc-loading-indicator')) {
  customElements.define('wc-loading-indicator', LoadingIndicator);
}

describe('LoadingIndicator', () => {
  it('is a progressbar named "Loading", or by its aria-label', async () => {
    const el = await fixture<LoadingIndicator>(
      html`<wc-loading-indicator></wc-loading-indicator>`,
    );
    const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-label')).to.equal('Loading');
    expect(bar.hasAttribute('aria-valuenow')).to.be.false;

    const named = await fixture<LoadingIndicator>(
      html`<wc-loading-indicator
        aria-label="Refreshing"
      ></wc-loading-indicator>`,
    );
    expect(
      named
        .shadowRoot!.querySelector('[role="progressbar"]')!
        .getAttribute('aria-label'),
    ).to.equal('Refreshing');
  });

  it('draws a shape and keeps changing it', async () => {
    const el = await fixture<LoadingIndicator>(
      html`<wc-loading-indicator></wc-loading-indicator>`,
    );
    const shape = el.shadowRoot!.querySelector('.shape')!;
    await aTimeout(50);
    const first = shape.getAttribute('d');
    expect(first).to.match(/^M[\d.]+ [\d.]+L/);
    await aTimeout(250);
    expect(shape.getAttribute('d')).to.not.equal(first);
  });

  it('reflects contained', async () => {
    const el = await fixture<LoadingIndicator>(
      html`<wc-loading-indicator contained></wc-loading-indicator>`,
    );
    expect(el.hasAttribute('contained')).to.be.true;
    expect(el.shadowRoot!.querySelector('.loading-indicator.contained')).to
      .exist;
  });

  it('samples every shape at the same points, normalised to 1', () => {
    for (const radii of SHAPE_RADII) {
      expect(radii.length).to.equal(SHAPE_POINTS);
      expect(Math.max(...radii)).to.be.closeTo(1, 1e-6);
    }
    const path = blendPath(SHAPE_RADII[0], SHAPE_RADII[1], 0.5, 40, 50);
    expect(path.match(/[ML]/g)!.length).to.equal(SHAPE_POINTS);
    expect(path.endsWith('Z')).to.be.true;
  });
});
