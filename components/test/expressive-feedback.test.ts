/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import { Stat } from '../src/stat/index.js';
import { NotificationManager } from '../src/notification-manager/notification-manager.js';
import { Snackbar } from '../src/snackbar/snackbar.js';

(
  [
    ['wc-stat', Stat],
    ['wc-notification-manager', NotificationManager],
    ['wc-snackbar', Snackbar],
  ] as const
).forEach(([tag, element]) => {
  if (!customElements.get(tag)) customElements.define(tag, element);
});

const moves = (target: Element) =>
  target
    .getAnimations()
    .flatMap(a => (a.effect as KeyframeEffect).getKeyframes())
    .map(frame => frame.translate)
    .filter(Boolean);

describe('M3 Expressive feedback (batch 11)', () => {
  afterEach(() => emulateMedia({ reducedMotion: 'no-preference' }));

  it('raises a stat value into place when it changes, not on first render', async () => {
    await emulateMedia({ reducedMotion: 'no-preference' });
    const el = await fixture<Stat>(
      html`<wc-stat label="Revenue" .value=${10} .previous=${8}></wc-stat>`,
    );
    const value = () => el.shadowRoot!.querySelector('.value')!;
    expect(value().getAnimations()).to.have.length(0);
    el.value = 12;
    await el.updateComplete;
    expect(moves(value())[0]).to.equal('0px 12px');
  });

  it('slides the remaining toasts to their new places', async () => {
    await emulateMedia({ reducedMotion: 'no-preference' });
    const el = await fixture<NotificationManager>(
      html`<wc-notification-manager
        placement="top-end"
      ></wc-notification-manager>`,
    );
    const first = el.show({ title: 'First', duration: 0 });
    el.show({ title: 'Second', duration: 0 });
    await el.updateComplete;
    const second =
      el.shadowRoot!.querySelectorAll<HTMLElement>('[data-toast-id]')[1];
    second.getAnimations().forEach(animation => animation.finish());

    (el as unknown as { toasts: { id: string }[] }).toasts = (
      el as unknown as { toasts: { id: string }[] }
    ).toasts.filter(toast => toast.id !== first);
    await el.updateComplete;
    const shift = moves(second)[0] as string | undefined;
    expect(shift, 'the second toast slides up').to.match(/^0px \d+(\.\d+)?px$/);
  });
});
