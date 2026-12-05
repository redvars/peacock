import { html, LitElement } from 'lit';
import styles from './tab-group.scss';
import { Tabs, type TabsChangeDetail } from './tabs.js';
import { TabPanel } from './tab-panel.js';
import type { Tab } from './tab.js';

/** The key that links a tab to its panel: the tab's `value`. */
function tabKey(tab: HTMLElement): string | null {
  return tab.getAttribute('value') || (tab as Tab).value || null;
}

/** Gives `element` an id if it has none, so ARIA attributes can point at it. */
function ensureId(element: HTMLElement, prefix: string): string {
  if (!element.id) {
    // eslint-disable-next-line no-param-reassign
    element.id = `${prefix}-${crypto.randomUUID()}`;
  }
  return element.id;
}

/**
 * @label Tab Group
 * @tag wc-tab-group
 * @rawTag tab-group
 *
 * @summary Pairs a row of tabs with their panels and shows the panel of the selected tab.
 * @overview
 * <p>Tabs and panels are matched by <code>value</code> (<code>&lt;wc-tab value="billing"&gt;</code> shows
 * <code>&lt;wc-tab-panel value="billing"&gt;</code>), or by position when no tab has a value.</p>
 * <p>The group wires the tabs pattern: each panel is labelled by its tab, and each tab points at
 * its panel. Tabs and panels added later are wired too. When the <code>wc-tabs</code> is
 * <code>managed</code>, the group leaves the selection to the consumer.</p>
 *
 * @example
 * ```html
 * <wc-tab-group>
 *   <wc-tabs aria-label="Sections">
 *    <wc-tab selected>Tab 1</wc-tab>
 *    <wc-tab>Tab 2</wc-tab>
 *   </wc-tabs>
 *
 *   <wc-tab-panel>Panel 1</wc-tab-panel>
 *   <wc-tab-panel>Panel 2</wc-tab-panel>
 * </wc-tab-group>
 * ```
 * @tags navigation
 */
export class TabGroup extends LitElement {
  // ── Static

  static styles = [styles];

  /** Ends the exit of the panel that was last replaced. */
  private __leaving?: { finish: () => void };

  static Tabs = Tabs;

  static TabPanel = TabPanel;

  // ── Private fields

  /** Re-wires when tabs or panels are added or removed, including tabs inside `wc-tabs`. */
  private readonly __observer = new MutationObserver(records => {
    const relevant = records.some(
      record =>
        record.target === this ||
        (record.target instanceof Element &&
          record.target.localName === 'wc-tabs'),
    );
    if (relevant) this.__sync();
  });

