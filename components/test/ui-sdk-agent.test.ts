/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, oneEvent } from '@open-wc/testing';
import { createAgent } from '../src/agent.js';
import { Button } from '../src/button/button/button.js';
import { Input } from '../src/input/index.js';
import { Field } from '../src/field/index.js';
import { Item } from '../src/item/index.js';
import { Menu, MenuItem } from '../src/menu/index.js';
import { Select, SelectOptionElement } from '../src/select/index.js';
import { Checkbox } from '../src/checkbox/checkbox.js';
import { Switch } from '../src/switch/switch.js';
import { Radio } from '../src/radio/radio.js';

for (const [tag, element] of [
  ['wc-input', Input],
  ['wc-checkbox', Checkbox],
  ['wc-switch', Switch],
  ['wc-radio', Radio],
  ['wc-button', Button],
  ['wc-field', Field],
  ['wc-item', Item],
  ['wc-menu', Menu],
  ['wc-menu-item', MenuItem],
  ['wc-select', Select],
  ['wc-option', SelectOptionElement],
] as const) {
  if (!customElements.get(tag)) customElements.define(tag, element);
}

// The agent bridge must exist before components render, so it hears them as they're made.
const agent = createAgent();

type Entry = {
  ref: string;
  component: string;
  label?: string;
  value?: unknown;
  checked?: unknown;
  actions?: string[];
  items?: { value: string; label: string }[];
};

async function entries(): Promise<Entry[]> {
  const snapshot = (await agent.snapshot()) as unknown;
  const list = Array.isArray(snapshot)
    ? snapshot
    : ((snapshot as { components?: Entry[] }).components ?? []);
  return list as Entry[];
}

