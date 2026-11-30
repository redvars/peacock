import { createChange, definePrimitive } from '@ui-sdk/core';
import { createParts } from '@ui-sdk/web';

/**
 * Agent surface for a text-like field (ADR-030004). It wraps the field's native control in its
 * shadow root, mirrors `value`, and reports an agent's `setValue` as `valuechange`. The field
 * offers the change as a suggestion (ADR-030002): the person commits it.
 */

/** What a `valuechange` from the surface carries: the value an agent asked for, as `value`. */
export interface AgentValueChange {
  value: string | number;
}

/** The `valuechange` the surface fires for an agent's change. */
export type AgentValueChangeEvent = CustomEvent<AgentValueChange>;

interface ValueOptions {
  value?: string | number;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  onValueChange?: (value: unknown) => void;
}

const fromOptions = (options: ValueOptions) => ({
  value: options.value ?? '',
  disabled: !!options.disabled,
  readOnly: !!options.readOnly,
  required: !!options.required,
});

const field = definePrimitive({
  name: 'field',
  options: {
    value: 'value',
    disabled: 'boolean',
    readOnly: 'boolean',
    required: 'boolean',
    onValueChange: 'callback',
  },
  controlled: ['value'],
  state: fromOptions,
  sync: fromOptions,
  api: context => {
    const change = createChange(context);
    return {
      setValue: (value: string | number) =>
        change('value', value, { reason: 'imperative' }),
    };
  },
  slots: slot => ({
    root: slot({ attrs: () => ({}) }),
  }),
  agent: { actions: ['setValue'] },
});

/** The tag a Peacock text field renders around its native control. */
export const AGENT_FIELD_TAG = 'peacock-agent-field';

/** The first native control that takes text, skipping colour, hidden, checkbox and radio inputs. */
const TEXT_CONTROL =
  'input:not([type="color"]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea';

if (
  typeof customElements !== 'undefined' &&
  !customElements.get(AGENT_FIELD_TAG)
) {
  createParts(field, {
    root: {
      tag: AGENT_FIELD_TAG,
      display: 'contents',
      target: (el: Element) => el.querySelector(TEXT_CONTROL),
    },
  });
}