  // ── Lifecycle

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('change', this.__handleChange);
    this.__observer.observe(this, { childList: true, subtree: true });
  }

  disconnectedCallback() {
    this.removeEventListener('change', this.__handleChange);
    this.__observer.disconnect();
    super.disconnectedCallback();
  }

  firstUpdated() {
    this.__sync();
  }

  // ── Public

  /** Selects the tab whose key (`value`) is `target`, and shows its panel. */
  selectTab(target: string) {
    const index = this.getTabs().findIndex(tab => tabKey(tab) === target);
    this.__select(index, target);
  }

  /** Selects the tab at `index`, and shows the panel at the same position. */
  selectTabByIndex(index: number) {
    this.__select(index, null);
  }

  // ── Private

  private getTabs(): Tab[] {
    return Array.from(this.querySelectorAll<Tab>(':scope > wc-tabs wc-tab'));
  }

  private getTabPanels(): TabPanel[] {
    return Array.from(this.querySelectorAll<TabPanel>(':scope > wc-tab-panel'));
  }

  private getTabList(): Tabs | null {
    return this.querySelector<Tabs>(':scope > wc-tabs');
  }

  private tabsHaveKey(): boolean {
    return this.getTabs().some(tab => tabKey(tab) !== null);
  }

  /** The panel for the tab at `index`: by key when tabs have keys, else by position. */
  private __panelFor(tab: Tab, index: number, keyed: boolean) {
    const panels = this.getTabPanels();
    if (!keyed) return panels[index] ?? null;
    const key = tabKey(tab);
    return key === null
      ? null
      : (panels.find(panel => panel.getAttribute('value') === key) ?? null);
  }

  private __select(index: number, key: string | null) {
    const tabs = this.getTabs();
    const keyed = key !== null;
    tabs.forEach((tab, i) => {
      /* eslint-disable no-param-reassign */
      tab.selected = i === index;
      /* eslint-enable no-param-reassign */
      tab.classList.toggle('previous-tab', index >= 0 && i === index - 1);
      tab.classList.toggle('next-tab', index >= 0 && i === index + 1);
    });

    const panels = this.getTabPanels();
    const shownIndex = panels.findIndex(panel => panel.active);
    const shown = shownIndex >= 0 ? panels[shownIndex] : undefined;
    let entering: TabPanel | undefined;
    let enterIndex = -1;
    panels.forEach((panel, i) => {
      const active = keyed ? panel.getAttribute('value') === key : i === index;
      if (active && !panel.active) {
        entering = panel;
        enterIndex = i;
      }
      if (!active) panel.removeAttribute('data-enter');
    });
    // The first panel shown does not move.
    if (entering && shown) {
      entering.setAttribute(
        'data-enter',
        enterIndex > shownIndex ? 'end' : 'start',
      );
      this.__transitionPanels(
        shown,
        entering,
        enterIndex > shownIndex ? 1 : -1,
      );
    }
    panels.forEach((panel, i) => {
      // eslint-disable-next-line no-param-reassign
      panel.active = keyed ? panel.getAttribute('value') === key : i === index;
    });
  }

  /**
   * M3 Expressive shared-axis transition: the panel being replaced moves out and fades while the
   * new one moves in from the side its tab sits on. With reduced motion the two cross-fade.
   */
  /* eslint-disable no-param-reassign */
  private __transitionPanels(from: TabPanel, to: TabPanel, step: 1 | -1) {
    if (typeof to.animate !== 'function') return;
    this.__leaving?.finish();
    // Keep the old panel where it was, over the new one, until it has faded.
    from.style.setProperty('--_tab-panel-leave-top', `${from.offsetTop}px`);
    from.setAttribute('data-leave', '');
    from.inert = true;

    const style = getComputedStyle(this);
    const token = (name: string) => style.getPropertyValue(name).trim();
    const ms = (name: string, fallback: number) =>
      parseFloat(token(name)) || fallback;
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const fadeOut = {
      duration: reduced
        ? 150
        : ms('--motion-spring-fast-effects-duration', 150),
      easing: reduced
        ? 'ease-out'
        : token('--motion-spring-fast-effects-easing') || 'ease-out',
      fill: 'forwards' as const,
    };
    const fadeIn = {
      duration: reduced
        ? 220
        : ms('--motion-spring-default-effects-duration', 220),
      easing: reduced
        ? 'ease-in-out'
        : token('--motion-spring-default-effects-easing') || 'ease-in-out',
    };
    to.getAnimations().forEach(animation => animation.cancel());
    const leaving = [from.animate({ opacity: [1, 0] }, fadeOut)];
    to.animate({ opacity: [0, 1] }, fadeIn);
    if (!reduced) {
      const rtl = style.direction === 'rtl';
      const distance = 32 * step * (rtl ? -1 : 1);
      const move = {
        duration: ms('--motion-spring-default-spatial-duration', 400),
        easing:
          token('--motion-spring-default-spatial-easing') ||
          'cubic-bezier(0.2, 0, 0, 1)',
      };
      leaving.push(
        from.animate(
          { translate: ['0 0', `${-distance}px 0`] },
          { ...move, fill: 'forwards' as const },
        ),
      );
      to.animate({ translate: [`${distance}px 0`, '0 0'] }, move);
    }

    // Animations stall in a hidden page, so a timer also ends the exit.
    const longest = Math.max(
      ...leaving.map(
        animation => Number(animation.effect?.getTiming().duration) || 0,
      ),
    );
    const handle = { finish: () => {}, timer: 0 };
    let done = false;
    handle.finish = () => {
      if (done) return;
      done = true;
      clearTimeout(handle.timer);
      leaving.forEach(animation => animation.cancel());
      from.removeAttribute('data-leave');
      from.style.removeProperty('--_tab-panel-leave-top');
      from.inert = false;
      if (this.__leaving === handle) this.__leaving = undefined;
    };
    this.__leaving = handle;
    handle.timer = window.setTimeout(handle.finish, longest + 100);
    Promise.all(leaving.map(animation => animation.finished))
      .catch(() => undefined)
      .then(handle.finish);
  }
  /* eslint-enable no-param-reassign */

  /** Links each tab and its panel, and makes sure one tab is selected. */
  private __sync() {
    const tabs = this.getTabs();
    const keyed = this.tabsHaveKey();

    tabs.forEach((tab, index) => {
      const panel = this.__panelFor(tab, index, keyed);
      // eslint-disable-next-line no-param-reassign
      tab.panel = panel;
      if (panel) {
        panel.setAttribute('aria-labelledby', ensureId(tab, 'wc-tab'));
        ensureId(panel, 'wc-tab-panel');
      }
    });

    const selected = tabs.findIndex(tab => tab.selected);
    const index = selected >= 0 ? selected : 0;
    if (tabs.length === 0) return;
    if (keyed) {
      const key = tabKey(tabs[index]);
      if (key !== null) this.__select(index, key);
    } else {
      this.__select(index, null);
    }
  }

  private __handleChange = (event: Event) => {
    // Only the group's own tab list; a `change` from a field inside a panel is not a tab change.
    const tabList = this.getTabList();
    if (!tabList || event.target !== tabList || tabList.managed) return;
    const { detail } = event as CustomEvent<TabsChangeDetail>;
    const tab = this.getTabs()[detail.index];
    const key = tab ? tabKey(tab) : null;
    if (key !== null && this.tabsHaveKey()) this.selectTab(key);
    else this.selectTabByIndex(detail.index);
  };

  // ── Render

  render() {
    return html`<slot @slotchange=${() => this.__sync()}></slot>`;
  }
}
