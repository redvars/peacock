/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
import { Ripple } from '../src/ripple/index.js';

if (!customElements.get('wc-ripple')) {
  customElements.define('wc-ripple', Ripple);
}

type AnimateArgs = Parameters<Element['animate']>;

/** Keyframes given as one object of value lists, as the ripple passes them. */
type Keyframes = { transform?: string[] };

/** Records the keyframes of every `animate()` call until `restore()`. */
function recordAnimations() {
  const calls: Keyframes[] = [];
  const original = Element.prototype.animate;
  Element.prototype.animate = function animate(
    this: Element,
    keyframes: AnimateArgs[0],
    options?: AnimateArgs[1],
  ) {
    calls.push(keyframes as Keyframes);
    return original.call(this, keyframes, options);
  };
  return {
    calls,
    restore() {
      Element.prototype.animate = original;
    },
  };
}

/** The scale factors in a recorded animation's transform values. */
function scales(keyframes: Keyframes): number[] {
  const transforms = keyframes.transform ?? [];
  return transforms.map(value => Number(/scale\(([^)]+)\)/.exec(value)?.[1]));
}

async function hostWithRipple(width: number, height: number) {
  const host = await fixture<HTMLButtonElement>(
    html`<button
      type="button"
      style="position: relative; display: block; padding: 0; border: 0; width: ${width}px; height: ${height}px"
    >
      <wc-ripple></wc-ripple>
    </button>`,
  );
  const ripple = host.querySelector('wc-ripple') as Ripple;
  await ripple.updateComplete;
  return { host, ripple };
}

describe('wc-ripple', () => {
  it('draws nothing on a host with no size, and logs no invalid keyframe', async () => {
    const { host } = await hostWithRipple(0, 0);
    const recorder = recordAnimations();
    try {
      // A keyboard activation: a click with no pointer before it.
      host.click();
      expect(recorder.calls).to.have.length(0);
    } finally {
      recorder.restore();
    }
  });

  it('grows from the centre on keyboard activation, with a finite scale', async () => {
    const { host } = await hostWithRipple(40, 40);
    const recorder = recordAnimations();
    try {
      host.click();
      expect(recorder.calls).to.have.length(1);
      for (const scale of scales(recorder.calls[0])) {
        expect(Number.isFinite(scale), `scale ${scale}`).to.be.true;
      }
    } finally {
      recorder.restore();
    }
  });

  it('keeps a finite scale on a host a few pixels wide', async () => {
    const { host } = await hostWithRipple(3, 3);
    const recorder = recordAnimations();
    try {
      host.click();
      expect(recorder.calls).to.have.length(1);
      for (const scale of scales(recorder.calls[0])) {
        expect(Number.isFinite(scale), `scale ${scale}`).to.be.true;
      }
    } finally {
      recorder.restore();
    }
  });
});
