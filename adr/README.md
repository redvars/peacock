# Architecture decision records

Decisions that shape Peacock. One file per decision, numbered in the order it was made, with the workspace prefix `03`. A decision that is replaced stays in the list with its status changed and a link to the one that replaces it.

| ADR | Decision | Status |
|---|---|---|
| [030001](030001-component-api-conventions.md) | Component API conventions: when to split a component, events, vocabulary, deprecation | Proposed |
| [030002](030002-ai-native-components.md) | AI-native components: model-free components with one registered provider, AI off removes AI cleanly, one marker for AI output | Proposed |
| [030003](030003-calendar-timeline.md) | Calendar timeline: resources as rows on a horizontal time axis, its own component built on the calendar's engine | Proposed |
| [030004](030004-agent-bridge.md) | Agent bridge: components join ui-sdk's agent bridge through small primitives, keep their own behavior, and follow ADR-030002 (AI off, sensitive, an agent's values are suggestions) | Accepted |
| [030005](030005-lazy-per-tag-loading.md) | Lazy per-tag loading: `loader-lazy.js` defines each tag when it first appears, from the same component table as `loader.js`, with the tags it renders | Accepted |
| [030006](030006-anchor-positioning-and-auto-popovers.md) | Overlays: CSS anchor positioning only (no Floating UI, CSS-only arrows), `popover="auto"` for light dismiss and Escape | Accepted |
| [030007](030007-docs-view-transitions.md) | Docs navigation: cross-document view transitions in CSS (no router), rail and app bar persistent, spring fade-rise for content, short fade with reduced motion | Accepted |
| [030008](030008-pierre-highlights-engine.md) | Syntax highlighting: `@pierre/highlights` (Wasm lexers, one small module) replaces Shiki in `wc-code-highlighter`, same `--code-highlighter-token-*` colors | Accepted |
