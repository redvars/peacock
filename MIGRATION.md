# Migrating from Peacock 3.x to 4.0

Peacock 4.0 cleans up the component APIs so that every component follows the same conventions ([ADR-030001](adr/030001-component-api-conventions.md)): one event contract, one vocabulary, one size scale and logical placements. It also adds more than 50 components. This guide lists everything you may need to change when you upgrade from 3.17.

## New in 4.12: lazy loading, sandboxed pages and accessibility

4.12 adds a lazy loader that loads only the components a page draws, makes Peacock work in sandboxed pages, and fixes focus and accessibility: `npm install @redvars/peacock@4.12`, or change the CDN URLs to `@4.12.0`. Three changes may need yours: see "Closed menus are hidden", "Info is blue" and "Field text colour".

- **Lazy loader:** `loader-lazy.js` defines each `wc-*` tag only when it first appears, in the page or in any shadow root, and imports only that component's module and the tags it renders ([ADR-030005](adr/030005-lazy-per-tag-loading.md)). A page with a button, a chip, an input, a select, a checkbox and a modal loads 78 modules with `loader-lazy-full.js`, against 245 with `loader-full.js`. `loader-lazy-full.js` is the same with the icons shipped in `dist/icons/`, as `loader-full.js` is to `loader.js`. Load it in place of the other loader: `<script type="module" src="…/dist/loader-lazy-full.js"></script>`. `loader.js` and `loader-full.js` work as before.
- **Wait for components:** every loader exports `whenDefined(root?)`. It resolves once every Peacock tag in the page (or in `root`) is defined, including the tags those components render. With the lazy loader, await it before you measure, focus or call methods on components.
- **Properties set early are kept:** with the lazy loader, a page may set a property on a component before its tag is defined, such as a menu's `anchorElement` or a select's `values`. The loader keeps the value and sets it again once the tag is defined. This covers elements in the document and in open shadow roots. For an element that is not in the page yet, or sits in a closed shadow root, set such properties after `whenDefined()`. `wc-menu`'s `anchorElement` is now a reactive property too.
- **More exports:** `loader-full.js` now exports what `loader.js` exports, so `setPeacockStrings` and the rest can be imported from it.
- **Sandboxed pages:** icons load in a page whose origin is opaque, such as an iframe sandboxed without `allow-same-origin`. Peacock used to decide "same origin" from `location.origin`, which still reads the URL's origin there, so it fetched icons without CORS and got empty bodies. It now uses `self.origin`. The icon cache needs the Cache API, which such a page has not: Peacock skips it quietly, without a warning. `wc-code-editor` starts its workers from a `data:` URL when Peacock is on another origin or the page's origin is opaque. Peacock's files must be served with `Access-Control-Allow-Origin`.
- **Focus stays in dialogs:** in `wc-modal`, `wc-confirm-dialog` and the other modal overlays (modal side and bottom sheets, the command palette, the app shell's modal drawer, the site header's menu), Tab from the last element wraps to the first and Shift+Tab from the first wraps to the last. A field that uses Tab itself, such as an open mention list, still gets it first. Before, Tab left the dialog for the browser's toolbar, or for the parent page in an iframe. Focus still returns to the opener on close. A modal `wc-navigation-rail` still does not trap focus.
- **Closed menus are hidden:** a closed `wc-menu` is `visibility: hidden` once its exit fade ends, as well as inert, so its items and its header leave the tab order and its listbox or menu role leaves the accessibility tree. This fixes a closed `wc-select`, whose listbox screen readers announced, and the menus of `wc-dropdown-button` and `wc-split-button`. If your own CSS set `visibility` on menu items, check that they still show when the menu opens.
- **Names from the host:** `wc-checkbox`, `wc-switch` and `wc-radio` take their accessible name from an `aria-label` on the host, and from `aria-labelledby` on the host (the referenced elements' text, since an id cannot reach into the shadow root). Both win over the visible label. Before, a host `aria-label` was dropped when there was no label.
- **Read-only select:** a read-only `wc-select` marks its combobox `aria-readonly="true"` and does not open, as before (a test now holds it), and its arrow is dimmed, as the picker icon of a read-only date field is.
- **Textarea font:** `wc-textarea` draws in the field's font, not the browser's monospace textarea font.
- **Segmented button focus:** `wc-segmented-button` shows a 3px ring in the primary color on keyboard focus, in light and dark themes. `--segmented-button-focus-ring-color` changes its color.
- **Info is blue:** `intent="info"` on `wc-tag`, `wc-alert`, `wc-banner`, `wc-badge`, `wc-status-indicator`, `wc-snackbar` and the notification center draws in the blue roles (`--color-blue`, `--color-blue-container` and their `on-` colours), not the primary roles. With a red primary, info used to look like danger. On `wc-alert`, `note` stays the neutral default. If you relied on info following your primary colour, use `accent` on a tag, or style it yourself.
- **Field text colour:** the typed text of a field has its own variable, `--field-input-text-color` (default `on-surface`). `--field-label-text-color` now colours only the label. Before, it coloured the typed text too. If you set `--field-label-text-color` to colour the text, set `--field-input-text-color` as well.
- **Neutral Cancel:** in a `wc-confirm-dialog` with `intent="danger"`, Cancel is a text button in `on-surface`, so only the destructive action is red, whatever the primary colour.
- **Ripple:** a ripple on an element with no size yet (not laid out, or hidden) draws nothing. Before, it logged "Invalid keyframe value … scale(Infinity)".

## New in 4.13: anchored overlays, light-dark tokens and ARIA through ElementInternals

4.13 moves overlays to CSS anchor positioning, folds the dark theme into `light-dark()` tokens and sets roles through `ElementInternals`: `npm install @redvars/peacock@4.13`, or change the CDN URLs to `@4.13.0`. Several changes may need yours: see "Overlays", "Color tokens", "Roles on the host", "Table cell strings", "Validation states", "Redvars loader", "Navigation rail" and "Container". Browsers older than the 2024 releases (no `light-dark()`) and older than Chrome and Edge 133 (no anchor positioning) are not supported.

- **Phone and currency fields:** `wc-currency-field`'s currency selector (with `currencies`) is a `wc-select`, as `wc-phone-field`'s country selector already is, in place of a transparent native `<select>`. It shows the symbol and an arrow, and opens a list of currency names with a search field (names, codes and symbols). The `.currency-select` part inside the shadow root is now a `wc-select`, so a test or script that set `select.value` on a native `<select>` or read `select.options` must use `wc-select` and its `wc-option` children. The symbol sits in a divider-separated picker at the field's start (or end, where the locale puts it). In both fields the picker text now matches the amount's type size (the native input drew at the browser's 13.33px), and a disabled or read-only picker no longer paints its own darker tint over the field's: it shares the field's background, and a disabled picker dims with the amount. `wc-field` gains `--field-disabled-container-opacity` and `--field-readonly-container-color` for fields nested in a frame.
- **Editable code highlighter:** `wc-code-highlighter` has an `editable` property, an `input` event on every edit and a `change` event when focus leaves after a change. `wc-code-editor` (Monaco) stays the choice for completion, diagnostics and large files.
- **Diff viewer rebuilt on `@pierre/diffs`:** `wc-diff-viewer` draws with the `@pierre/diffs` library ([ADR-030008](adr/030008-pierre-highlights-engine.md)) instead of its own table. It gains `language` (or the extension of `label`), split and unified layouts with word highlights, `annotations` with `renderAnnotation` for line comments, a `line-click` event and `virtualize` for very large diffs. Breaking: the diff is no longer a `table` (the parts `header` and `summary` are gone, and so are the `strings` for the summary, the fold buttons and the line-ending notes), `--diff-viewer-*` keeps `background`, `foreground`, `border-color`, `shape`, `added-color`, `removed-color` and `max-height` and adds `modified-color`, and the header shows only when `label` is set. `diffTexts` still exports, for your own use.
- **Highlighter engine:** `wc-code-highlighter` (and `wc-code-group`, `wc-markdown` code blocks) tokenize with `@pierre/highlights` instead of Shiki ([ADR-030008](adr/030008-pierre-highlights-engine.md)). The `--code-highlighter-token-*` variables are unchanged, but a few tokens may take a different color, since the new engine's scopes are coarser. `language` accepts any name or alias of the new engine's ~190 languages, and `CodeHighlighterLanguage` is now `string`. `shiki` is no longer a dependency; remove any import of it that relied on Peacock bringing it in.
- **Color tokens:** each color role in `tokens.css` is one `light-dark(light, dark)` token. The `@media (prefers-color-scheme: dark)` block, the `[data-theme='dark']` token block and the four high-contrast variants are gone: `data-theme="light"` and `"dark"` now set `color-scheme` on the element (any element, as before), and the tokens inside follow. `color-scheme: dark` in your own CSS pins a subtree the same way. If you read the generated CSS, or copied `[data-theme='dark']` token overrides, move your overrides to `light-dark()` values or to a rule on the element you want to change. High-contrast roles (`prefers-contrast: more`, `data-contrast="high"`) are `light-dark()` pairs too. The theme builder's `scope` option emits the same `color-scheme` rules for its container.
- **Roles on the host:** `wc-list`, `wc-timeline`, `wc-timeline-item`, `wc-tabs` (the tablist, or no role when every tab is a link), `wc-tab-panel`, `wc-toolbar` (role and orientation), `wc-step`, `wc-assistant-step` and `wc-navigation-bar` (role and default label) now set their role, and the state that goes with it, through `ElementInternals`, so the host no longer has a `role`, `aria-orientation` or default `aria-label` attribute. Assistive technology sees the same thing, and an attribute you set yourself still wins. Code or tests that read `getAttribute('role')` on these elements must read the accessibility tree instead (in web-test-runner, `a11ySnapshot`; interesting-only snapshots drop generic containers, so a tablist or toolbar may need a full tree). `wc-menu-item` points its inner control at the submenu with an element reference, since an id cannot cross a shadow root; the `aria-controls` attribute on the host is still read, but is no longer copied to the inner button.
- **Validation states:** form controls expose the custom states `:state(user-invalid)` and `:state(user-valid)`, the equivalent of `:user-invalid` and `:user-valid`: they turn on after the person has edited a control and left it, committed a value or submitted the form, and `form.reset()` clears them. While a control is `user-invalid`, its host reports `aria-invalid="true"` through `ElementInternals`, and the error text under a `wc-field` is an `alert` that screen readers announce. A required field the person never touched stays quiet, and now also stays quiet on blur.
- **Table cell strings:** a string returned by a column `template` is sanitised (scripts, frames, event handler attributes and `javascript:` URLs are removed) instead of inserted with `unsafeHTML`. Return a Lit template when you need markup the sanitiser removes.
- **Transfer list:** moving items between the lists runs an element-scoped view transition (spring timing, skipped with reduced motion). The value and the `change` event still update at once; the lists render a frame later, and `updateComplete` waits for it.
- **Smaller changes:** the tour layer uses `100dvh`. Font sizes in the color picker, diagram controls, workflow timeline, dependency-map legend and the workflow menus are `rem`, so they follow the OS text size. `!important` is gone from the size tokens of button and chip, and from item, fab, avatar, avatar group and the switch handle, with no change to how they look.
- **Overlays:** popovers, menus and the notification center are placed with CSS anchor positioning, and use `popover="auto"` ([ADR-030006](adr/030006-anchor-positioning-and-auto-popovers.md)). The browser keeps the panel next to its trigger while the page scrolls and flips it when there is no room; Floating UI is gone: `@floating-ui/dom` is no longer a dependency, so browsers without anchor positioning (older than Chrome and Edge 133, and any Safari or Firefox without `position-area` and `showPopover({ source })`) do not place these overlays next to their trigger. The arrow of a popover is CSS: it sits on the edge facing the trigger, flips with the panel, and no longer follows a panel that is shifted to stay inside the viewport. The browser also closes the panel on Escape and on a press outside. What changes for you:
  - Opening a `wc-popover` (click trigger) or a `wc-menu` closes other open popovers that are not nested in it. A menu opened from a button inside a popover is nested, so both stay open; a menu or popover opened by script from elsewhere closes the other one.
  - A press on an overlay's trigger is not a light dismiss, so a second click closes it, as before. A press on any other element closes it first.
  - `--floating-available-height` and `--floating-available-width` are `100%` where anchor positioning is used, not a pixel count. Use them as `max-block-size`, as the components do.
  - `FloatingController` options and `placement` values are unchanged, but `setElements()` no longer takes an arrow element. The panel stays inside the viewport through flipping and an inset of `viewportPadding`.
  - Tests that fire a synthetic `keydown` Escape or `pointerdown` on `document` to close a popover, menu or notification center no longer close it, because the browser does that. Use real input (`sendKeys`, `sendMouse` in web-test-runner, or Playwright's keyboard and mouse).

- **Container:** `wc-container` pads the sides only, with a gutter that grows with its width (16px, 24px from 672px, 32px from 1312px), instead of padding all four sides and adding side margins from 672px. `--container-padding` is replaced by `--container-gutter`, which sets the side gutter at every width. The new `flush` attribute removes the gutter. The wrapper elements and `size-*` classes in its shadow DOM are gone (use the `container` part), and the undocumented `.debug` class is removed. Add your own vertical padding where you relied on the old block padding.
- **Haptics:** on phones that support it (Chrome on Android), switches, checkboxes and radios give a short vibration when a person changes them, a stepped slider ticks at each step (up to 20 steps), and `wc-fab-menu` pulses when it opens. Changes from script stay silent. Set `data-haptics="off"` on `<html>` to turn them off.
- **Date picker:** changing month moves the shown month out and the new one in from the side it comes from. With reduced motion the two months cross-fade.
- **Tab panels:** the panel being replaced moves out while the new one moves in, instead of vanishing. With reduced motion the two cross-fade.
- **Reduced motion:** `prefers-reduced-motion: reduce` now calms motion instead of removing it. The spring tokens run 200ms (spatial) and 150ms (effects) on the standard easing, with no overshoot, where they were 0ms and 100ms linear. Dialogs, sheets, the modal navigation drawer, menus and hover cards fade without moving or scaling.
- **Lists:** the current row rounds fully, and a pressed row rounds more while pressed, with its corners morphing on a spring. Set `--list-item-selected-container-shape` or `--list-item-pressed-container-shape` to change them.
- **Avatar:** new `shape` attribute: `circle`, `square`, or the M3 Expressive shapes `cookie`, `clover` and `burst`.
- **Badge, rating, copy button:** a badge pops when its count changes, the star you pick pops, and the copy button's check or error icon pops in.
- **PIN input:** typed characters rise into their cells, and the focused cell's indicator grows on a spring.
- **Calendar:** Previous, Next and Today bring the new period in from the side it lies on; changing view fades. An event being moved lifts off the grid. Day numbers square off while pressed.
- **Alert and banner:** dismissing one fades it and folds it away, so the content below slides up; `hidden` is set when the fold ends.
- **Toasts:** when a toast joins or leaves, the others slide to their new places.
- **Typing indicator, status indicator:** the typing dots hop in turn, and a pulsing status dot swells with its ring. With reduced motion the dots light up in turn and the ring glows in place.
- **Stat:** a new value rises into place and its change chip pops.
- **Avatar group:** on hover the avatars fan out and the one under the pointer rises.
- **Charts:** marks grow in one after another and overshoot a little before settling. With reduced motion the chart fades in instead of staying still.
- **Kanban:** a lifted card grows a little; when dropped it glides from where you let go into its place and settles.
- **Skeleton:** a soft highlight sweeps across in the reading direction and the block breathes. With reduced motion it only breathes, slowly.
- **Spring easings:** the generated `--motion-spring-*-easing` curves now ease all the way to rest. Before, each one ended in a straight line, so sheets, drawers and anything else on a spring raced most of the way and then crawled the last stretch.
- **Time picker:** the picked entries round into pills (`--time-picker-selected-shape`) and pop, and the columns glide to them. With reduced motion the columns jump.
- **Command palette:** the highlight glides between rows on a spring and stretches to each row's height. `--command-palette-highlight-shape` sets its corners (large by default).
- **Chat:** a message added to `wc-chat-thread` rises and grows out of its bubble's corner (with reduced motion it fades in). When an answer finishes, its quick replies pop in one after another and its actions rise. A picked rating pops. Jump to latest pops in.
- **Page header:** the headline uses the emphasized headline style, and a new headline lifts in.
- **Navigation rail:** now a real M3 Expressive rail. `mode` is `collapsed` (the default: a narrow rail, label below each icon, which is what `expanded` used to look like) or `expanded` (a wide rail with the label beside the icon in a full-width pill; the width animates). To keep the old look do nothing; to hide the labels of the old `collapsed` rail use the new `icon-only` attribute, which keeps them in the accessible name (the old rail removed them from it). Item `collapsed` is replaced by `expanded` and `icon-only`, both set by the rail. New: `menu` and `fab` slots, `modal` with a `close` event and `toggle()`, `badge-dot` on items, `--nav-rail-expanded-width`. The rail's `role="navigation"` is no longer an attribute (it comes from ElementInternals) and the items are a list. The current label uses the emphasized label style, and the item no longer turns its transitions off under reduced motion. The `header` slot's bottom gap shrank from 40px to 24px.
- **Password field and rules:** the show/hide icon pops and the characters fade as they switch between dots and text; a rule's icon pops as it turns met or unmet.
- **Redvars loader:** one Material 3 Expressive look replaces the five variants: the tile turns and rounds into a circle on a spring while the r builds itself. The `variant` attribute and the `RedvarsLoaderVariant` type are gone; remove `variant="…"` from your markup (it is now ignored).

## New in 4.8: Material 3 Expressive

4.8 makes Material 3 Expressive the default look: `npm install @redvars/peacock@4.8`, or change the CDN URLs to `@4.8.0`. Peacock now follows Material 3 Expressive by default. Most of it changes only the look and the motion; two changes may need yours: see "Slider sizes" and "Shape tokens".

- **Motion:** components move on springs. New tokens `--motion-spring-{fast,default,slow}-{spatial,effects}-easing` and `-duration`; with `prefers-reduced-motion: reduce`, spatial springs run instantly.
- **Shape tokens:** new `--shape-corner-extra-large-increased` (32px) and `--shape-corner-extra-extra-large` (48px). Button corners are capped at half the height.
- **Shape morphing:** buttons, FABs (`--fab-container-pressed-shape`) and chips (`--chip-container-selected-shape`, `--chip-container-pressed-shape`) change shape when pressed or selected.
- **Slider sizes:** `wc-slider` has a thick track split around a slim handle, and `size` now runs `xs` (16px track, the new default), `sm`, `md`, `lg`, `xl`. The old `sm`/`md`/`lg` were 4/8/12px tracks; pick the new size that suits your layout. New `icon` shows an icon inside the track from `md` up.
- **New components:** `wc-loading-indicator` (a shape-morphing spinner), `wc-fab-menu` with `wc-fab-menu-item`.
- **New options:** `wavy` on `wc-linear-progress` and `wc-circular-progress`; `layout="hero"` and `layout="multi-browse"` on `wc-carousel`; `color="vibrant"` and `hide-on-scroll` on `wc-toolbar`. In `wc-button-group`, the pressed button widens while its neighbours make room.
- **Emphasized labels:** the selected tab, segmented button and chip use the emphasized type style (semi-bold), so their labels get slightly wider when selected.
- **High contrast:** themes built at standard or medium contrast now switch to high-contrast color roles when the system asks for more contrast (`prefers-contrast: more`). Set `data-contrast="standard"` on `<html>` to opt out, or `data-contrast="high"` to turn them on yourself.
- **Spring motion everywhere:** controls, menus, tooltips, popovers, dialogs, snackbars, sheets and the drawer now move on the `--motion-spring-*` tokens, so some take a little longer (a dialog opens in about 410ms instead of 300ms). Sheets and the drawer use a spring that does not overshoot. `--modal-transition-duration` and `--modal-transition-easing` now set only the dialog's entrance.
- **The rest of the library on springs:** expand chevrons (tree, select, table, JSON viewer, navigation groups), field labels, the tour spotlight, the sticky site header, charts, sparklines, progress values and hover/selection colours now use the `--motion-spring-*` tokens instead of fixed durations. Values that must not overshoot (progress, chart data, colours) use effects springs.
- **Tab panels:** in `wc-tab-group`, a newly shown panel slides in from the side of the tab that was picked.
- **Fix:** closing a modal bottom or side sheet now returns focus to the element that opened it.

## New in 4.7

4.7 lets agents use Peacock components through an agent bridge ([ADR-030004](adr/030004-agent-bridge.md)) and changes nothing you must migrate: `npm install @redvars/peacock@4.7`, or change the CDN URLs to `@4.7.0`.

- **Agent bridge:** `createAgent()` from `@redvars/peacock/agent` lists the page's components with their label, state and allowed actions, finds them by text and runs actions on them, so an agent need not read the accessibility tree and click. It is ui-sdk's bridge; import it (and `agentTools` and `registerTools`) from `@redvars/peacock/agent`, not from `@ui-sdk/*`, because components register with the copy bundled in Peacock. Call `createAgent()` once, before components render.
- **What an agent can do:** press a `wc-button`; set the value of the text fields, `wc-select`, `wc-checkbox`, `wc-switch` and `wc-radio`; open and close an accordion item, a `wc-modal`, and the menus of `wc-dropdown-button` and `wc-split-button`; pick a menu item; select a tab or a stepper step. A disabled, read-only or skeleton component offers no actions.
- **An agent's value is a suggestion:** a form control holds an agent's change as a suggestion with the Suggested badge, and fires no `input` or `change` until the person edits it or submits the form. Tabs, steps, menus and overlays, which hold no value to commit, fire their usual events with the reason `api`.
- **The bridge follows the AI rules:** while AI is off for an element (`setPeacockAi({ enabled: false })`, `no-ai`) it offers no actions; a `sensitive` field's value reads `[redacted]` and it offers none either. Password and PIN fields are always sensitive.
- **Button names:** `wc-button` copies its slotted label to its inner button's `aria-label` when none is set, so the bridge can name it. The name a browser computes is unchanged.
- **Size:** a component on the bridge loads ui-sdk's kernel with it, roughly 25 KB gzipped, which the components share.

## New in 4.6

4.6 fixes keyboard, form, accessibility and click bugs across many components: `npm install @redvars/peacock@4.6`, or change the CDN URLs to `@4.6.0`. Two changes may need yours: see "Enter submits the form" and "Split button clicks".

- **Enter submits the form:** in `wc-input` and `wc-password-field`, Enter submits the surrounding form, as in a native text input. It clicks the form's first submit button, which becomes the submitter; when that button is disabled, nothing is submitted. Without a submit button, the form is submitted only when the field is its only single-line text field: Peacock's number, URL, phone, currency, color, PIN, date, time, datetime, date-range and search fields count, `wc-textarea`, `wc-mention-input` and `wc-select` do not. `preventDefault()` on the `keydown` cancels it, and Enter while composing or with Ctrl, Alt or Meta is ignored. **If you added your own Enter handler to submit such a form, remove it, or the form submits twice.**
- **Split button clicks:** `wc-split-button` fires `click` only for its primary button. Picking a menu item no longer also fires `click` on the split button, and the item's click no longer reaches listeners above the split button. Listeners on the item still get it; listen for `menu-item-activate` (`detail.item`) on the split button to react to picks.
- **Menus:** Enter and Space click the item's inner button or link, as a pointer does, so `preventDefault()` in a link item's `click` listener (for example, an app routing the link itself) cancels keyboard navigation too.
- **Toolbar:** when the action holding the tab stop becomes disabled, aria-disabled or hidden, the next enabled action takes it (the previous one if it was last), so the toolbar stays reachable by Tab. Disabled actions get `tabindex="-1"`.
- **Dropdown button:** `wc-dropdown-button` passes its `aria-label` to its inner button, so an icon-only dropdown button has an accessible name.
- **Cards and list items:** actionable and link cards, and clickable list items, are named by their content; screen readers used to announce them as just "button" or "link". Their content still stays out of the tab order and ignores clicks, so don't put buttons or links inside. Only a disabled static card's content is inert, and a card's `disabled-reason` is its description only, no longer part of its name.
- **`throttle-delay` works:** on `wc-button`, `wc-icon-button`, `wc-fab`, `wc-link-button`, `wc-chip`, `wc-list-item`, `wc-menu-item` and `wc-tab`, a click inside the delay is dropped, whether from a pointer, the keyboard or `element.click()`: no `click` listeners, no toggle, no form submit, and it is not replayed when the delay ends. Changing `throttle-delay` after the first render takes effect. A soft-disabled, loading or skeleton submit button no longer submits its form.
- **Calendar:** in the month view, day numbers are buttons: choosing one selects that day (it is highlighted and becomes `contextDate`), fires `date-change` and stays on the month. The header shows the month and year in the month view ("November 2026") and wraps when the calendar is narrow, in `wc-calendar-timeline` too.
- **Stepper:** `wc-step` reflects its state as a read-only `status` attribute (`complete`, `current` or `upcoming`) for styling, and in a narrow stepper the current step's label is no longer cut short.
- **Smaller fixes:** the `wc-chart-doughnut` centre label shows; `wc-kanban` cards keep their padding under page resets; `wc-icon` loads `data:` and `blob:` URLs; `wc-avatar-group size="sm"` no longer clips initials; the `wc-navigation-rail` background reaches the bottom.
- **Code editor looks like a field (4.6.1):** `wc-code-editor` takes the fill, outline, label and corners of `wc-field`, so it matches the other inputs in a form: `--field-container-color` and `--field-outline-color` (surface-container-lowest and outline by default), a primary label that turns red on error, extra-small corners from the `--field-container-shape-*` properties, and the field's faint box when read-only or disabled. `--code-editor-background`, `--code-editor-border-color` and `--code-editor-shape` still override them; set those to keep the 4.6.0 look. `wc-code-highlighter` is unchanged.

## New in 4.5

4.5 adds editing to `wc-calendar` and a new component, `wc-calendar-timeline`: `npm install @redvars/peacock@4.5`, or change the CDN URLs to `@4.5.0`. One calendar fix changes how some all-day events are drawn; see "Event ends are exclusive".

- **Calendar editing:** with `editable`, people drag an event to move it and drag its edges to change when it starts or ends: timed events in steps of `minute-step` (15 minutes), all-day events and the month view by whole days. Each drop fires the cancelable `event-change`; unless it is canceled the calendar applies it, and `applyCalendarChange()` applies a change confirmed later. With `addable`, dragging across or clicking empty time fires `event-add`, and the range stays marked as a new event until `events` changes or `clearPlaceholder()` is called. An event with `editable: false` stays put; on touch screens, people hold an event briefly before dragging it.
- **Calendar timeline:** `wc-calendar-timeline` puts resources such as people, rooms or machines in rows against a horizontal time axis: hour columns in the day view, day columns in the week and month views, lanes for overlapping events, a header and resource column that stay in place, and the calendar's editing, with drags between rows (`event-change` carries the new `resourceId`). `group-by` groups the rows under collapsible headers, as in `wc-table`. It shares the calendar's header, `date` and views, so the two can sit under one switcher ([ADR-030003](adr/030003-calendar-timeline.md)).
- **Calendar fixes:** the calendar no longer throws on pages that are not secure contexts (plain HTTP); the day and week views draw a 24-hour wall clock, so events line up with the hour rows on the days the clocks change; event bars mirror in right-to-left layouts; the month view no longer opens scrolled by the time of day; "(no title)" can be translated.
- **Event ends are exclusive:** an event's `end` is now exclusive everywhere, as in iCal and Google Calendar, so an all-day event on November 4 runs until midnight on November 5. All-day events that end at midnight are drawn one day shorter than before, because they used to cover the day of `end` as well; events that end at 23:59:59.999 look the same. If you passed a midnight `end` to mean "through that day", add a day.
- **Calendar timeline row lines (4.5.1):** when a resource's supporting text, or a roomier line height, makes a row taller than its events need, the row's hour lines and bottom border now reach the edge of the resource cell, and its events are centered in the row. In 4.5.0 they stopped short, so the lines broke between rows.

## New in 4.4

4.4 adds to `wc-workflow` and changes nothing you must migrate: `npm install @redvars/peacock@4.4`, or change the CDN URLs to `@4.4.0`.

- **Parallel modes:** a `parallel` step takes `mode`. `all`, the default, waits for every path ("Wait for all") as before; `first` goes on when one path ends and the others stop, drawn as a dashed "First to finish" bar.
- **Loops that count:** a `loop` step's `mode` may be `times`, with `over` the number of passes (`3` or `{{Settings.levels}}`), shown as "3 times".

## New in 4.3

4.3 adds components for websites and portals and changes nothing you must migrate: `npm install @redvars/peacock@4.3`, or change the CDN URLs to `@4.3.0`.

- **Site header:** `wc-site-header` is the top bar of a website or portal, with a skip link to the content. It holds a `brand` slot, `wc-site-nav-link` links (`current` marks the page) and `wc-site-nav-menu` menus, which open a list or, with `layout="columns"`, `wc-site-nav-group` columns and a `feature` card. The `actions` slot holds buttons such as Sign in; the `end` slot holds what stays in the bar at every width, such as `wc-user-menu`. Below `collapse-at` (720px), or whenever the bar would not fit, the links and menus move into a drawer. `sticky` and `hide-on-scroll` are optional.
- **Site footer:** `wc-site-footer` holds a `brand` slot, `wc-site-footer-group` columns of links, and a bottom row of `legal` and `social` slots. Empty slots take no room, so with only legal content it is a one-row portal footer. It follows its own width, not the viewport's.
- **Carousel:** `wc-carousel` shows its children as slides, `per-view` at a time but never narrower than 15rem, with scroll snap, previous and next buttons, and pickers (a "3 of 9" counter beyond seven pages). Slides out of view are inert. `autoplay` is opt-in: a stop button comes first, rotation pauses on hover and focus, stops when the person uses a control, and never starts under reduced motion.
- **Video:** `wc-video` shows a poster and loads a YouTube (through youtube-nocookie.com) or Vimeo (with Do Not Track) player only when the person presses play. Any other `src` plays in the browser's own player, with `<track>` children for captions.
- **Highlight:** `wc-highlight` marks the words of `query` in its text, ignoring case and accents, for search results. It reads its children as plain text only. `ranges` marks matches a server already found.
- **Table and condition builder fixes (4.3.1):** in a `wc-table` taller than its rows, the pinned column edges now run down to the footer, and the loading bar of an in-place refresh sits on the header's divider across the full width. A `wc-condition-builder` group with a single item, at the root or nested, no longer leaves room for the And/Or connector.
- **Condition builder (4.3.2):** the And/Or pill swaps the operator on a click instead of opening a menu. It shows a swap icon, its tooltip and description say which operator a click switches to, and the change is announced; `operator-change` fires as before. The connector is wide enough to leave a gap between the pill and the items, and a dragged rule's drag image is the rule alone, not its whole group.
- **Transfer list drag to reorder (4.3.3):** with `ordered`, each selected item of a `wc-transfer-list` has a drag handle. Dragging moves the item, or all checked items when it is checked, to where the drop line shows; Escape or a release outside the list cancels. Move up, Move down and Alt+Up/Down still work. `--transfer-list-list-block-size` now takes effect: each list keeps that height (16rem by default) and scrolls, where it used to grow to fit every item.
- **Condition builder drag image (4.3.4):** a dragged rule's drag image now shows only the rule. In 4.3.2 it could still show parts of the group that overlapped the rule.

## New in 4.2

4.2 adds features and changes nothing you must migrate: `npm install @redvars/peacock@4.2`, or change the CDN URLs to `@4.2.0`.

- **Conversations:** `wc-chat-message` takes `from="participant"` for other people in the conversation, with a header line (author, channel, time) and a `meta` slot, and `suggestions` renders quick replies as chips that fire `suggestion-select`. The new `wc-chat-event` puts what happened (an icon, a sentence, the time) between messages. `wc-chat-thread` stays at the latest message while content grows, until the reader scrolls up.
- **AI:** `wc-ai-badge` gains `icon-only`; narrow fields and textareas use it for the Suggested badge. `wc-draft-card` stacks label over value in narrow cards.
- **Split button** follows the Material 3 Expressive spec: fully round outer corners, small inner corners that grow on hover and press, a circular menu button while the menu is open, and the M3 sizes. It gains the `elevated` variant. `--split-button-container-shape` now sets only the outer corners.
- **Buttons:** `--button-container-padding-start` and `--button-container-padding-end` set uneven padding, and corner shape changes animate.
- **Accessibility:** the menu buttons of `wc-split-button` and `wc-dropdown-button` now expose their label, `aria-haspopup` and `aria-expanded` to screen readers.
- **Table:** a distinct sort icon for unsorted columns, and a hairline edge on pinned columns.
- **Rich-text editors (4.2.1):** `wc-markdown-editor` and `wc-html-editor` no longer show a red "Read Only" or "Disabled" tag. Read-only keeps the text at full contrast and leaves only View source in the toolbar; disabled dims the toolbar and the text. `show-readonly-badge` adds a lock badge, as on `wc-code-editor`.

## New in 4.1

4.1 adds components and changes nothing you must migrate: `npm install @redvars/peacock@4.1`, or change the CDN URLs to `@4.1.0`.

- **Diagrams,** on one shared infinite canvas with `wc-diagram-controls` (zoom, fit, back to start, undo) and `wc-diagram-minimap`:
  - `wc-workflow` builds business rules and processes from structured steps (branches that merge back, parallel paths, loops, waits, error paths, ends) with rich step cards, a step palette, drag-to-move, undo and an accessible tree. Its `debug` and `history` modes show a run from your engine (status per step, the path taken, breakpoints, a debug bar, loop iterations), and `wc-workflow-timeline` shows the run's timeline.
  - `wc-tree-chart` lays out org charts and other hierarchies as tidy trees (compact teams, lazy children, search, drag to reparent).
  - `wc-dependency-map` explores service meshes and asset relationships (force, layered and radial layouts, collapsible groups, health rings, traffic-weighted edges, upstream and downstream impact, focus on a node's neighbourhood).
  - `wc-erd` draws entity-relationship diagrams (column rows joined by crow's-foot relations, automatic layout, collapsible tables, schema filter) and, with `editable`, designs schemas (rename, add and remove columns, drag a column onto another to relate them, undo).
- **`wc-flow` is now `wc-diagram`,** an infinite canvas with an editor (`editable`: connect, marquee, multi-select, alignment guides, delete, copy and paste, undo). `wc-flow`, the `Flow*` types and the `--flow-*` custom properties keep working until 5.0; see [wc-flow → wc-diagram](#wc-flow--wc-diagram-41).
- **Fields:** the `outlined` variant of `wc-field` and the text fields is the Material 3 outlined text field, with its label floating into a notch in the outline. Checkbox, switch and radio toggle when clicked through an external `<label for>` or a wrapping `<label>`.

## How to upgrade

1. Update the package: `npm install @redvars/peacock@4`, or change the CDN URLs from `@3.x` to `@4.0.0`.
2. Search your code for the tags and attributes in [Removed components](#removed-components) and [Changes by component](#changes-by-component), and apply the replacements. Most are renames.
3. Check the [behaviour changes](#behaviour-changes-across-components): they need no code change, but you may see them in your tests or screenshots.

## Removed components

| 3.x | 4.0 |
|:--|:--|
| `wc-notification` | `wc-alert` for a message inside the page (`intent`, `dismissible`, an `action` slot), or `wc-snackbar` / `wc-notification-manager` for a toast. |
| `wc-sidebar-menu`, `wc-sidebar-menu-item`, `wc-sidebar-sub-menu` | `wc-navigation-drawer` with `wc-navigation-drawer-item` and `wc-navigation-drawer-group` for expandable groups. It fires `change` with `{ value, index, item }`. |
| `wc-spinner` | `<wc-circular-progress indeterminate>`. |
| `wc-empty-state` | Compose the empty, error or success message you need from `wc-illustration` (more than 15 ready-made illustrations: `empty`, `no-results`, `not-found`, `server-error`, `no-access`, `offline`, `success` and others), a heading, text and buttons. `wc-table` draws its own empty and error states the same way; its `empty` and `error` slots still take your own content. |

## Changes across all components

- **Sizes:** only `xs`, `sm`, `md`, `lg` and `xl` remain. The long names `extra-small`, `small`, `medium`, `large` and `extra-large` are no longer mapped.
- **Placements:** overlays (menu, popover, tooltip, dropdown and split buttons, hover card, tour, notification center) take `top`, `bottom`, `start` or `end`, optionally with `-start` or `-end`. The physical `left` and `right` are gone: `left` → `start`, `right` → `end` in left-to-right pages. `start` and `end` follow the writing direction.
- **Current item:** `active` → `current` on navigation bar, rail and drawer items and on breadcrumb items. They set `aria-current="page"`.
- **Toggles:** setting `value` to `true` or `false` on `wc-checkbox`, `wc-switch` or `wc-radio` no longer checks them. Use `checked`; `value` is only the string submitted with the form (default `"on"`).
- **Events:**
  - Value controls fire `input` and `change` as `CustomEvent`s with `detail.value`.
  - Overlays fire `open`, and `close` with `detail.reason`: `escape`, `light-dismiss`, `action`, `timeout` or `api`.
  - Component-prefixed events (`modal-close`, `snackbar-close`, `nav-change`, `tag--dismiss`, `wc-popover--open`, ...) are gone. Each component's section below lists its replacement.
  - Native events from inner elements no longer leak out of components.
- **Start and end slots:** `leading` → `start` and `trailing` → `end` on `wc-app-bar`, `wc-search` and `wc-list-item`.

## Behaviour changes across components

These need no code change in most apps.

- **Field height:** text fields, selects and pickers default to `size="sm"` (40px), the same height as a default button. Set `size="md"` for the old height.
- **Overlays:** modal, side sheet, bottom sheet, popover, menu, tooltip and snackbar render in the browser's top layer, above any `z-index`. Escape closes only the topmost overlay. Focus returns to where it was when an overlay closes, except after a click outside it.
- **Forms:** Peacock fields are form-associated. They take part in native constraint validation (`required`, `minlength`, `pattern`, `min`, `max`, ...), block form submission while invalid, show the message under the field, and reset with the form.
- **Attributes:** `value` is no longer reflected to an attribute on `wc-select`, `wc-color-field`, `wc-slider` and the pickers. Read the `value` property.
- **Text:** every string Peacock renders comes from one table. Translate it once with `setPeacockStrings()`; components follow the nearest `lang` attribute for dates and numbers.
- **Right to left:** components mirror in `dir="rtl"` pages.

## Changes by component

Each item reads `3.x` → `4.0`.


### wc-button
- `href` (and with it `target`, `rel`, `download`) → `wc-link-button`. `wc-button` always renders a native `<button>` now; an `href` attribute is ignored.
- `size="small|medium|large|extra-small|extra-large"` → `sm|md|lg|xs|xl` (long names are no longer mapped).

### wc-icon-button, wc-link-button, wc-button-group, wc-split-button
- `size="small|medium|large|extra-small|extra-large"` → `sm|md|lg|xs|xl` (long names are no longer mapped).

### wc-dropdown-button
- `toggle-menu` event (`detail.open`) → `open` and `close` events fired on the dropdown button. `close` carries `detail.reason` (`action` for an item pick, `escape`, `light-dismiss` for a press outside or Tab, `api` for `close()`); `open` has no detail.
- `placement="left…|right…"` → `start…|end…` (logical, follows the writing direction; `left` → `start`, `right` → `end` in left-to-right pages).

### wc-split-button
- `toggle-menu` event (`detail.open`) → `open` and `close` events fired on the split button. `close` carries `detail.reason` as on `wc-dropdown-button` (closing through the primary action is `api`).
- `placement="left…|right…"` → `start…|end…` (logical).

### wc-menu
- `opened` event → `open` (note: `open` bubbles and is composed; check `event.target` to skip submenus).
- `closed` event (`detail.reason` = menu reason object) → `close`. The menu reason object is now `detail.cause`; `detail.reason` is the shared overlay reason string (`action`, `escape`, `light-dismiss`, `api`). `close` bubbles and is composed.
- `placement="left…|right…"` → `start…|end…` (logical).

### wc-segmented-button-group
- `multi-select` attribute / `multiSelect` property → `multiple`.

### wc-segmented-button
- `segmented-button--change` event → `change` (same detail: `{ value, selected, originalEvent }`).

### wc-chip
- `tag--dismiss` event → `dismiss`.

### wc-tag
- `color` → `intent` (`red` → `danger`, `green` → `success`, `yellow` / `orange` → `warning`, `blue` → `info`) or `accent="purple"` for purple; `color="default"` → leave both unset.
- `dismissible` → use `wc-chip dismissible` (a tag is read-only and has no dismiss button).
- `dismiss` and `tag--dismiss` events → `dismiss` on `wc-chip`.
- `effectiveIntent` / `effectiveAccent` getters → read `intent` / `accent` (they only differed for the removed `color`).

### wc-divider
- `vertical` attribute → `orientation="vertical"`.

### wc-image
- `image-title` attribute / `imageTitle` property → `alt`.

### wc-svg
- `image-title` attribute / `imageTitle` property → `alt`.

### wc-list-item
- `selected` → `current` for the current row in a navigation list (also sets `aria-current`), or `wc-listbox` to let the person choose items.
- `slot="leading"` → `slot="start"`.
- `slot="trailing"` → `slot="end"`.


### wc-input
- `type="password"` → `wc-password-field` (the show/hide button moved with it; `type` is now `text | email | tel`)
- `inline` → removed (it had no effect)

### wc-textarea
- `inline` → removed (it had no effect)

### wc-number-field
- `inline` → removed (it had no effect)

### wc-field
- `help` → `helper-text` (`help` was never rendered)

### wc-url-field
- `editing` attribute and property → removed; editing is internal and starts when the field gets focus or the edit button is clicked
- `value-change` event → `input` / `change` (`detail` is now `{ value }`, not the string; there is no debounce)
- `debounce` → removed (it only timed `value-change`)
- `input-invalid` event → `validity` / `checkValidity()` (an invalid URL sets `validity.typeMismatch`)

### wc-search
- `leading` slot → `start`
- `trailing` slot → `end`

### wc-select
- `select-search` event → `search` (same `detail: { value }`)

### wc-date-field
- `range` → `wc-date-range-field`
- `months` → `wc-date-range-field` `months`
- `input` event in range mode → `wc-date-range-field` `input`; `wc-date-field` now fires `input` only before `change` when the clear button clears it

### wc-time-field
- `step` → `minute-step` (minutes, as before)

### wc-datetime-field
- `step` → `minute-step` (minutes, as before)

### wc-time-picker
- `step` → `minute-step` (minutes, as before)

### wc-slider
- `labeled` → `value-label="thumb"` (default) / `labeled="false"` → `value-label="none"`
- `show-value` → `value-label="end"`
- `valueLabel` now defaults to `'thumb'` instead of `undefined`

### wc-checkbox / wc-switch / wc-radio
- setting `value` to a boolean → `checked` (`value` is only the submitted string now)

### wc-code-editor
- `label` as the header title (a `label` without `file-name`) → `file-name`; `label` is now always the field label above the editor
- `fileName` now defaults to `''` instead of `undefined` (`file-name=""` and no `file-name` both mean no header)
- `line-numbers="on"` → `line-numbers` (or leave it out: on by default)
- `line-numbers="off"` → `line-numbers="false"`
- `lineNumbers = 'on' | 'off'` (property) → `lineNumbers = true | false`

### wc-html-editor
Rebuilt on the same editor as `wc-markdown-editor` (Tiptap 3), with its toolbar, selection bubble, slash menu, block handle, link editor and mention list.
- `show-toolbar` / `showToolbar = false` → `hide-toolbar`
- Mentions use the same API as `wc-mention-input`: `mentions` (`{ label, value }[]`), `mentions-search`, `suggestion-character` and `hide-suggestion-character` → `triggers` (default `@`), `suggestions` (`{ id, label, description?, avatar? }[]`) and `suggestions-loading`.
- `search` event with `detail.callback` → `search` event with `detail: { trigger, query }`; answer it by setting `suggestions`. A picked suggestion fires `mention`.
- A mention is stored as `<span data-type="mention" data-id="…" data-label="…">@…</span>`.
- The Visual / HTML switch below the editor → the **View source** button at the end of the toolbar.
- The value is the editor's HTML as is; it is no longer reformatted with js-beautify.
- The `HtmlEditorMention` type is removed; use `MentionSuggestion`.
- `--html-editor-min-height` → `rows` (and `max-rows`); `--html-editor-toolbar-background` and `--html-editor-toolbar-border-color` are removed.

### wc-markdown-editor
Rebuilt on Tiptap 3 and the shared rich-text core; the value is still Markdown.
- The Editor / Markdown switch below the editor → the **View source** button at the end of the toolbar.
- New fixed toolbar (text style, marks, link, lists, checklist, quote, code block, table, divider, mention); `hide-toolbar` hides it.
- Underline is no longer offered: Markdown cannot store it.
- New: mentions (`triggers`, `suggestions`, `suggestions-loading`, `search` and `mention` events), links, tables, checklists, `maxlength`, `rows` and `max-rows`.
- `--markdown-editor-min-height` → `rows` (and `max-rows`); `--markdown-editor-bubble-background` and `--markdown-editor-slash-background` are removed (the popups use the surface container color).
- Italic is written as `*text*` instead of `_text_`.
- Strings: `editorMode`, `markdownMode`, `visualMode`, `htmlMode`, `unorderedList` and `orderedList` → `viewSource`, `bulletedList` and `numberedList`.


### wc-modal
- `show-loader` → `loading`
- `no-scrim-close` → `no-light-dismiss`
- `modal-close` event → `close`. `detail.reason` values changed: `close-button` → `action`, `scrim` → `light-dismiss`, `escape` → `escape`, `programmatic` → `api`.

### wc-side-sheet
- `position` → `placement`: `left` → `start`, `right` → `end` (logical, so the edge flips in right-to-left pages).
- `side-sheet-close` event → `close`. Reasons: `close-button` → `action`, `scrim` → `light-dismiss`, `escape` → `escape`, `programmatic` → `api`.

### wc-bottom-sheet
- `show-handle` / `showHandle = false` → `hide-handle` (inverted: set `hide-handle` to hide the handle).
- `bottom-sheet-close` event → `close`. Reasons: `esc` → `escape`, `scrim` → `light-dismiss`, `drag` → `action`, `programmatic` → `api`.

### wc-popover
- `wc-popover--open` event → `open`
- `wc-popover--close` event → `close` (now with `detail.reason`)
- `placement="left" | "right"` (and `-start` / `-end` forms) → `start` / `end`

### wc-tooltip
- `variant="rich"` → `wc-popover` with `wc-popover-content`. The `variant` property is gone (only the plain tooltip remains), along with the rich-only `title` and `actions` slots.
- `placement="left" | "right"` → `start` / `end`

### wc-snackbar
- `show-close-icon` → `dismissible`
- `snackbar-close` event → `close`. Reasons: `timeout` → `timeout`, `action` → `action`, `dismiss` (close button) → `action`, `dismiss` (Escape) → `escape`, `programmatic` → `api`.
- `snackbar-action` event → `action`

### wc-notification-manager
- `position` → `placement`: `top-right` → `top-end`, `top-left` → `top-start`, `bottom-right` → `bottom-end`, `bottom-left` → `bottom-start`.
- Window event `notification` → `peacock-toast` (same `detail`).
- Window event `notification-dismiss` → `peacock-toast-dismiss` (same `detail.notifications`).
- Toast option `variant` → `intent` (`error` → `danger`).
- Toast option `timeout` → `duration`.
- `notification-manager-action` event → `action` (same `detail.id`).
- `notification-manager-dismiss` event → `close` (`detail.id` plus `detail.reason`; fires for every close, not only the close button and Escape).

### wc-alert
- `variant` (meaning) → `intent` (`error` → `danger`). The `variant` property is gone.

### wc-accordion-item
- `accordion-item-toggle` event → `open` / `close` (`detail.reason` instead of `detail.open`).


### wc-table
- `selection-type="checkbox"` → `selection="multiple"`
- `paginate` (the built-in pagination) → a `wc-pagination` in the `footer` slot. `page` and `page-size` stay on the table and follow the slotted pagination.
- `page-sizes` → `page-sizes` on the slotted `wc-pagination`
- `total-items` → `total-items` on the slotted `wc-pagination` (managed mode)
- `has-next` → `has-next` on the slotted `wc-pagination`
- `pagination-variant` → `variant` on the slotted `wc-pagination`
- `page` event fired by the table (built-in pagination only) → listen for the `page` event of the slotted `wc-pagination` (it bubbles through the table with the same `{ page, pageSize }` detail)

### wc-tab, wc-tabs, wc-tab-group
- `active` on `wc-tab` → `selected` (also no longer read by `wc-tab-group` to find the initial tab)
- `disabledreason` / `disabledReason` attribute → `disabled-reason`
- `throttledelay` / `throttleDelay` attribute → `throttle-delay`
- `tab-click` event on `wc-tabs` → `change` (same `{ index, value }` detail)
- Linking a panel to a tab by the tab's `target` in `wc-tab-group` → `value` on the tab and the panel (without values, tabs and panels match by position)

### wc-breadcrumb-item
- `active` → `current`

### wc-navigation-bar-item, wc-navigation-rail-item, wc-navigation-drawer-item
- `active` → `current` (the inner `.active` class is now `.current`)

### wc-navigation-rail
- `nav-change` event → `change` (same `{ value, index, item }` detail)

### wc-app-bar
- `slot="leading"` → `slot="start"`
- `slot="trailing"` → `slot="end"`

### wc-calendar (and the internal wc-calendar-column-view, wc-calendar-month-view)
- `show-loader` → `loading`
- `event-clickable` (`eventClickable = false`) → `events-readonly` (inverted: `events-readonly` makes events not clickable)

### wc-chart-bar, wc-chart-line, wc-chart-area
- `index` (category field) → `category-key`

### All charts (wc-chart-bar, wc-chart-line, wc-chart-area, wc-chart-pie, wc-chart-doughnut)
- `show-legend` → `legend="show"`
- `hide-legend` → `legend="hide"`
- `chart-select` event → `select` (same detail)

### wc-chart-pie
- `inner-radius` → use `wc-chart-doughnut`, which owns `inner-radius` and the centre label. A pie no longer draws a hole.

### wc-flow → wc-diagram (4.1)
- **Renamed:** `wc-flow` is now `wc-diagram` (class `Diagram`, entry `diagram.js`). `wc-flow` keeps working as a deprecated alias with a console warning until 5.0, but only `wc-diagram` gets React, Vue and Angular wrappers, so framework users switch to the `Diagram` component.
- **Types:** the `Flow*` types are now `Diagram*`: `DiagramNode`, `DiagramEdge`, `DiagramPort`, `DiagramIntent`, `DiagramStrokeVariant`, `DiagramHandlePosition`, `DiagramEdgeType`, `DiagramMarker`, `DiagramConnector`, `DiagramStartPosition`, `DiagramView`, `DiagramPoint` and the event details `DiagramNodeMoveDetail`, `DiagramSelectDetail`, `DiagramConnectDetail`, `DiagramChangeDetail`, `DiagramChangeReason`, `DiagramDeleteDetail`, `DiagramViewportDetail`. The `Flow*` names stay as deprecated aliases until 5.0.
- **Custom properties:** `--flow-*` → `--diagram-*` (`--diagram-background`, `--diagram-dot-color`, `--diagram-line-color`, `--diagram-hover-color`, `--diagram-port-size`, `--diagram-node-background`, `--diagram-node-border`, `--diagram-node-shadow`, `--diagram-node-active-shadow`). The old names are still read as fallbacks until 5.0.
- **Infinite canvas:** the diagram no longer grows to fit its nodes and scrolls. It fills its own size (give it a height), pans and zooms without limits, and opens at `start-position` (`fit` by default, which may zoom out). `padding` is the space kept around content when fitting. `zoom` now follows wheel and pinch zooming.
- **Ports:** `inputs` and `outputs` are deprecated in favour of `ports: [{ id, side, type }]`; they still work, with a console warning, until 5.0. `sourceHandle` and `targetHandle` name a port id; side names keep working for nodes without `ports`.
- **Node content:** an element in `data` (or `data.element`) is deprecated; put it in an element with `slot="node:<id>"`. `data.label` is deprecated; use `headline` (with `supportingText`, `icon`, `intent`).
- **Edges:** `type: 'smoothstep'` is deprecated; use `elbow`, the new default, with larger rounded corners. Edges draw their `label` and take `markerStart` and `markerEnd`.
- **Events:** `select` now carries `kind` (`node` or `edge`), and `node` is only set for nodes. `connect` is cancelable. New: `change`, `delete` and `viewport-change`.


## New in 4.0

These components are new, so there is nothing to migrate. The [README](readme.md#components) lists every component by group.

- **Forms:** `wc-form` (error summary, unsaved-changes tracking, server errors), `wc-fieldset`, `wc-checkbox-group`, `wc-file-upload`, `wc-signature-pad`.
- **Inputs:** `wc-password-field`, `wc-password-rules`, `wc-pin-input`, `wc-phone-field`, `wc-currency-field`, `wc-date-range-field`, `wc-mention-input`, `wc-inline-edit`, `wc-rating`, `wc-listbox`, `wc-transfer-list`, `wc-tree`.
- **Layout and navigation:** `wc-app-shell`, `wc-page-header`, `wc-stack`, `wc-grid`, `wc-resizable-panels`, `wc-scroll-area`, `wc-stepper`, `wc-anchor-nav`, `wc-command-palette`, `wc-workspace-switcher`, `wc-user-menu`, `wc-link-button`, `wc-copy-button`.
- **Data:** table column resize, reorder, show/hide, multi-sort, column groups, row details, inline editing, grouping, totals, virtual scrolling and CSV export; `wc-filter-bar`, `wc-description-list`, `wc-stat`, `wc-sparkline`, `wc-virtual-list`, `wc-kanban`, `wc-json-viewer`, `wc-diff-viewer`.
- **Feedback and overlays:** `wc-confirm-dialog`, `wc-banner`, `wc-notification-center`, `wc-tour`, `wc-hover-card`, `wc-illustration` (illustrations for empty, error and success screens), `wc-redvars-loader` (the Redvars r as a loading indicator).
- **People and status:** `wc-avatar-group`, `wc-presence-indicator`, `wc-status-indicator`, `wc-relative-time`, `wc-kbd`.
- **Rich text:** `wc-markdown`, which shows Markdown safely (raw HTML stays text, unsafe links are not followed) with mention chips, plus `extractMentions()` to find who a value mentions. The editors are built on Tiptap 3.
- **Discussion:** `wc-discussion` with `wc-discussion-comment` (Markdown comments, one level of replies, inline reply and edit) and `wc-discussion-activity` (field and status changes between the comments), and `wc-comment-composer`, a rich-text comment box with mentions that sends with Ctrl+Enter. They replace the `wc-comment-thread` and `wc-comment` of the 4.0 previews.
- **Documents:** `wc-document-editor`, a word processor with real pages (A4, Letter, Legal; portrait or landscape; margin presets), page breaks, a repeating header and footer with page numbers, tables, resizable images (stored by the app through `image-upload`), text color, alignment, an outline and print. The value is JSON (`DocumentValue`); `getMarkdown()` and `getHTML()` export the body. Inline comments highlight text and line up app-owned threads (such as `wc-discussion`) beside it. Realtime collaboration on Yjs (`collaboration = { document, provider, user }`) shares edits, the header, footer, page setup and comments, with named carets and presence; `yjs` is an optional peer dependency, loaded only when collaboration is used.
