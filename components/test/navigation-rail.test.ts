/// <reference types="mocha" />
import { html } from 'lit';
import { expect, fixture, oneEvent } from '@open-wc/testing';
import { a11ySnapshot, sendKeys } from '@web/test-runner-commands';
import {
  NavigationRail,
  NavigationRailItem,
} from '../src/navigation-rail/index.js';

if (!customElements.get('wc-navigation-rail')) {
  customElements.define('wc-navigation-rail', NavigationRail);
}
if (!customElements.get('wc-navigation-rail-item')) {
  customElements.define('wc-navigation-rail-item', NavigationRailItem);
}

interface AXNode {
  role: string;
  name: string;
  children?: AXNode[];
}

async function axFind(role: string, name: string): Promise<AXNode | undefined> {
  const root = (await a11ySnapshot({})) as unknown as AXNode;
  let found: AXNode | undefined;
  const walk = (node: AXNode) => {
    if (node.role === role && node.name.includes(name)) found = node;
    node.children?.forEach(walk);
  };
  walk(root);
  return found;
}

function items(el: NavigationRail) {
  return Array.from(
    el.querySelectorAll<NavigationRailItem>('wc-navigation-rail-item'),
  );
}

describe('NavigationRail', () => {
  it('paints its container color down to the bottom edge', async () => {
    const wrapper = await fixture<HTMLDivElement>(
      html`<div style="height: 400px">
        <wc-navigation-rail></wc-navigation-rail>
      </div>`,
    );
    const el = wrapper.firstElementChild as NavigationRail;
    await el.updateComplete;
    const rail = el.shadowRoot?.querySelector<HTMLElement>('.rail');
    expect(rail).to.exist;
    const host = el.getBoundingClientRect();
    const box = rail?.getBoundingClientRect();
    expect(box?.top ?? -1).to.be.closeTo(host.top, 1);
    expect(box?.bottom ?? -1).to.be.closeTo(host.bottom, 1);
    // The 24dp inset is padding inside the container, not a gap around it.
    expect(
      parseFloat(rail ? getComputedStyle(rail).paddingTop : '0'),
    ).to.be.greaterThan(0);
  });

  it('is a navigation landmark through ElementInternals, not an attribute', async () => {
    const el = await fixture<NavigationRail>(
      html`<wc-navigation-rail></wc-navigation-rail>`,
    );
    expect(el.hasAttribute('role')).to.be.false;
    expect(el.getAttribute('aria-label')).to.equal('Main navigation');
    expect(
      (el as unknown as { internals: { role: string | null } }).internals.role,
    ).to.equal('navigation');
  });

  it('keeps an author-set aria-label', async () => {
    const el = await fixture<NavigationRail>(
      html`<wc-navigation-rail aria-label="Mail"></wc-navigation-rail>`,
    );
    await el.updateComplete;
    expect(el.getAttribute('aria-label')).to.equal('Mail');
  });

  it('exposes a list with list items', async () => {
    const el = await fixture<NavigationRail>(html`
      <wc-navigation-rail>
        <wc-navigation-rail-item>A</wc-navigation-rail-item>
        <wc-navigation-rail-item>B</wc-navigation-rail-item>
      </wc-navigation-rail>
    `);
    await el.updateComplete;
    expect(
      el.shadowRoot?.querySelector('.items')?.getAttribute('role'),
    ).to.equal('list');
    for (const item of items(el)) {
      expect(
        (item as unknown as { internals: { role: string | null } }).internals
          .role,
      ).to.equal('listitem');
    }
  });

  it('defaults to collapsed and syncs the expanded layout to items', async () => {
    const el = await fixture<NavigationRail>(html`
      <wc-navigation-rail>
        <wc-navigation-rail-item>A</wc-navigation-rail-item>
      </wc-navigation-rail>
    `);
    const [item] = items(el);
    await item.updateComplete;
    expect(el.mode).to.equal('collapsed');
    expect(item.expanded).to.be.false;

    el.mode = 'expanded';
    await el.updateComplete;
    await item.updateComplete;
    expect(item.expanded).to.be.true;
    expect(
      item.shadowRoot
        ?.querySelector('.item')
        ?.classList.contains('layout-expanded'),
    ).to.be.true;
  });

  it('is wider expanded than collapsed, with the label beside the icon', async () => {
    const el = await fixture<NavigationRail>(html`
      <wc-navigation-rail style="transition: none">
        <wc-navigation-rail-item>A</wc-navigation-rail-item>
      </wc-navigation-rail>
    `);
    const collapsed = el.getBoundingClientRect().width;
    el.mode = 'expanded';
    await el.updateComplete;
    const [item] = items(el);
    await item.updateComplete;
    expect(el.getBoundingClientRect().width).to.be.greaterThan(collapsed + 50);
    const root = item.shadowRoot as ShadowRoot;
    const icon = root
      .querySelector('.icon-container')
      ?.getBoundingClientRect() as DOMRect;
    const label = root
      .querySelector('.label')
      ?.getBoundingClientRect() as DOMRect;
    expect(label.left).to.be.greaterThan(icon.right - 1);
  });

  it('keeps the label in the accessible name of an icon-only rail', async () => {
    const el = await fixture<NavigationRail>(html`
      <wc-navigation-rail icon-only>
        <wc-navigation-rail-item value="home">
          <span slot="icon">H</span>
          Home
        </wc-navigation-rail-item>
      </wc-navigation-rail>
    `);
    const [item] = items(el);
    await item.updateComplete;
    expect(item.iconOnly).to.be.true;
    const label = item.shadowRoot?.querySelector<HTMLElement>('.label');
    expect(label?.classList.contains('visually-hidden')).to.be.true;
    expect(getComputedStyle(label as HTMLElement).display).to.not.equal('none');
    expect(await axFind('button', 'Home')).to.exist;
  });

  it('fires change with the item and moves aria-current', async () => {
    const el = await fixture<NavigationRail>(html`
      <wc-navigation-rail>
        <wc-navigation-rail-item value="a" current>A</wc-navigation-rail-item>
        <wc-navigation-rail-item value="b">B</wc-navigation-rail-item>
      </wc-navigation-rail>
    `);
    const [a, b] = items(el);
    await Promise.all([a.updateComplete, b.updateComplete]);
    setTimeout(() => b.click());
    const event = (await oneEvent(el, 'change')) as CustomEvent;
    expect(event.detail).to.include({ value: 'b', index: 1, item: b });
    await Promise.all([a.updateComplete, b.updateComplete]);
    expect(a.current).to.be.false;
    expect(
      b.shadowRoot?.querySelector('#item')?.getAttribute('aria-current'),
    ).to.equal('page');
  });

  it('is reachable with the keyboard', async () => {
    const el = await fixture<NavigationRail>(html`
      <wc-navigation-rail>
        <wc-navigation-rail-item value="a">A</wc-navigation-rail-item>
        <wc-navigation-rail-item value="b">B</wc-navigation-rail-item>
      </wc-navigation-rail>
    `);
    const [a, b] = items(el);
    await Promise.all([a.updateComplete, b.updateComplete]);
    a.focus();
    await sendKeys({ press: 'Tab' });
    setTimeout(() => sendKeys({ press: 'Enter' }));
    const event = (await oneEvent(el, 'change')) as CustomEvent;
    expect(event.detail.value).to.equal('b');
  });

  it('shows a dot badge without text', async () => {
    const item = await fixture<NavigationRailItem>(
      html`<wc-navigation-rail-item badge-dot>Inbox</wc-navigation-rail-item>`,
    );
    const badge = item.shadowRoot?.querySelector<HTMLElement>('.badge');
    expect(badge?.hidden).to.be.false;
    const box = (badge as HTMLElement).getBoundingClientRect();
    expect(box.width).to.be.lessThan(12);
    expect(box.height).to.be.lessThan(12);
  });

  it('lays out the menu, fab and header slots only when they have content', async () => {
    const empty = await fixture<NavigationRail>(
      html`<wc-navigation-rail></wc-navigation-rail>`,
    );
    await empty.updateComplete;
    const top = (rail: NavigationRail) =>
      rail.shadowRoot?.querySelector<HTMLElement>('.top') as HTMLElement;
    expect(getComputedStyle(top(empty)).display).to.equal('none');

    const full = await fixture<NavigationRail>(html`
      <wc-navigation-rail>
        <button slot="menu" aria-label="Menu">M</button>
        <button slot="fab" aria-label="Compose">F</button>
      </wc-navigation-rail>
    `);
    await full.updateComplete;
    expect(getComputedStyle(top(full)).display).to.equal('flex');
  });

  describe('modal', () => {
    it('shows a scrim only while expanded and closes on scrim click', async () => {
      const el = await fixture<NavigationRail>(
        html`<wc-navigation-rail modal></wc-navigation-rail>`,
      );
      expect(el.shadowRoot?.querySelector('.scrim')).to.not.exist;
      el.mode = 'expanded';
      await el.updateComplete;
      const scrim = el.shadowRoot?.querySelector<HTMLElement>('.scrim');
      expect(scrim).to.exist;
      expect(getComputedStyle(el).position).to.equal('fixed');
      setTimeout(() => scrim?.click());
      await oneEvent(el, 'close');
      await el.updateComplete;
      expect(el.mode).to.equal('collapsed');
      expect(el.shadowRoot?.querySelector('.scrim')).to.not.exist;
    });

    it('closes on Escape', async () => {
      const el = await fixture<NavigationRail>(html`
        <wc-navigation-rail modal mode="expanded">
          <wc-navigation-rail-item>A</wc-navigation-rail-item>
        </wc-navigation-rail>
      `);
      items(el)[0].focus();
      setTimeout(() => sendKeys({ press: 'Escape' }));
      await oneEvent(el, 'close');
      expect(el.mode).to.equal('collapsed');
    });

    it('does not close a non-modal rail on Escape', async () => {
      const el = await fixture<NavigationRail>(html`
        <wc-navigation-rail mode="expanded">
          <wc-navigation-rail-item>A</wc-navigation-rail-item>
        </wc-navigation-rail>
      `);
      items(el)[0].focus();
      await sendKeys({ press: 'Escape' });
      expect(el.mode).to.equal('expanded');
    });
  });

  it('toggle() switches between the forms', async () => {
    const el = await fixture<NavigationRail>(
      html`<wc-navigation-rail></wc-navigation-rail>`,
    );
    el.toggle();
    expect(el.mode).to.equal('expanded');
    el.toggle();
    expect(el.mode).to.equal('collapsed');
  });

  it('does not override the reduced-motion spring tokens on its items', () => {
    const css = NavigationRailItem.elementStyles
      .map(
        style => (style as CSSStyleSheet & { cssText?: string }).cssText ?? '',
      )
      .join('');
    expect(css).to.contain('motion-spring');
    expect(css).to.not.contain('prefers-reduced-motion');
  });
});
