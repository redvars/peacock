/// <reference types="mocha" />
import { html } from 'lit';
import { expect, fixture, fixtureSync, nextFrame } from '@open-wc/testing';
import { TimePicker } from '../src/time-picker/index.js';
import { CommandPalette } from '../src/command-palette/index.js';
import { ChatMessage } from '../src/chat-message/index.js';
import { ChatThread } from '../src/chat-thread/index.js';
import { PageHeader } from '../src/page-header/index.js';
import { PasswordField } from '../src/password-field/index.js';
import { PasswordRules } from '../src/password-rules/index.js';

for (const [tag, ctor] of [
  ['wc-time-picker', TimePicker],
  ['wc-command-palette', CommandPalette],
  ['wc-chat-message', ChatMessage],
  ['wc-chat-thread', ChatThread],
  ['wc-page-header', PageHeader],
  ['wc-password-field', PasswordField],
  ['wc-password-rules', PasswordRules],
] as const) {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}

function shadow<T extends Element = HTMLElement>(
  el: Element,
  selector: string,
) {
  const found = el.shadowRoot?.querySelector<T>(selector);
  if (!found) throw new Error(`no ${selector}`);
  return found;
}

function animated(target: Element) {
  return target.getAnimations().length > 0;
}

describe('M3 Expressive, batch 13', () => {
  describe('wc-time-picker', () => {
    it('rounds the picked entry into a pill and pops a newly picked one', async () => {
      const el = await fixture<TimePicker>(
        html`<wc-time-picker
          value="10:30"
          hour-cycle="h23"
          style="--shape-corner-full: 999px"
        ></wc-time-picker>`,
      );
      const selected = shadow(el, '.column-hour .option.selected');
      expect(getComputedStyle(selected).borderTopLeftRadius).to.equal('999px');
      expect(animated(selected)).to.be.false;

      shadow(el, '#hour-11').click();
      await el.updateComplete;
      const picked = shadow(el, '.column-hour .option.selected');
      expect(picked.id).to.equal('hour-11');
      expect(animated(picked)).to.be.true;
      // The minute did not change, so it stays still.
      expect(animated(shadow(el, '.column-minute .option.selected'))).to.be
        .false;
    });
  });

  describe('wc-command-palette', () => {
    it('glides the highlight to the next row', async () => {
      const el = fixtureSync<CommandPalette>(
        html`<wc-command-palette></wc-command-palette>`,
      );
      el.commands = [
        { id: 'a', label: 'Alpha' },
        { id: 'b', label: 'Bravo' },
        { id: 'c', label: 'Charlie' },
      ];
      el.show();
      await el.updateComplete;
      await nextFrame();
      shadow(el, 'input').dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ArrowDown',
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
      await el.updateComplete;
      const active = shadow(el, '.option.active');
      expect(active.id).to.equal('option-1');
      const slides = active
        .getAnimations({ subtree: true })
        .filter(animation => {
          const effect = animation.effect as KeyframeEffect | null;
          return (
            effect?.target === active && effect.pseudoElement === '::before'
          );
        });
      expect(slides.length).to.equal(1);
      el.hide();
    });
  });

  describe('wc-chat-thread and wc-chat-message', () => {
    it('animates a message added after the first render, not the ones already there', async () => {
      const thread = await fixture<ChatThread>(
        html`<wc-chat-thread style="height: 300px">
          <wc-chat-message from="user" value="Hi"></wc-chat-message>
        </wc-chat-thread>`,
      );
      const first = thread.querySelector('wc-chat-message')!;
      expect(animated(first)).to.be.false;

      const reply = document.createElement('wc-chat-message') as ChatMessage;
      reply.value = 'Hello';
      thread.append(reply);
      await new Promise(resolve => {
        setTimeout(resolve);
      });
      expect(animated(reply)).to.be.true;
    });

    it('pops quick replies in once an answer finishes streaming', async () => {
      const el = await fixture<ChatMessage>(
        html`<wc-chat-message streaming value="Working"></wc-chat-message>`,
      );
      el.suggestions = ['Yes', 'No'];
      await el.updateComplete;
      expect(el.shadowRoot!.querySelector('.suggestions')).to.not.exist;

      el.streaming = false;
      await el.updateComplete;
      const chips = Array.from(shadow(el, '.suggestions').children);
      expect(chips).to.have.length(2);
      expect(chips.every(animated)).to.be.true;
      expect(animated(shadow(el, '.actions'))).to.be.true;
    });

    it('leaves quick replies still when the message renders with them', async () => {
      const el = await fixture<ChatMessage>(
        html`<wc-chat-message
          value="Done"
          .suggestions=${['Yes']}
        ></wc-chat-message>`,
      );
      expect(animated(shadow(el, '.suggestions wc-chip'))).to.be.false;
    });
  });

  describe('wc-page-header', () => {
    it('uses the emphasized headline and lifts in a new title', async () => {
      const el = await fixture<PageHeader>(
        html`<wc-page-header headline="Inbox"></wc-page-header>`,
      );
      const titles = shadow(el, '.titles');
      expect(animated(titles)).to.be.false;
      el.headline = 'Archive';
      await el.updateComplete;
      expect(animated(titles)).to.be.true;
    });
  });

  describe('wc-password-field', () => {
    it('pops the eye icon when the password is shown', async () => {
      const el = await fixture<PasswordField>(
        html`<wc-password-field
          label="Password"
          value="secret"
        ></wc-password-field>`,
      );
      shadow(el, '.password-toggle').click();
      await el.updateComplete;
      expect(shadow<HTMLInputElement>(el, 'input').type).to.equal('text');
      expect(animated(shadow(el, '.password-toggle wc-icon'))).to.be.true;
    });
  });

  describe('wc-password-rules', () => {
    it('pops the icon of a rule that turns met', async () => {
      const el = await fixture<PasswordRules>(
        html`<wc-password-rules
          minlength="4"
          require-number
          value="abcd"
        ></wc-password-rules>`,
      );
      const icons = () =>
        Array.from(el.shadowRoot!.querySelectorAll('.rule-icon'));
      expect(icons().some(animated)).to.be.false;
      el.value = 'abc1';
      await el.updateComplete;
      const [length, number] = icons();
      expect(animated(length)).to.be.false;
      expect(animated(number)).to.be.true;
    });
  });
});
