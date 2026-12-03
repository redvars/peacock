/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, aTimeout } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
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

  // The OS setting leaks into the test browser, so each test sets the motion preference it needs.
  afterEach(() => emulateMedia({ reducedMotion: 'no-preference' }));

  it('draws a shape and keeps changing it', async () => {
    await emulateMedia({ reducedMotion: 'no-preference' });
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

  it('holds one shape and only turns with reduced motion', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const el = await fixture<LoadingIndicator>(
      html`<wc-loading-indicator></wc-loading-indicator>`,
    );
    const shape = el.shadowRoot!.querySelector<SVGPathElement>('.shape')!;
    await aTimeout(50);
    const first = shape.getAttribute('d');
    const turn = shape.style.transform;
    await aTimeout(800);
    expect(shape.getAttribute('d')).to.equal(first);
    expect(shape.style.transform).to.not.equal(turn);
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
