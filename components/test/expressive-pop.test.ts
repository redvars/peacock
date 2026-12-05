/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
import { Badge } from '../src/badge/badge.js';
import { Avatar } from '../src/avatar/avatar.js';
import { Item } from '../src/item/index.js';
import { List, ListItem } from '../src/list/index.js';
import { Rating } from '../src/rating/index.js';

(
  [
    ['wc-badge', Badge],
    ['wc-avatar', Avatar],
    ['wc-item', Item],
    ['wc-list', List],
    ['wc-list-item', ListItem],
    ['wc-rating', Rating],
  ] as const
).forEach(([tag, element]) => {
  if (!customElements.get(tag)) customElements.define(tag, element);
});

const scales = (target: Element) =>
  target
    .getAnimations()
    .flatMap(a => (a.effect as KeyframeEffect).getKeyframes())
    .map(frame => frame.scale)
    .filter(Boolean);

describe('M3 Expressive pop and shape (batch 10)', () => {
  it('pops a badge when its count changes, not on first render', async () => {
    const el = await fixture<Badge>(html`<wc-badge value="1"></wc-badge>`);
    const badge = el.shadowRoot!.querySelector('.badge')!;
    expect(badge.getAnimations()).to.have.length(0);
    el.value = '2';
    await el.updateComplete;
    expect(scales(badge)[0]).to.equal('0.6');
  });

  it('cuts an avatar to an expressive shape', async () => {
    const el = await fixture<Avatar>(
      html`<wc-avatar name="Ada Lovelace" shape="cookie"></wc-avatar>`,
    );
    const avatar = el.shadowRoot!.querySelector<HTMLElement>('.avatar')!;
    const style = getComputedStyle(avatar);
    expect(style.maskImage || style.webkitMaskImage).to.contain('svg');
    el.shape = 'square';
    await el.updateComplete;
    expect(getComputedStyle(avatar).maskImage).to.equal('none');
  });

  it('rounds the current list row fully', async () => {
    const el = await fixture<List>(html`
      <wc-list
        variant="segmented"
        style="--shape-corner-medium: 8px; --shape-corner-large: 16px"
      >
        <wc-list-item actionable>One</wc-list-item>
        <wc-list-item actionable current>Two</wc-list-item>
        <wc-list-item actionable>Three</wc-list-item>
      </wc-list>
    `);
    const [one, two, three] = Array.from(
      el.querySelectorAll<ListItem>('wc-list-item'),
    );
    await two.updateComplete;
    const radius = (item: ListItem) =>
      getComputedStyle(item.shadowRoot!.querySelector('.background')!)
        .borderStartStartRadius;
    expect(radius(two)).to.equal('16px');
    expect(radius(one)).to.equal('16px');
    expect(radius(three)).to.equal('8px');
  });

  it('pops the star at the score a person picks', async () => {
    const el = await fixture<Rating>(
      html`<wc-rating label="Score"></wc-rating>`,
    );
    const stars = el.shadowRoot!.querySelectorAll<HTMLElement>('.star');
    stars[2].click();
    await el.updateComplete;
    await el.updateComplete;
    expect(el.value).to.equal(3);
    expect(scales(stars[2])[0]).to.equal('0.7');
  });
});
