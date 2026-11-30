# ADR-030004: Agent bridge

- **Status:** Accepted, rolled out through step 3 (see [Implementation](#implementation))
- **Date:** 2026-11-30
- **Packages:** `@redvars/peacock` (form controls first, then disclosures and overlays)
- **Links:** [ADR-030002](030002-ai-native-components.md) (AI-native components); [ADR-030001](030001-component-api-conventions.md) (component API conventions); engineering ADR-000007 (AI native, never AI only); ui-sdk agent docs (`node_modules/@ui-sdk/web/docs/agents.md`); spike on branch `ccr-390fef33-xstol9`

## Context

Peacock will be used by agents as well as people. Today an agent drives a Peacock page the way it drives any page: it reads the accessibility tree, then clicks and types, guessing what each element does from its role and name. That is slow, costly in tokens, and fragile across shadow roots, popups and custom keyboard handling.

ui-sdk (`@ui-sdk/core`, `@ui-sdk/web`, by shadcn and Vercel, Apache-2.0) ships an agent bridge. `createAgent()` lists the page's components with their label, state and allowed actions (`snapshot()`), finds them by text (`query()`), and runs actions on them (`act()`), such as `setValue` on a field. An `allow` callback approves or refuses each action, every change reports `source: "agent"` and can be cancelled, and history can undo the agent's changes. ui-sdk's own benchmark reports 54–68% lower cost and about 40% less time than browser tools on the same screen. We have not measured this on Peacock yet.

The bridge only sees ui-sdk primitive instances, which register themselves as they're created; it does not scan the DOM. A Peacock component therefore joins only if it runs a ui-sdk primitive inside it.

The spike connected `wc-input` and `wc-select`:
- Labels resolve inside our shadow roots; `required` and `disabled` show in the snapshot; a disabled field offers no actions.
- `wc-select` lists its options as items, so the bridge matches a label to its value, refuses a value that isn't an option (and names the real ones), and sets several values of a multi-select.
- An agent's change fires the component's own `input` and `change`, so the generated React, Vue and Angular bindings keep working. (Superseded for form controls: an agent's change there is now a suggestion, see the Decision.)
- No test regressions; the framework smoke test passes its interaction steps.
- Cost: about 24–28 KB gzipped more for each of the two components, most of it ui-sdk's kernel, shared across components.

## Options considered

1. **Leave agents to browser tools.** Nothing to build, but every agent pays the accessibility-tree cost, and nothing tells an agent what a component can do or stops it doing what it shouldn't.
2. **Build Peacock's own agent protocol.** Full control, but a second protocol beside one that agent hosts and WebMCP are starting to support, and the permissions, history and undo would all be ours to build.
3. **Rebuild Peacock's components on ui-sdk's primitives.** Gives the bridge and ui-sdk's tested behaviors, but it rewrites most components, changes their markup and duplicates controllers we already have.
4. **Join ui-sdk's bridge without changing how components behave.** Each component runs a small ui-sdk primitive that describes it to the bridge and hands agent changes back to the component.

## Decision

Option 4.

### Two ways in, both on ui-sdk's public API
- **Wrap the native control in a ui-sdk part** when ui-sdk has one that matches our markup, as `wc-input` wraps its `<input>` in `<ui-input>` (styled `display: contents`).
- **Otherwise, render an agent surface**: a primitive built with `definePrimitive` and registered with `createParts`, wrapped around the component's focusable control in its shadow root. It takes its name from that control, mirrors the component's state through properties, and fires `valuechange` for an agent's change, which the component applies through the same code path as a person's. `wc-select` uses the choice surface (`src/__internal/agent/choice-surface.ts`); other kinds of control get a surface of their own as they come up (toggle, range, disclosure, dialog).
- Never import `@ui-sdk/core/renderer`. It is undocumented and may change with any release.

### What an agent can do
- Each surface lists its actions in the primitive's `agent` key (`actions`, plus `closed` for a pick-from-a-list control, `reveals` for tabs and accordions). Methods it does not list are refused.
- An agent's change goes through the component's own path. For a form control it is a suggestion (below), so it fires no `input` or `change` until the person commits it. For disclosures, overlays, tabs, steps and menu items, which hold no value to commit, it is applied as the person's action would be and fires the events of ADR-030001 (`open`, `close` with a reason, `change` on a step, the menu's close after a pick), with the reason `api`.
- A disabled, read-only or skeleton component offers no actions.
- A component whose name comes from slotted text gives its inner control that text as `aria-label` when none is set, as `wc-button` does. ui-sdk's naming does not follow `<slot>`, so without it the component joins unnamed and an agent cannot find it. The name a browser computes is unchanged.
- ui-sdk events that cross the shadow root stop at the part that fires them, so they never reach the page under a Peacock event's name: `<ui-button>`'s composed `action` would otherwise be heard by `wc-generative-view`, which fires an `action` of its own.
- Surface tags are `peacock-agent-*`, not `wc-*`, so the framework bindings, which find components by scanning templates for `wc-` tags, don't treat them as components.

### The bridge follows ADR-030002
- **AI off turns the bridge off.** While AI is off for an element (`setPeacockAi({ enabled: false })`, `no-ai`), its surface offers no actions.
- **Sensitive data stays out.** A `sensitive` field's value reads `"[redacted]"` (the surface sets `secret`), and the field offers no actions. Password and PIN fields are always sensitive.
- **An agent's value is a suggestion.** A form control applies a change whose source is `agent` through `suggestion`: it holds the value, shows the Suggested badge, and keeps the previous value for the badge's clear button, until the person edits it or submits the form. So an agent can fill in a whole form, but it is still the person who commits it. Checkbox, switch, radio and the text fields work this way; the actions are offered only while AI is on for the element and it is not sensitive.
- **Committing is the app's call.** Submitting, deleting and irreversible actions go through the app's `allow` callback, which asks the person. Peacock does not decide what an app allows.

### One copy of the bridge
The bridge and the components must share the same copy of `@ui-sdk/core`, because components register in its registry. Peacock re-exports `createAgent`, `agentTools` and `registerTools` from `@redvars/peacock/agent`, and apps import them from there, not from `@ui-sdk/*`. An app calls `createAgent()` once, before components render.

### Dependency
`@ui-sdk/core` and `@ui-sdk/web` are pinned to exact versions while ui-sdk is in beta. An upgrade is its own change, with `test/ui-sdk-agent.test.ts` passing. Components import ui-sdk's parts by entry (`@ui-sdk/web/input`) and take only `createParts` and its helpers from the package root, which declares no side effects, so the bundle keeps ui-sdk's kernel once plus the parts in use.

### Rollout
1. Form controls: checkbox, switch, radio group, number, date, time and the other text fields, then the AI rules above (AI off, sensitive, suggestions).
2. Disclosures and navigation: tabs, accordion, stepper.
3. Overlays and actions: modal, menu, dropdown and split buttons.
4. Composite components (table, filter bar, condition builder) only where an agent has a clear action to take.

Each component gets agent tests beside its own: listed with label and state, an action works and fires the component's events, and nothing is offered while disabled.

## Implementation

The shared tests are in `components/test/ui-sdk-agent.test.ts`. Surfaces live in `components/src/__internal/agent/`: `toggle-surface.ts` (checkbox, switch, radio, accordion header, modal, dropdown, split button, tabs, steps and menu items, one factory each), `value-surface.ts` (text fields) and `choice-surface.ts` (select).

| Step | Status | Where |
|---|---|---|
| 1. Form controls | Checkbox, switch, radio, and the text fields through `BaseField.renderField` (textarea, number, password, URL, currency, phone, date and time pickers). Select and input keep their own surfaces and commit directly. | `ToggleBase.applyAgentChange`, `BaseField.applyAgentValue` |
| 2. Disclosures and navigation | Accordion header, tabs, stepper steps | `toggle-surface.ts` |
| 3. Overlays and actions | Modal, dropdown and split button menu triggers, menu items. The split button's primary action was already bridged as a press on its `wc-button`. | `toggle-surface.ts` |
| 4. Composites | Not started | |

Deviations from the rollout as written:
- **Closed overlays are not listed.** The bridge lists rendered elements only, so a closed modal or menu is invisible to an agent. The app must offer a visible control that opens it. An open modal can be closed by an agent.
- **AI off is enforced on form controls only.** Disclosures, overlays, tabs, steps and menu items offer their actions regardless of AI. ADR-030002 says AI off turns the bridge off for the element, so this is a gap to close.
- **Menu items have no state.** Their surface keeps `selected` at `false`, so each `select` is a request that the item answers with a click.
- **Link tabs, link menu items and the stepper's non-clickable steps are not wrapped.** A link navigates, and a step without navigation is not a control.
- **Naming.** Controls take their name from `label`, slotted text or the heading, through `aria-label`. An agent's label match is by substring, so a primary action named "Save" next to a menu item "Save as draft" is ambiguous; the bridge then asks for a ref.
- **Benchmark.** The one run of `benchmarks/agent` (Opus 5.5, three runs per arm) was made before the rollout passed form controls. It showed the bridge using about 37× fewer tokens than browser tools on the task. No larger run has been made since.

Open follow-ups: `wc-select` and `wc-input` still commit agent values directly, so they do not follow the suggestion rule. The accordion header's `press` action has not been traced to its source. Ask ui-sdk to follow `<slot>` when naming components.

## Consequences

- Easier: an agent reads a Peacock page as a short list of labelled controls with their actions, and acts through the component instead of imitating clicks. Permissions, history and undo come with the bridge, and the same tools register with WebMCP.
- Harder: every component that joins has two consumers, people and agents, and is tested for both. A component's agent actions are public API and follow the deprecation rules of ADR-030001.
- Risks: ui-sdk is in beta, and a breaking release can change the bridge or `createParts`. Our surfaces use a small part of its API, which limits what an upgrade touches, and the agent tests catch breakage. The kernel adds to every page that uses a joined component. An agent can still be steered by text in records (prompt injection), which ADR-030002's limits contain: its values are suggestions, and committing goes through the app.
- Follow-up: see [Implementation](#implementation) for what remains: the AI rules on non-form surfaces, select and input moving to suggestions, closed overlays, and the request to ui-sdk to follow `<slot>` when naming components.
