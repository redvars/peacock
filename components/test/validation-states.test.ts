/// <reference types="mocha" />
import { html } from 'lit';
import { fixture, expect } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import { Input } from '../src/input/input.js';
import { Field } from '../src/field/index.js';
import { Checkbox } from '../src/checkbox/checkbox.js';
import { axByRole } from './helpers/ax.js';

for (const [tag, element] of [
  ['wc-field', Field],
  ['wc-input', Input],
  ['wc-checkbox', Checkbox],
] as const) {
  if (!customElements.get(tag)) customElements.define(tag, element);
}

const hasState = (el: Element, state: string) => el.matches(`:state(${state})`);

describe('User validation states', () => {
  it('is neither user-invalid nor user-valid before the person interacts', async () => {
    const el = await fixture<Input>(
      html`<wc-input required label="Name"></wc-input>`,
    );
    await el.updateComplete;
    expect(el.matches(':invalid')).to.be.true;
    expect(hasState(el, 'user-invalid')).to.be.false;
    expect(hasState(el, 'user-valid')).to.be.false;
  });

  it('becomes user-invalid after editing and leaving, and user-valid once fixed', async () => {
    const el = await fixture<Input>(
      html`<div>
        <wc-input required label="Name" value="x"></wc-input
        ><button>after</button>
      </div>`,
    ).then(div => div.querySelector('wc-input') as Input);
    el.focus();
    await sendKeys({ press: 'Backspace' });
    await sendKeys({ press: 'Tab' });
    await el.updateComplete;
    expect(hasState(el, 'user-invalid')).to.be.true;
    expect(hasState(el, 'user-valid')).to.be.false;

    el.focus();
    await sendKeys({ type: 'Ada' });
    await sendKeys({ press: 'Tab' });
    await el.updateComplete;
    expect(hasState(el, 'user-invalid')).to.be.false;
    expect(hasState(el, 'user-valid')).to.be.true;
  });

  it('does not show an error for an untouched required field on blur', async () => {
    const wrapper = await fixture<HTMLDivElement>(
      html`<div>
        <wc-input required label="Name"></wc-input><button>after</button>
      </div>`,
    );
    const el = wrapper.querySelector('wc-input') as Input;
    el.focus();
    await sendKeys({ press: 'Tab' });
    await el.updateComplete;
    expect(hasState(el, 'user-invalid')).to.be.false;
  });

  it('shows user-invalid after a failed submit and clears on reset', async () => {
    const form = await fixture<HTMLFormElement>(
      html`<form><wc-input name="n" required label="Name"></wc-input></form>`,
    );
    const el = form.querySelector('wc-input') as Input;
    expect(form.reportValidity()).to.be.false;
    await el.updateComplete;
    expect(hasState(el, 'user-invalid')).to.be.true;
    form.reset();
    await el.updateComplete;
    expect(hasState(el, 'user-invalid')).to.be.false;
  });

  it('mirrors the invalid state to the accessibility tree and announces the message', async () => {
    const form = await fixture<HTMLFormElement>(
      html`<form><wc-input name="n" required label="Name"></wc-input></form>`,
    );
    const el = form.querySelector('wc-input') as Input;
    form.reportValidity();
    await el.updateComplete;
    const [textbox] = await axByRole('textbox');
    expect(String(textbox.invalid)).to.equal('true');
    const [alert] = await axByRole('alert');
    expect(alert).to.exist;
  });

  it('applies to toggles too', async () => {
    const form = await fixture<HTMLFormElement>(
      html`<form><wc-checkbox required>Agree</wc-checkbox></form>`,
    );
    const el = form.querySelector('wc-checkbox') as Checkbox;
    form.reportValidity();
    await el.updateComplete;
    expect(hasState(el, 'user-invalid')).to.be.true;
    el.checked = true;
    await el.updateComplete;
    expect(hasState(el, 'user-invalid')).to.be.false;
    expect(hasState(el, 'user-valid')).to.be.true;
  });
});