// eslint-disable-next-line func-names
describe('ui-sdk agent bridge (spike)', function () {
  // Under full-suite load, acts here took longer than mocha's 2 s default in our runs.
  this.timeout(15000);

  it('lists wc-input with its label, value and actions', async () => {
    await fixture<Input>(
      html`<wc-input label="Project name" value="Apollo"></wc-input>`,
    );
    const entry = (await entries()).find(e => e.label === 'Project name');
    expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
    expect(entry?.component).to.equal('input');
    expect(entry?.value).to.equal('Apollo');
    expect(entry?.actions).to.include('setValue');
  });

  it('lets an agent set the value through wc-input', async () => {
    const el = await fixture<Input>(
      html`<wc-input label="Codename" value="Apollo"></wc-input>`,
    );
    const input = oneEvent(el, 'input');
    const change = oneEvent(el, 'change');
    const result = await agent.act({
      steps: [{ ref: 'Codename', action: 'setValue', args: ['Atlas'] }],
    });
    expect((result as { ok?: boolean }).ok, JSON.stringify(result)).to.equal(
      true,
    );
    expect((await input).detail.value).to.equal('Atlas');
    expect((await change).detail.value).to.equal('Atlas');
    expect(el.value).to.equal('Atlas');
  });

  it('sees values the person types', async () => {
    const el = await fixture<Input>(
      html`<wc-input label="Owner" value=""></wc-input>`,
    );
    const native = el.shadowRoot!.querySelector('input')!;
    native.value = 'Hollis';
    native.dispatchEvent(new Event('input', { bubbles: true }));
    await el.updateComplete;
    const entry = (await entries()).find(e => e.label === 'Owner');
    expect(entry?.value).to.equal('Hollis');
  });

  it('sees values the app sets on wc-input', async () => {
    const el = await fixture<Input>(
      html`<wc-input label="Region" value="eu"></wc-input>`,
    );
    el.value = 'us';
    await el.updateComplete;
    const entry = (await entries()).find(e => e.label === 'Region');
    expect(entry?.value).to.equal('us');
  });

  describe('wc-select', () => {
    const fruit = html`<wc-select label="Fruit" value="apple">
      <wc-option value="apple">Apple</wc-option>
      <wc-option value="banana">Banana</wc-option>
      <wc-option value="cherry" disabled>Cherry</wc-option>
    </wc-select>`;

    it('is listed with its label, value and items', async () => {
      await fixture<Select>(fruit);
      const entry = (await entries()).find(e => e.label === 'Fruit');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.value).to.equal('apple');
      expect(entry?.actions).to.include('setValue');
      expect(entry?.items?.map(i => i.label)).to.deep.equal([
        'Apple',
        'Banana',
        'Cherry',
      ]);
    });

    it('takes an item by its label and fires change', async () => {
      const el = await fixture<Select>(fruit);
      const change = oneEvent(el, 'change');
      const result = (await agent.act({
        steps: [{ ref: 'Fruit', action: 'setValue', args: ['Banana'] }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      expect((await change).detail.value).to.equal('banana');
      expect(el.value).to.equal('banana');
    });

    it('refuses a value that is not one of its items', async () => {
      const el = await fixture<Select>(fruit);
      const result = (await agent.act({
        steps: [{ ref: 'Fruit', action: 'setValue', args: ['Durian'] }],
      })) as { ok: boolean; error?: { message: string } };
      expect(result.ok).to.equal(false);
      expect(result.error?.message).to.contain('Apple, Banana, Cherry');
      expect(el.value).to.equal('apple');
    });

    it('follows values the app sets', async () => {
      const el = await fixture<Select>(fruit);
      el.value = 'banana';
      await el.updateComplete;
      const entry = (await entries()).find(e => e.label === 'Fruit');
      expect(entry?.value).to.equal('banana');
    });

    it('offers no actions while disabled', async () => {
      const el = await fixture<Select>(
        html`<wc-select label="Locked fruit" value="apple" disabled>
          <wc-option value="apple">Apple</wc-option>
          <wc-option value="banana">Banana</wc-option>
        </wc-select>`,
      );
      const result = (await agent.act({
        steps: [{ ref: 'Locked fruit', action: 'setValue', args: ['banana'] }],
      })) as { ok: boolean };
      expect(result.ok).to.equal(false);
      expect(el.value).to.equal('apple');
    });

    it('sets every value of a multi-select', async () => {
      const el = await fixture<Select>(
        html`<wc-select label="Toppings" multiple value="cheese">
          <wc-option value="cheese">Cheese</wc-option>
          <wc-option value="olives">Olives</wc-option>
          <wc-option value="basil">Basil</wc-option>
        </wc-select>`,
      );
      const change = oneEvent(el, 'change');
      const result = (await agent.act({
        steps: [
          { ref: 'Toppings', action: 'setValue', args: [['Olives', 'basil']] },
        ],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      expect((await change).detail.values).to.deep.equal(['olives', 'basil']);
      expect(el.value).to.equal('olives,basil');
    });
  });

  describe('wc-button', () => {
    it('is listed by its slotted label and presses like a click', async () => {
      const form = await fixture<HTMLFormElement>(
        html`<form>
          <wc-button type="submit">Save changes</wc-button>
        </form>`,
      );
      let submits = 0;
      form.addEventListener('submit', event => {
        event.preventDefault();
        submits += 1;
      });
      const button = form.querySelector('wc-button')!;
      const click = oneEvent(button, 'click');
      const result = (await agent.act({
        steps: [{ ref: 'Save changes', action: 'press' }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      await click;
      expect(submits).to.equal(1);
    });

    it('offers nothing while disabled', async () => {
      await fixture(html`<wc-button disabled>Delete project</wc-button>`);
      const entry = (await entries()).find(e => e.label === 'Delete project');
      expect(entry?.actions).to.deep.equal([]);
    });

    it('keeps an explicit aria-label as its name', async () => {
      const el = await fixture<Button>(
        html`<wc-button aria-label="Close dialog">×</wc-button>`,
      );
      const inner = el.shadowRoot!.querySelector('button')!;
      expect(inner.getAttribute('aria-label')).to.equal('Close dialog');
    });
  });

  describe('wc-checkbox', () => {
    it('is listed with its label and checked state, with setChecked', async () => {
      await fixture<Checkbox>(
        html`<wc-checkbox label="Accept terms" checked></wc-checkbox>`,
      );
      const entry = (await entries()).find(e => e.label === 'Accept terms');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.checked).to.equal(true);
      expect(entry?.actions).to.deep.equal(['setChecked']);
    });

    it('takes setChecked and fires change like a click', async () => {
      const el = await fixture<Checkbox>(
        html`<wc-checkbox label="Notify me"></wc-checkbox>`,
      );
      const change = oneEvent(el, 'change');
      const result = (await agent.act({
        steps: [{ ref: 'Notify me', action: 'setChecked', args: [true] }],
      })) as { ok: boolean };
      expect(result.ok).to.equal(true);
      const { detail } = await change;
      expect(detail.checked, JSON.stringify(detail)).to.equal(true);
      expect(el.checked).to.equal(true);
    });

    it('offers nothing while disabled', async () => {
      await fixture(html`<wc-checkbox label="Locked" disabled></wc-checkbox>`);
      const entry = (await entries()).find(e => e.label === 'Locked');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-switch', () => {
    it('is listed with its label and state, with setChecked', async () => {
      await fixture<Switch>(
        html`<wc-switch label="Wi-Fi" checked></wc-switch>`,
      );
      const entry = (await entries()).find(e => e.label === 'Wi-Fi');
      expect(entry?.checked).to.equal(true);
      expect(entry?.actions).to.deep.equal(['setChecked']);
    });

    it('takes setChecked and fires change like a click', async () => {
      const el = await fixture<Switch>(
        html`<wc-switch label="Sync"></wc-switch>`,
      );
      const change = oneEvent(el, 'change');
      const result = (await agent.act({
        steps: [{ ref: 'Sync', action: 'setChecked', args: [true] }],
      })) as { ok: boolean };
      expect(result.ok).to.equal(true);
      const { detail } = await change;
      expect(detail.checked, JSON.stringify(detail)).to.equal(true);
      expect(el.checked).to.equal(true);
    });

    it('offers nothing while disabled', async () => {
      await fixture(html`<wc-switch label="Managed" disabled></wc-switch>`);
      const entry = (await entries()).find(e => e.label === 'Managed');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-radio', () => {
    const plans = html`
      <wc-radio name="plan" value="basic" label="Basic"></wc-radio>
      <wc-radio name="plan" value="pro" label="Pro" checked></wc-radio>
    `;

    it('is listed with its label and actions, with select only', async () => {
      await fixture(plans);
      const entry = (await entries()).find(e => e.label === 'Basic');
      expect(entry?.checked).to.equal(false);
      expect(entry?.actions).to.deep.equal(['select']);
    });

    it('selects by label and unchecks its group', async () => {
      const group = await fixture<HTMLDivElement>(html`<div>${plans}</div>`);
      const basic = group.querySelector<Radio>('wc-radio[value="basic"]')!;
      const pro = group.querySelector<Radio>('wc-radio[value="pro"]')!;
      const change = oneEvent(basic, 'change');
      const result = (await agent.act({
        steps: [{ ref: 'Basic', action: 'select' }],
      })) as { ok: boolean };
      expect(result.ok).to.equal(true);
      await change;
      expect(basic.checked).to.equal(true);
      expect(pro.checked).to.equal(false);
    });
  });
});
