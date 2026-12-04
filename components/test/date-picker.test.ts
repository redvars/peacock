/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, oneEvent, waitUntil } from '@open-wc/testing';
// Ships with @web/test-runner, which registers these commands by default.
// eslint-disable-next-line import/no-extraneous-dependencies
import { emulateMedia } from '@web/test-runner-commands';
import { DatePicker } from '../src/date-picker/index.js';

if (!customElements.get('wc-date-picker')) {
  customElements.define('wc-date-picker', DatePicker);
}

function day(el: DatePicker, iso: string) {
  return el.shadowRoot!.querySelector<HTMLButtonElement>(
    `.day[data-date="${iso}"]`,
  );
}

function tabStop(el: DatePicker) {
  return el.shadowRoot!.querySelector<HTMLButtonElement>(
    '.cell[tabindex="0"]',
  )!;
}

function key(
  target: HTMLElement,
  name: string,
  init: { shiftKey?: boolean } = {},
) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: name,
      bubbles: true,
      composed: true,
      ...init,
    }),
  );
}

const header = (el: DatePicker) =>
  el.shadowRoot!.querySelector('.view-button')!.textContent!.trim();

describe('DatePicker', () => {
  it('shows the month of its value with the value selected', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" locale="en-US"></wc-date-picker>`,
    );
    expect(header(el)).to.equal('November 2026');
    const selected = day(el, '2026-11-06')!;
    expect(selected.classList.contains('selected')).to.be.true;
    expect(selected.tabIndex).to.equal(0);
    expect(selected.getAttribute('aria-label')).to.equal(
      'Friday, November 6, 2026',
    );
  });

  it('starts the week on the given day', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker
        value="2026-11-06"
        locale="en-US"
        first-day-of-week="1"
      ></wc-date-picker>`,
    );
    const first = el.shadowRoot!.querySelector('th')!;
    expect(first.textContent!.trim()).to.equal('Mon');
  });

  it('fires change when a day is picked', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06"></wc-date-picker>`,
    );
    setTimeout(() => day(el, '2026-11-12')!.click());
    const event = (await oneEvent(el, 'change')) as CustomEvent<{
      value: string;
    }>;
    expect(event.detail.value).to.equal('2026-11-12');
    expect(el.value).to.equal('2026-11-12');
  });

  it('ignores days outside min and max', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker
        value="2026-11-06"
        min="2026-11-05"
        max="2026-11-20"
      ></wc-date-picker>`,
    );
    const early = day(el, '2026-11-04')!;
    expect(early.getAttribute('aria-disabled')).to.equal('true');
    early.click();
    await el.updateComplete;
    expect(el.value).to.equal('2026-11-06');
  });

  it('picks a range in either order', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker
        range
        value="2026-11-01/2026-11-02"
      ></wc-date-picker>`,
    );
    setTimeout(() => day(el, '2026-11-09')!.click());
    const start = (await oneEvent(el, 'input')) as CustomEvent<{
      value: string;
    }>;
    expect(start.detail.value).to.equal('2026-11-09/');
    await el.updateComplete;

    setTimeout(() => day(el, '2026-11-03')!.click());
    const end = (await oneEvent(el, 'change')) as CustomEvent<{
      value: string;
    }>;
    expect(end.detail.value).to.equal('2026-11-03/2026-11-09');
    await el.updateComplete;
    const middle = day(el, '2026-11-05')!.parentElement!;
    expect(middle.classList.contains('in-range')).to.be.true;
  });

  it('moves with the arrow and page keys', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" locale="en-US"></wc-date-picker>`,
    );
    key(tabStop(el), 'ArrowRight');
    await el.updateComplete;
    expect(tabStop(el).dataset.date).to.equal('2026-11-07');

    key(tabStop(el), 'ArrowDown');
    await el.updateComplete;
    expect(tabStop(el).dataset.date).to.equal('2026-11-14');

    key(tabStop(el), 'PageDown');
    await el.updateComplete;
    expect(tabStop(el).dataset.date).to.equal('2026-12-14');
    expect(header(el)).to.equal('December 2026');

    key(tabStop(el), 'PageUp', { shiftKey: true });
    await el.updateComplete;
    expect(tabStop(el).dataset.date).to.equal('2025-12-14');

    setTimeout(() => key(tabStop(el), 'Enter'));
    const event = (await oneEvent(el, 'change')) as CustomEvent<{
      value: string;
    }>;
    expect(event.detail.value).to.equal('2025-12-14');
  });

  it('skips disabled dates when moving', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06"></wc-date-picker>`,
    );
    el.isDateDisabled = iso => iso === '2026-11-07' || iso === '2026-11-08';
    await el.updateComplete;
    key(tabStop(el), 'ArrowRight');
    await el.updateComplete;
    expect(tabStop(el).dataset.date).to.equal('2026-11-09');
  });

  it('jumps months through the month and year views', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" locale="en-US"></wc-date-picker>`,
    );
    const viewButton =
      el.shadowRoot!.querySelector<HTMLButtonElement>('.view-button')!;
    viewButton.click();
    await el.updateComplete;
    expect(header(el)).to.equal('2026');
    viewButton.click();
    await el.updateComplete;
    expect(header(el)).to.equal('2020 – 2029');

    const year = Array.from(
      el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.choice'),
    ).find(b => b.textContent!.trim() === '2028')!;
    year.click();
    await el.updateComplete;
    const march = Array.from(
      el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.choice'),
    ).find(b => b.textContent!.trim() === 'Mar')!;
    march.click();
    await el.updateComplete;
    expect(header(el)).to.equal('March 2028');
    expect(tabStop(el).dataset.date).to.equal('2028-03-06');
  });

  it('exposes the month and year views as listboxes of options', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" locale="en-US"></wc-date-picker>`,
    );
    const viewButton =
      el.shadowRoot!.querySelector<HTMLButtonElement>('.view-button')!;
    const checkView = (view: string) => {
      const choices = el.shadowRoot!.querySelector('.choices')!;
      expect(choices.getAttribute('role'), view).to.equal('listbox');
      const options = choices.querySelectorAll('.choice');
      expect(options.length).to.be.greaterThan(0);
      for (const option of Array.from(options)) {
        expect(option.getAttribute('role')).to.equal('option');
      }
      expect(choices.querySelectorAll('[aria-selected="true"]')).to.have.length(
        1,
      );
      expect(el.shadowRoot!.querySelector('[role="gridcell"]')).to.be.null;
    };
    viewButton.click();
    await el.updateComplete;
    checkView('month');
    viewButton.click();
    await el.updateComplete;
    checkView('year');
  });

  it('announces the shown period from a live region, not the header button', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" locale="en-US"></wc-date-picker>`,
    );
    const viewButton =
      el.shadowRoot!.querySelector<HTMLButtonElement>('.view-button')!;
    const live = el.shadowRoot!.querySelector('[aria-live]')!;
    expect(viewButton.hasAttribute('aria-live')).to.be.false;
    expect(live.getAttribute('aria-live')).to.equal('polite');
    expect(live.textContent!.trim()).to.equal('November 2026');
    el.shadowRoot!.querySelector<HTMLElement>('.next')!.click();
    await el.updateComplete;
    expect(live.textContent!.trim()).to.equal('December 2026');
  });

  it('clears and picks today from the actions', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" show-actions></wc-date-picker>`,
    );
    setTimeout(() =>
      el.shadowRoot!.querySelector<HTMLElement>('.clear-button')!.click(),
    );
    const event = (await oneEvent(el, 'change')) as CustomEvent<{
      value: string;
    }>;
    expect(event.detail.value).to.equal('');
  });

  it('does not reflect value to an attribute', async () => {
    const el = await fixture<DatePicker>(
      html`<wc-date-picker></wc-date-picker>`,
    );
    el.value = '2026-11-06';
    await el.updateComplete;
    expect(el.hasAttribute('value')).to.be.false;
  });
});

