/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, waitUntil } from '@open-wc/testing';
import { a11ySnapshot } from '@web/test-runner-commands';
import { Field } from '../src/field/index.js';
import { Item } from '../src/item/index.js';
import { Menu, MenuItem } from '../src/menu/index.js';
import { Select, SelectOptionElement } from '../src/select/index.js';

/*
  A closed menu must not be in the accessibility tree: a screen reader could otherwise browse the
  options of a select nobody opened, while its combobox says aria-expanded="false". These tests
  read the browser's own tree (Chrome DevTools Protocol, through a11ySnapshot), because the menu
  surface was only made transparent, which hides nothing from assistive technology.
 */

for (const [tag, ctor] of [
  ['wc-item', Item],
  ['wc-menu', Menu],
  ['wc-menu-item', MenuItem],
  ['wc-field', Field],
  ['wc-option', SelectOptionElement],
  ['wc-select', Select],
] as const) {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}

interface AXNode {
  role: string;
  name: string;
  children?: AXNode[];
}

/** Nodes in the page's accessibility tree whose role is one of `roles`, in document order. */
async function axNodes(...roles: string[]): Promise<AXNode[]> {
  const root = (await a11ySnapshot({})) as unknown as AXNode;
  const found: AXNode[] = [];
  const walk = (node: AXNode) => {
    if (roles.includes(node.role)) found.push(node);
    node.children?.forEach(walk);
  };
  walk(root);
  return found;
}

/** Whether the menu's surface has left the top layer (after the exit transition). */
function surfaceHidden(menu: Menu) {
  const surface = menu.shadowRoot!.querySelector<HTMLElement>('.menu')!;
  return !surface.matches(':popover-open');
}

describe('Menu accessibility tree', () => {
  it('exposes a select’s options only while it is open', async () => {
    const el = await fixture<Select>(html`
      <wc-select label="Visibility">
        <wc-option value="public">Public</wc-option>
        <wc-option value="private">Private</wc-option>
        <wc-option value="team">Team</wc-option>
      </wc-select>
    `);
    const menu = el.shadowRoot!.querySelector<Menu>('wc-menu')!;
    await menu.updateComplete;

    expect(await axNodes('listbox', 'option'), 'closed').to.have.length(0);
    expect(await axNodes('combobox'), 'the combobox stays').to.have.length(1);

    el.shadowRoot!.querySelector<HTMLElement>('.select-trigger')!.click();
    await el.updateComplete;
    await menu.updateComplete;
    expect(menu.open).to.be.true;

    const listboxes = await axNodes('listbox');
    expect(listboxes, 'open listbox').to.have.length(1);
    expect(listboxes[0].name).to.equal('Visibility');
    const options = await axNodes('option');
    expect(options.map(option => option.name)).to.deep.equal([
      'Public',
      'Private',
      'Team',
    ]);

    menu.close();
    await menu.updateComplete;
    await waitUntil(() => surfaceHidden(menu), 'menu surface hidden');
    expect(await axNodes('listbox', 'option'), 'closed again').to.have.length(
      0,
    );
  });

  it('keeps a closed menu and its items out of the tree', async () => {
    const el = await fixture<Menu>(html`
      <wc-menu>
        <wc-menu-item>Cut</wc-menu-item>
        <wc-menu-item>Copy</wc-menu-item>
      </wc-menu>
    `);

    expect(await axNodes('menu', 'menuitem'), 'closed').to.have.length(0);

    el.show();
    await el.updateComplete;
    expect(await axNodes('menu'), 'open menu').to.have.length(1);
    expect(await axNodes('menuitem'), 'open items').to.have.length(2);

    el.close();
    await el.updateComplete;
    await waitUntil(() => surfaceHidden(el), 'menu surface hidden');
    expect(await axNodes('menu', 'menuitem'), 'closed again').to.have.length(0);
  });

  it('still runs the enter and exit transitions', async () => {
    // The duration tokens come from the global theme, which tests do not load.
    const el = await fixture<Menu>(html`
      <wc-menu style="--duration-medium1: 200ms; --duration-short4: 150ms">
        <wc-menu-item>Cut</wc-menu-item>
      </wc-menu>
    `);
    const surface = el.shadowRoot!.querySelector<HTMLElement>('.menu')!;
    const opacityTransition = () =>
      surface
        .getAnimations()
        .find(
          animation =>
            (animation as CSSTransition).transitionProperty === 'opacity',
        );

    el.show();
    await el.updateComplete;
    expect(el.hasAttribute('data-showing')).to.be.true;
    const enter = opacityTransition();
    expect(enter, 'enter transition').to.exist;
    // Jump to the end rather than wait: a busy test page may not advance animations.
    enter?.finish();

    el.close();
    await el.updateComplete;
    // The surface stays shown, fading out, until the exit transition ends.
    expect(surface.matches(':popover-open')).to.be.true;
    expect(el.hasAttribute('data-showing')).to.be.true;
    const exit = opacityTransition();
    expect(exit, 'exit transition').to.exist;
    exit?.finish();

    await waitUntil(() => surfaceHidden(el), 'menu surface hidden');
    expect(el.hasAttribute('data-showing')).to.be.false;
    expect(getComputedStyle(el).visibility).to.equal('hidden');
  });
});
