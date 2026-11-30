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

interface TabOptions {
  selected?: boolean;
  disabled?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

const fromSelected = (options: TabOptions) => ({
  selected: !!options.selected,
  disabled: !!options.disabled,
});

/**
 * A tab that is chosen by selecting it. Selecting is navigation, not a value to commit, so the
 * tab applies it at once, as a click does. Only `select` is offered: a chosen tab cannot be cleared.
 */
const selectable = (name: string) =>
  definePrimitive({
    name,
    options: {
      selected: 'value',
      disabled: 'boolean',
      onSelectedChange: 'callback',
    },
    controlled: ['selected'],
    state: fromSelected,
    sync: fromSelected,
    api: context => {
      const change = createChange(context);
      return {
        select: () => change('selected', true, { reason: 'imperative' }),
      };
    },
    slots: slot => ({
      root: slot({ attrs: () => ({}) }),
    }),
    agent: { actions: ['select'] },
  });

/**
 * A panel that expands and collapses: its header button is the control, and `open` is its state.
 * An agent's change is applied directly, as a person's click is: opening a panel commits nothing.
 */
interface DisclosureOptions {
  open?: boolean;
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const openable = (name: string) =>
  definePrimitive({
    name,
    options: {
      open: 'value',
      disabled: 'boolean',
      onOpenChange: 'callback',
    },
    controlled: ['open'],
    state: (options: DisclosureOptions) => ({
      open: !!options.open,
      disabled: !!options.disabled,
    }),
    sync: (options: DisclosureOptions) => ({
      open: !!options.open,
      disabled: !!options.disabled,
    }),
    api: context => {
      const change = createChange(context);
      return {
        setOpen: (open: boolean) =>
          change('open', !!open, { reason: 'imperative' }),
      };
    },
    slots: slot => ({
      root: slot({ attrs: () => ({}) }),
    }),
    agent: { actions: ['setOpen'] },
  });

/** Registers a surface tag that wraps the element matching `selector` in the component's shadow root. */
function registerSurface(
  primitive:
    | ReturnType<typeof onOff>
    | typeof radio
    | ReturnType<typeof openable>
    | ReturnType<typeof selectable>,
  tag: string,
  selector: string,
) {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return;
  createParts(primitive, {
    root: {
      tag,
      display: 'contents',
      target: wrappedChild(selector),
    },
  });
}

/** The tag a Peacock checkbox renders around its `role="checkbox"` control. */
export const AGENT_CHECKBOX_TAG = 'peacock-agent-checkbox';
/** The tag a Peacock switch renders around its `role="switch"` control. */
export const AGENT_SWITCH_TAG = 'peacock-agent-switch';
/** The tag a Peacock radio renders around its `role="radio"` control. */
export const AGENT_RADIO_TAG = 'peacock-agent-radio';

/** The tag an accordion item renders around its header button. */
export const AGENT_DISCLOSURE_TAG = 'peacock-agent-disclosure';

registerSurface(onOff('checkbox'), AGENT_CHECKBOX_TAG, '[role="checkbox"]');
registerSurface(onOff('switch'), AGENT_SWITCH_TAG, '[role="switch"]');
registerSurface(radio, AGENT_RADIO_TAG, '[role="radio"]');
registerSurface(
  openable('disclosure'),
  AGENT_DISCLOSURE_TAG,
  '[aria-expanded]',
);

/** The tag a modal renders around its `dialog`. */
export const AGENT_MODAL_TAG = 'peacock-agent-modal';
registerSurface(openable('modal'), AGENT_MODAL_TAG, 'dialog');

/** The tag a dropdown button renders around its trigger, which the menu opens from. */
export const AGENT_DROPDOWN_TAG = 'peacock-agent-dropdown';
registerSurface(openable('dropdown'), AGENT_DROPDOWN_TAG, 'wc-button');

/** The tag a tab renders around its `role="tab"` button. */
export const AGENT_TAB_TAG = 'peacock-agent-tab';
registerSurface(selectable('tab'), AGENT_TAB_TAG, '[role="tab"]');

/**
 * The tag a menu item renders around its `#menu-item` button. The item has no state, so its
 * `selected` stays `false`: each `select` is a request the item answers with a click.
 */
export const AGENT_ITEM_TAG = 'peacock-agent-item';
registerSurface(selectable('menu-item'), AGENT_ITEM_TAG, '#menu-item');

/** The tag a split button renders around its menu trigger, the arrow beside the primary action. */
export const AGENT_SPLIT_TAG = 'peacock-agent-split';
registerSurface(openable('split-button'), AGENT_SPLIT_TAG, 'wc-icon-button');

/** The tag a stepper step renders around its `#control` button. */
export const AGENT_STEP_TAG = 'peacock-agent-step';
registerSurface(selectable('step'), AGENT_STEP_TAG, '#control');
