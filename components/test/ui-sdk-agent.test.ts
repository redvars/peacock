/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { createAgent } from '../src/agent.js';
import { setPeacockAi } from '../src/__internal/ai/config.js';
import { Button } from '../src/button/button/button.js';
import { Input } from '../src/input/index.js';
import { Field } from '../src/field/index.js';
import { Item } from '../src/item/index.js';
import { Menu, MenuItem } from '../src/menu/index.js';
import { Select, SelectOptionElement } from '../src/select/index.js';
import { Checkbox } from '../src/checkbox/checkbox.js';
import { Switch } from '../src/switch/switch.js';
import { Radio } from '../src/radio/radio.js';
import { Textarea } from '../src/textarea/index.js';
import { PasswordField } from '../src/password-field/index.js';
import { NumberField } from '../src/number-field/index.js';
import { AccordionItem } from '../src/accordion/index.js';
import { Tab, TabGroup, TabPanel, Tabs } from '../src/tabs/index.js';
import { Step, Stepper } from '../src/stepper/index.js';
import { Modal } from '../src/modal/index.js';
import { DropdownButton } from '../src/dropdown-button/index.js';
import { SplitButton } from '../src/split-button/index.js';

for (const [tag, element] of [
  ['wc-input', Input],
  ['wc-checkbox', Checkbox],
  ['wc-switch', Switch],
  ['wc-radio', Radio],
  ['wc-textarea', Textarea],
  ['wc-password-field', PasswordField],
  ['wc-number-field', NumberField],
  ['wc-accordion-item', AccordionItem],
  ['wc-tab-group', TabGroup],
  ['wc-tabs', Tabs],
  ['wc-tab', Tab],
  ['wc-tab-panel', TabPanel],
  ['wc-stepper', Stepper],
  ['wc-step', Step],
  ['wc-modal', Modal],
  ['wc-dropdown-button', DropdownButton],
  ['wc-split-button', SplitButton],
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

/** The bridge acts only while AI is on for the page: turn it on for a suite, and off after it. */
const withAi = () => {
  beforeEach(() => setPeacockAi({ enabled: true }));
  afterEach(() => setPeacockAi({}));
};

type Entry = {
  ref: string;
  component: string;
  label?: string;
  value?: unknown;
  checked?: unknown;
  open?: unknown;
  selected?: unknown;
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
    withAi();

    it('is listed with its label and checked state, with setChecked', async () => {
      await fixture<Checkbox>(
        html`<wc-checkbox label="Accept terms" checked></wc-checkbox>`,
      );
      const entry = (await entries()).find(e => e.label === 'Accept terms');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.checked).to.equal(true);
      expect(entry?.actions).to.deep.equal(['setChecked']);
    });

    it('offers setChecked as a suggestion, without firing change', async () => {
      const el = await fixture<Checkbox>(
        html`<wc-checkbox label="Notify me"></wc-checkbox>`,
      );
      let changed = false;
      el.addEventListener('change', () => {
        changed = true;
      });
      const result = (await agent.act({
        steps: [{ ref: 'Notify me', action: 'setChecked', args: [true] }],
      })) as { ok: boolean };
      expect(result.ok).to.equal(true);
      expect(el.checked).to.equal(true);
      expect(el.suggestion?.value).to.equal(true);
      expect(changed).to.equal(false);
    });

    it('offers nothing while AI is off', async () => {
      setPeacockAi({ enabled: false });
      await fixture(html`<wc-checkbox label="Plain"></wc-checkbox>`);
      const entry = (await entries()).find(e => e.label === 'Plain');
      expect(entry?.actions).to.deep.equal([]);
    });

    it('offers nothing while disabled', async () => {
      await fixture(html`<wc-checkbox label="Locked" disabled></wc-checkbox>`);
      const entry = (await entries()).find(e => e.label === 'Locked');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-switch', () => {
    withAi();

    it('is listed with its label and state, with setChecked', async () => {
      await fixture<Switch>(
        html`<wc-switch label="Wi-Fi" checked></wc-switch>`,
      );
      const entry = (await entries()).find(e => e.label === 'Wi-Fi');
      expect(entry?.checked).to.equal(true);
      expect(entry?.actions).to.deep.equal(['setChecked']);
    });

    it('offers setChecked as a suggestion, without firing change', async () => {
      const el = await fixture<Switch>(
        html`<wc-switch label="Sync"></wc-switch>`,
      );
      let changed = false;
      el.addEventListener('change', () => {
        changed = true;
      });
      const result = (await agent.act({
        steps: [{ ref: 'Sync', action: 'setChecked', args: [true] }],
      })) as { ok: boolean };
      expect(result.ok).to.equal(true);
      expect(el.checked).to.equal(true);
      expect(el.suggestion?.value).to.equal(true);
      expect(changed).to.equal(false);
    });

    it('offers nothing while disabled', async () => {
      await fixture(html`<wc-switch label="Managed" disabled></wc-switch>`);
      const entry = (await entries()).find(e => e.label === 'Managed');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-radio', () => {
    withAi();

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

    it('suggests a selection that unchecks its group only when shown', async () => {
      const group = await fixture<HTMLDivElement>(html`<div>${plans}</div>`);
      const basic = group.querySelector<Radio>('wc-radio[value="basic"]')!;
      const pro = group.querySelector<Radio>('wc-radio[value="pro"]')!;
      const result = (await agent.act({
        steps: [{ ref: 'Basic', action: 'select' }],
      })) as { ok: boolean };
      expect(result.ok).to.equal(true);
      expect(basic.suggestion?.value).to.equal(true);
      await waitUntil(() => !pro.checked, 'the group unchecks the other radio');
      expect(basic.checked).to.equal(true);
    });

    it('offers nothing while AI is off', async () => {
      setPeacockAi({ enabled: false });
      await fixture(
        html`<wc-radio name="off" label="Off" value="x"></wc-radio>`,
      );
      const entry = (await entries()).find(e => e.label === 'Off');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-textarea', () => {
    withAi();

    it('is listed with its label and value, with setValue', async () => {
      await fixture<Textarea>(
        html`<wc-textarea label="Summary" value="Draft"></wc-textarea>`,
      );
      const entry = (await entries()).find(e => e.label === 'Summary');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.value).to.equal('Draft');
      expect(entry?.actions).to.deep.equal(['setValue']);
    });

    it('offers setValue as a suggestion, without firing input or change', async () => {
      const el = await fixture<Textarea>(
        html`<wc-textarea label="Notes" value=""></wc-textarea>`,
      );
      let fired = false;
      const note = () => {
        fired = true;
      };
      el.addEventListener('input', note);
      el.addEventListener('change', note);
      const result = (await agent.act({
        steps: [{ ref: 'Notes', action: 'setValue', args: ['Atlas kickoff'] }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      expect(el.value).to.equal('Atlas kickoff');
      expect(el.suggestion?.value).to.equal('Atlas kickoff');
      expect(fired).to.equal(false);
    });

    it('offers nothing while AI is off', async () => {
      setPeacockAi({ enabled: false });
      await fixture(html`<wc-textarea label="Plain" value=""></wc-textarea>`);
      const entry = (await entries()).find(e => e.label === 'Plain');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-number-field', () => {
    withAi();

    it('offers setValue as a suggestion and reads it as a number', async () => {
      const el = await fixture<NumberField>(
        html`<wc-number-field label="Seats" value="1"></wc-number-field>`,
      );
      const result = (await agent.act({
        steps: [{ ref: 'Seats', action: 'setValue', args: ['12'] }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      expect(el.suggestion?.value).to.equal(12);
      expect(el.value).to.equal(12);
    });
  });

  describe('wc-accordion-item', () => {
    withAi();

    it('is listed by its heading, with its open state and setOpen', async () => {
      await fixture(
        html`<wc-accordion-item
          ><span slot="heading">Billing</span>Body</wc-accordion-item
        >`,
      );
      const entry = (await entries()).find(e => e.label === 'Billing');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.open).to.equal(false);
      expect(entry?.actions).to.include('setOpen');
    });

    it('opens when an agent asks, and fires open with reason api', async () => {
      const el = await fixture<AccordionItem>(
        html`<wc-accordion-item
          ><span slot="heading">Terms</span>Body</wc-accordion-item
        >`,
      );
      const opened = oneEvent(el, 'open');
      const result = (await agent.act({
        steps: [{ ref: 'Terms', action: 'setOpen', args: [true] }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      const { detail } = await opened;
      expect(detail.reason).to.equal('api');
      expect(el.open).to.equal(true);
    });

    it('offers nothing while disabled', async () => {
      await fixture(
        html`<wc-accordion-item disabled
          ><span slot="heading">Locked</span>Body</wc-accordion-item
        >`,
      );
      const entry = (await entries()).find(e => e.label === 'Locked');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-tab', () => {
    const sections = html`<wc-tab-group>
      <wc-tabs aria-label="Sections">
        <wc-tab value="billing" selected>Billing</wc-tab>
        <wc-tab value="team">Team</wc-tab>
      </wc-tabs>
      <wc-tab-panel value="billing">Billing panel</wc-tab-panel>
      <wc-tab-panel value="team">Team panel</wc-tab-panel>
    </wc-tab-group>`;

    it('is listed by its label with its selection and select', async () => {
      await fixture(sections);
      const entry = (await entries()).find(e => e.label === 'Team');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.selected).to.equal(false);
      expect(entry?.actions).to.include('select');
    });

    it('selects by label, as a click does, and shows its panel', async () => {
      const group = await fixture<TabGroup>(sections);
      const team = group.querySelector<Tab>('wc-tab[value="team"]')!;
      const panel = group.querySelector<TabPanel>(
        'wc-tab-panel[value="team"]',
      )!;
      const result = (await agent.act({
        steps: [{ ref: 'Team', action: 'select' }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      await waitUntil(() => team.selected, 'Team is selected');
      expect(panel.active).to.equal(true);
    });

    it('offers nothing while disabled', async () => {
      await fixture(
        html`<wc-tab-group>
          <wc-tabs><wc-tab value="a" disabled>Locked</wc-tab></wc-tabs>
          <wc-tab-panel value="a">A</wc-tab-panel>
        </wc-tab-group>`,
      );
      const entry = (await entries()).find(e => e.label === 'Locked');
      expect(entry?.actions).to.deep.equal([]);
    });
  });

  describe('wc-step', () => {
    const flow = html`<wc-stepper navigation="free" current="cart">
      <wc-step value="cart" label="Cart"></wc-step>
      <wc-step value="shipping" label="Shipping"></wc-step>
    </wc-stepper>`;

    it('is listed by its label with its selection and select', async () => {
      await fixture(flow);
      const entry = (await entries()).find(e => e.label === 'Shipping');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.selected).to.equal(false);
      expect(entry?.actions).to.include('select');
    });

    it('selects by label, as a click does, and moves the stepper', async () => {
      const stepper = await fixture<Stepper>(flow);
      const result = (await agent.act({
        steps: [{ ref: 'Shipping', action: 'select' }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      await waitUntil(
        () => stepper.current === 'shipping',
        'the stepper moved',
      );
    });
  });

  describe('wc-modal', () => {
    // A closed modal has no rendered dialog, so the bridge does not list it: an agent reaches a
    // modal once it is open, and the app offers the control that opens it.
    it('is listed while open, by its heading, with setOpen', async () => {
      await fixture(
        html`<wc-modal open heading="Delete project">Body</wc-modal>`,
      );
      const entry = (await entries()).find(e => e.label === 'Delete project');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.open).to.equal(true);
      expect(entry?.actions).to.include('setOpen');
    });

    it('closes when an agent asks, firing close as hide does', async () => {
      const el = await fixture<Modal>(
        html`<wc-modal open heading="Confirm">Body</wc-modal>`,
      );
      const closed = oneEvent(el, 'close');
      const result = (await agent.act({
        steps: [{ ref: 'Confirm', action: 'setOpen', args: [false] }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      const { detail } = await closed;
      expect(detail.reason).to.equal('api');
      expect(el.open).to.equal(false);
    });
  });

  describe('wc-dropdown-button', () => {
    it('is listed by its text, with setOpen', async () => {
      await fixture(
        html`<wc-dropdown-button
          >Actions<wc-menu-item slot="menu"
            >Rename</wc-menu-item
          ></wc-dropdown-button
        >`,
      );
      const entry = (await entries()).find(e => e.label === 'Actions');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.actions).to.include('setOpen');
    });

    it('opens its menu when an agent asks', async () => {
      const el = await fixture<DropdownButton>(
        html`<wc-dropdown-button
          >Export<wc-menu-item slot="menu"
            >CSV</wc-menu-item
          ></wc-dropdown-button
        >`,
      );
      const trigger = el.shadowRoot!.querySelector('wc-button')!;
      const result = (await agent.act({
        steps: [{ ref: 'Export', action: 'setOpen', args: [true] }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      await waitUntil(
        () => trigger.getAttribute('aria-expanded') === 'true',
        'the menu opened',
      );
    });
  });

  describe('wc-menu-item', () => {
    it('is listed by its text while its menu is open, with select', async () => {
      const el = await fixture<DropdownButton>(
        html`<wc-dropdown-button
          >Export<wc-menu-item slot="menu"
            >CSV</wc-menu-item
          ></wc-dropdown-button
        >`,
      );
      const trigger = el.shadowRoot!.querySelector('wc-button')!;
      await agent.act({
        steps: [{ ref: 'Export', action: 'setOpen', args: [true] }],
      });
      await waitUntil(
        () => trigger.getAttribute('aria-expanded') === 'true',
        'the menu opened',
      );
      const entry = (await entries()).find(e => e.label === 'CSV');
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
      expect(entry?.actions).to.include('select');
    });

    it('picks an item as a click does: the item is clicked and the menu closes', async () => {
      const el = await fixture<DropdownButton>(
        html`<wc-dropdown-button
          >Export<wc-menu-item slot="menu"
            >CSV</wc-menu-item
          ></wc-dropdown-button
        >`,
      );
      const trigger = el.shadowRoot!.querySelector('wc-button')!;
      const item = el.querySelector<MenuItem>('wc-menu-item')!;
      await agent.act({
        steps: [{ ref: 'Export', action: 'setOpen', args: [true] }],
      });
      await waitUntil(
        () => trigger.getAttribute('aria-expanded') === 'true',
        'the menu opened',
      );
      let picked = false;
      item.addEventListener('click', () => {
        picked = true;
      });
      const result = (await agent.act({
        steps: [{ ref: 'CSV', action: 'select' }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      expect(picked).to.equal(true);
      await waitUntil(
        () => trigger.getAttribute('aria-expanded') === 'false',
        'the menu closed after the pick',
      );
    });
  });

  describe('wc-split-button', () => {
    const split = html`<wc-split-button
      >Publish<wc-menu-item slot="menu"
        >Save as draft</wc-menu-item
      ></wc-split-button
    >`;

    it('lists its menu trigger with setOpen', async () => {
      await fixture(split);
      const entry = (await entries()).find(e =>
        (e.actions ?? []).includes('setOpen'),
      );
      expect(entry, JSON.stringify(await agent.snapshot())).to.exist;
    });

    it('opens its menu when an agent asks', async () => {
      const el = await fixture<SplitButton>(split);
      const trigger = el.shadowRoot!.querySelector('wc-icon-button')!;
      const result = (await agent.act({
        steps: [
          {
            ref: (await entries()).find(e =>
              (e.actions ?? []).includes('setOpen'),
            )!.label!,
            action: 'setOpen',
            args: [true],
          },
        ],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      await waitUntil(
        () => trigger.getAttribute('aria-expanded') === 'true',
        'the menu opened',
      );
    });

    it('presses its primary action, which fires click', async () => {
      const el = await fixture<SplitButton>(split);
      const clicked = oneEvent(el, 'click');
      const result = (await agent.act({
        steps: [{ ref: 'Publish', action: 'press' }],
      })) as { ok: boolean };
      expect(result.ok, JSON.stringify(result)).to.equal(true);
      await clicked;
    });
  });

  describe('wc-password-field', () => {
    withAi();

    it('offers nothing, even with AI on, because it is sensitive', async () => {
      await fixture(html`<wc-password-field label="PIN"></wc-password-field>`);
      const entry = (await entries()).find(e => e.label === 'PIN');
      expect(entry?.actions).to.deep.equal([]);
    });
  });
});
