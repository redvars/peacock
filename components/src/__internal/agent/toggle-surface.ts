import { createChange, definePrimitive } from '@ui-sdk/core';
import { createParts, wrappedChild } from '@ui-sdk/web';

/**
 * Agent surface for a checkbox-like control (ADR-030004). It wraps the component's label in its
 * shadow root, takes its accessible name from the control, mirrors `checked`, and reports an
 * agent's change as `valuechange`; the component applies it as if the person had clicked.
 */

/** What a `checkedchange` from the surface carries: the checked state an agent asked for, as `value`. */
export interface AgentToggleChange {
  value: boolean;
}

interface ToggleOptions {
  checked?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const fromOptions = (options: ToggleOptions) => ({
  checked: !!options.checked,
  disabled: !!options.disabled,
  readOnly: !!options.readOnly,
  required: !!options.required,
});

/**
 * A single on/off control. `checked` is a property the component sets (not an attribute), so it
 * is typed `value`; ui-sdk's boolean attribute reading would drop it when it is false.
 */
const toggle = definePrimitive({
  name: 'toggle',
  options: {
    checked: 'value',
    disabled: 'boolean',
    readOnly: 'boolean',
    required: 'boolean',
    onCheckedChange: 'callback',
  },
  controlled: ['checked'],
  state: fromOptions,
  sync: fromOptions,
  api: context => {
    const change = createChange(context);
    return {
      setChecked: (checked: boolean) =>
        change('checked', !!checked, { reason: 'imperative' }),
    };
  },
  slots: slot => ({
    root: slot({ attrs: () => ({}) }),
  }),
  agent: { actions: ['setChecked'] },
});

/** The tag Peacock's checkbox renders around its label. */
export const AGENT_TOGGLE_TAG = 'peacock-agent-toggle';

if (
  typeof customElements !== 'undefined' &&
  !customElements.get(AGENT_TOGGLE_TAG)
) {
  createParts(toggle, {
    root: {
      tag: AGENT_TOGGLE_TAG,
      display: 'contents',
      target: wrappedChild('[role="checkbox"]'),
    },
  });
}

/** The `valuechange` the surface fires for an agent's change. */
export type AgentToggleChangeEvent = CustomEvent<AgentToggleChange>;
