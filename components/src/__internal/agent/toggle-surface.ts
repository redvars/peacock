import { createChange, definePrimitive } from '@ui-sdk/core';
import { createParts, wrappedChild } from '@ui-sdk/web';

/**
 * Agent surfaces for on/off controls (ADR-030004). Each wraps the component's own role element in
 * its shadow root, mirrors `checked`, and reports an agent's change as `checkedchange`; the
 * component applies it as if the person had clicked.
 */

/** What a `checkedchange` from a surface carries: the checked state an agent asked for, as `value`. */
export interface AgentToggleChange {
  value: boolean;
}

/** The `checkedchange` a surface fires for an agent's change. */
export type AgentToggleChangeEvent = CustomEvent<AgentToggleChange>;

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
 * An on/off control. `checked` is a property the component sets (not an attribute), so it is typed
 * `value`; ui-sdk's boolean attribute reading would drop it when it is false.
 */
const onOff = (name: string) =>
  definePrimitive({
    name,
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

/**
 * A radio can be selected but not cleared on its own: selecting one unchecks its siblings, which
 * the radio does itself. So its only action is `select`.
 */
const radio = definePrimitive({
  name: 'radio',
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
      select: () => change('checked', true, { reason: 'imperative' }),
    };
  },
  slots: slot => ({
    root: slot({ attrs: () => ({}) }),
  }),
  agent: { actions: ['select'] },
});

/** Registers a surface tag that wraps the element with `role` in the component's shadow root. */
function registerSurface(
  primitive: ReturnType<typeof onOff> | typeof radio,
  tag: string,
  role: string,
) {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return;
  createParts(primitive, {
    root: {
      tag,
      display: 'contents',
      target: wrappedChild(`[role="${role}"]`),
    },
  });
}

/** The tag a Peacock checkbox renders around its `role="checkbox"` control. */
export const AGENT_CHECKBOX_TAG = 'peacock-agent-checkbox';
/** The tag a Peacock switch renders around its `role="switch"` control. */
export const AGENT_SWITCH_TAG = 'peacock-agent-switch';
/** The tag a Peacock radio renders around its `role="radio"` control. */
export const AGENT_RADIO_TAG = 'peacock-agent-radio';

registerSurface(onOff('checkbox'), AGENT_CHECKBOX_TAG, 'checkbox');
registerSurface(onOff('switch'), AGENT_SWITCH_TAG, 'switch');
registerSurface(radio, AGENT_RADIO_TAG, 'radio');