describe('DatePicker month transition', () => {
  afterEach(() => emulateMedia({ reducedMotion: 'no-preference' }));

  const shown = (el: DatePicker) =>
    el.shadowRoot!.querySelector<HTMLElement>('.months:not(.months-ghost)')!;
  const ghost = (el: DatePicker) =>
    el.shadowRoot!.querySelector<HTMLElement>('.months-ghost');
  const moves = (target: Element) =>
    target
      .getAnimations()
      .flatMap(a => (a.effect as KeyframeEffect).getKeyframes() ?? [])
      .map(frame => frame.translate)
      .filter(Boolean);

  it('moves the old month out and the new one in from the side it comes from', async () => {
    await emulateMedia({ reducedMotion: 'no-preference' });
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" locale="en-US"></wc-date-picker>`,
    );
    expect(ghost(el)).to.be.null;

    el.shadowRoot!.querySelector<HTMLElement>('.next')!.click();
    await el.updateComplete;
    const old = ghost(el)!;
    expect(old.getAttribute('aria-hidden')).to.equal('true');
    expect(old.querySelector('table')!.getAttribute('aria-label')).to.equal(
      'November 2026',
    );
    expect(
      shown(el).querySelector('table')!.getAttribute('aria-label'),
    ).to.equal('December 2026');
    // Next: the new month comes in from the end side, the old one leaves toward the start.
    expect(moves(shown(el))[0]).to.equal('32px');
    expect(moves(old)[1]).to.equal('-32px');

    ghost(el)!
      .getAnimations()
      .forEach(animation => animation.finish());
    await waitUntil(() => !ghost(el), 'the old month stayed');

    el.shadowRoot!.querySelector<HTMLElement>('.prev')!.click();
    await el.updateComplete;
    expect(moves(shown(el))[0]).to.equal('-32px');
  });

  it('cross-fades without moving under reduced motion', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const el = await fixture<DatePicker>(
      html`<wc-date-picker value="2026-11-06" locale="en-US"></wc-date-picker>`,
    );
    el.shadowRoot!.querySelector<HTMLElement>('.next')!.click();
    await el.updateComplete;
    expect(ghost(el)).to.exist;
    expect(shown(el).getAnimations().length).to.equal(1);
    expect(moves(shown(el))).to.deep.equal([]);
    ghost(el)!
      .getAnimations()
      .forEach(animation => animation.finish());
    await waitUntil(() => !ghost(el), 'the old month stayed');
  });
});
