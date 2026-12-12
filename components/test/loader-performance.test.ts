/// <reference types="mocha" />
/* eslint-disable max-classes-per-file */
import { expect } from '@open-wc/testing';
import { LoaderConfig, LoaderUtils } from '../src/loader-utils.js';

function moduleUrl(source: string): string {
  return URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
}

const plainElement = () =>
  moduleUrl('export default class extends HTMLElement {}');

function nextMacrotask(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

describe('LoaderUtils performance and batching', () => {
  const containers: HTMLElement[] = [];

  function makeContainer(): HTMLElement {
    const el = document.createElement('div');
    document.body.append(el);
    containers.push(el);
    return el;
  }

  afterEach(() => {
    while (containers.length > 0) {
      containers.pop()?.remove();
    }
  });

  it('coalesces 200 sibling insertions into one microtask scan and skips childless non-custom leaves', async () => {
    const components: NonNullable<LoaderConfig['components']> = {
      'perf-batch-item': { importPath: plainElement() },
      'perf-batch-unused': { importPath: plainElement() },
    };
    const loader = new LoaderUtils({ components }, { defineTogether: true });
    const container = makeContainer();
    loader.lazyLoadComponents(container);

    let loadCalls = 0;
    let loadRootsCalls = 0;
    let qsaNotDefinedCalls = 0;

    const origLoad = loader.load.bind(loader);
    loader.load = (...args) => {
      loadCalls += 1;
      return origLoad(...args);
    };

    const internal = loader as unknown as {
      loadRoots: (
        roots: (Element | Document | DocumentFragment)[],
      ) => Promise<void>;
    };
    const origLoadRoots = internal.loadRoots.bind(loader);
    internal.loadRoots = roots => {
      loadRootsCalls += 1;
      return origLoadRoots(roots);
    };

    const origElemQsa = Element.prototype.querySelectorAll;
    Element.prototype.querySelectorAll = function spyQsa(selector: string) {
      if (selector === ':not(:defined)') qsaNotDefinedCalls += 1;
      return origElemQsa.call(this, selector);
    };

    try {
      // 200 childless <div> siblings in one task.
      for (let i = 0; i < 200; i += 1) {
        container.append(document.createElement('div'));
      }
      await nextMacrotask();

      expect(loadCalls, 'observer must not call load() per element').to.equal(
        0,
      );
      expect(
        loadRootsCalls,
        '200 sibling insertions coalesce into one scan',
      ).to.equal(1);
      expect(
        qsaNotDefinedCalls,
        'childless non-custom leaves skip querySelectorAll(:not(:defined))',
      ).to.equal(0);

      // Now append 200 sibling custom elements in one task.
      loadRootsCalls = 0;
      for (let i = 0; i < 200; i += 1) {
        container.append(document.createElement('perf-batch-item'));
      }
      await nextMacrotask();
      await customElements.whenDefined('perf-batch-item');

      expect(loadCalls).to.equal(0);
      expect(loadRootsCalls).to.equal(1);
      expect(qsaNotDefinedCalls).to.equal(0);
      expect(customElements.get('perf-batch-item')).to.exist;
    } finally {
      Element.prototype.querySelectorAll = origElemQsa;
    }
  });

  it('prunes queued descendants when an ancestor is queued in the same mutation batch', async () => {
    const components: NonNullable<LoaderConfig['components']> = {
      'perf-dedup-child': { importPath: plainElement() },
      'perf-dedup-unused': { importPath: plainElement() },
    };
    const loader = new LoaderUtils({ components }, { defineTogether: true });
    const container = makeContainer();
    loader.lazyLoadComponents(container);

    const queriedNodes: Element[] = [];
    const origElemQsa = Element.prototype.querySelectorAll;
    Element.prototype.querySelectorAll = function spyQsa(selector: string) {
      if (selector === ':not(:defined)') queriedNodes.push(this);
      return origElemQsa.call(this, selector);
    };

    try {
      const outer = document.createElement('div');
      const middle = document.createElement('div');
      const inner = document.createElement('div');
      const leaf = document.createElement('perf-dedup-child');

      // Mutate outer, middle, inner, and leaf in the same task so all appear in MutationRecords.
      container.append(outer);
      outer.append(middle);
      middle.append(inner);
      inner.append(leaf);

      await nextMacrotask();
      await customElements.whenDefined('perf-dedup-child');

      expect(queriedNodes).to.deep.equal([outer]);
      expect(customElements.get('perf-dedup-child')).to.exist;
    } finally {
      Element.prototype.querySelectorAll = origElemQsa;
    }
  });

  it('disconnects the observer and skips scanning once all lazy tags are defined or failed', async () => {
    const components: NonNullable<LoaderConfig['components']> = {
      'perf-teardown-ok': { importPath: plainElement() },
      'perf-teardown-fail': { importPath: moduleUrl('this is invalid js') },
    };
    const loader = new LoaderUtils({ components }, { defineTogether: true });

    const internal = loader as unknown as { _observer: MutationObserver };
    let disconnectCount = 0;
    const origDisconnect = internal._observer.disconnect.bind(
      internal._observer,
    );
    internal._observer.disconnect = () => {
      disconnectCount += 1;
      origDisconnect();
    };

    loader.start();
    const container = makeContainer();

    // Define the first tag; one tag still remains, so observer stays active.
    container.append(document.createElement('perf-teardown-ok'));
    await customElements.whenDefined('perf-teardown-ok');
    expect(disconnectCount).to.equal(0);

    // Trigger the second tag, which fails to load -> zero tags remain -> teardown.
    const origError = console.error;
    console.error = () => {};
    try {
      container.append(document.createElement('perf-teardown-fail'));
      await loader.whenDefined();
    } finally {
      console.error = origError;
    }

    expect(disconnectCount).to.be.greaterThan(0);

    // Subsequent DOM mutations, attachShadow calls, and manual load/lazyLoadComponents are no-ops.
    let qsaCalls = 0;
    const origElemQsa = Element.prototype.querySelectorAll;
    Element.prototype.querySelectorAll = function spyQsa(selector: string) {
      qsaCalls += 1;
      return origElemQsa.call(this, selector);
    };

    try {
      for (let i = 0; i < 20; i += 1) {
        const div = document.createElement('div');
        div.innerHTML = '<span>text</span>';
        container.append(div);
      }
      const host = document.createElement('div');
      container.append(host);
      host.attachShadow({ mode: 'open' }).innerHTML = '<span>shadow</span>';
      await loader.load(container);
      loader.lazyLoadComponents(document.createElement('div'));
      await nextMacrotask();

      expect(qsaCalls).to.equal(0);
    } finally {
      Element.prototype.querySelectorAll = origElemQsa;
    }
  });

  it('replays early properties in open shadow roots using targeted selectors without wildcard scans and prunes disconnected shadow roots', async () => {
    const components: NonNullable<LoaderConfig['components']> = {
      'perf-early-props': {
        importPath: moduleUrl(`
          export default class extends HTMLElement {
            anchor = null;
            #value = '';
            get value() { return this.#value; }
            set value(next) { this.#value = 'set:' + next; }
          }`),
      },
      'perf-early-unused': { importPath: plainElement() },
    };

    const loader = new LoaderUtils({ components }, { defineTogether: true });
    loader.start();

    const container = makeContainer();

    // Disconnected shadow root: attached while connected, then removed before upgrade.
    const staleHost = document.createElement('div');
    container.append(staleHost);
    const staleShadow = staleHost.attachShadow({ mode: 'open' });
    staleShadow.innerHTML = '<span>stale</span>';
    staleHost.remove();

    // Light DOM element with early properties.
    const anchor = document.createElement('button');
    type PropsEl = HTMLElement & { anchor: unknown; value: string };
    const lightEl = document.createElement('perf-early-props') as PropsEl;
    lightEl.anchor = anchor;
    lightEl.value = 'light';

    // Open shadow root element with early properties.
    const host = document.createElement('div');
    container.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const shadowEl = document.createElement('perf-early-props') as PropsEl;
    shadowEl.anchor = anchor;
    shadowEl.value = 'shadow';

    // Nested open shadow root element with early properties.
    const nestedHost = document.createElement('div');
    shadow.append(nestedHost);
    const nestedShadow = nestedHost.attachShadow({ mode: 'open' });
    const nestedEl = document.createElement('perf-early-props') as PropsEl;
    nestedEl.anchor = anchor;
    nestedEl.value = 'nested';

    const selectors: string[] = [];
    const queriedShadowRoots = new Set<ShadowRoot>();
    const origDocQsa = Document.prototype.querySelectorAll;
    const origShadowQsa = ShadowRoot.prototype.querySelectorAll;

    Document.prototype.querySelectorAll = function spyDocQsa(selector: string) {
      selectors.push(selector);
      return origDocQsa.call(this, selector);
    };
    ShadowRoot.prototype.querySelectorAll = function spyShadowQsa(
      selector: string,
    ) {
      selectors.push(selector);
      queriedShadowRoots.add(this);
      return origShadowQsa.call(this, selector);
    };

    try {
      container.append(lightEl);
      shadow.append(shadowEl);
      nestedShadow.append(nestedEl);

      await loader.whenDefined();

      expect(selectors, 'must never run querySelectorAll("*")').not.to.include(
        '*',
      );
      expect(selectors).to.include('perf-early-props:not(:defined)');
      expect(
        queriedShadowRoots.has(staleShadow),
        'disconnected shadow root is pruned and not queried',
      ).to.be.false;

      for (const [el, expected] of [
        [lightEl, 'set:light'],
        [shadowEl, 'set:shadow'],
        [nestedEl, 'set:nested'],
      ] as const) {
        expect(el.matches(':defined')).to.be.true;
        expect(el.anchor).to.equal(anchor);
        expect(el.value).to.equal(expected);
        expect(Object.keys(el)).not.to.include('value');
      }
    } finally {
      Document.prototype.querySelectorAll = origDocQsa;
      ShadowRoot.prototype.querySelectorAll = origShadowQsa;
    }
  });

  it('batches early-property scans across already-resolved modules in defineAll when defineTogether is false', async () => {
    const defineOrder: string[] = [];
    const components: NonNullable<LoaderConfig['components']> = {
      'perf-dep-a': { importPath: plainElement() },
      'perf-dep-b': { importPath: plainElement() },
      'perf-dep-parent': {
        importPath: plainElement(),
        dependencies: ['perf-dep-a', 'perf-dep-b'],
      },
    };
    const loader = new LoaderUtils({ components }, { defineTogether: false });

    // Pre-start imports so all three modules are already resolved when defineAll runs.
    const internal = loader as unknown as {
      importClass: (tag: string) => Promise<unknown>;
    };
    await Promise.all([
      internal.importClass('perf-dep-a'),
      internal.importClass('perf-dep-b'),
      internal.importClass('perf-dep-parent'),
    ]);

    const origDefine = customElements.define.bind(customElements);
    const origDocQsa = Document.prototype.querySelectorAll;
    const upgradeSelectors: string[] = [];

    customElements.define = ((
      ...args: Parameters<typeof customElements.define>
    ) => {
      defineOrder.push(args[0]);
      return origDefine(...args);
    }) as typeof customElements.define;

    Document.prototype.querySelectorAll = function spyDocQsa(selector: string) {
      upgradeSelectors.push(selector);
      return origDocQsa.call(this, selector);
    };

    try {
      await loader.registerAsync('perf-dep-parent');
    } finally {
      customElements.define = origDefine;
      Document.prototype.querySelectorAll = origDocQsa;
    }

    expect(defineOrder).to.deep.equal([
      'perf-dep-a',
      'perf-dep-b',
      'perf-dep-parent',
    ]);
    // All 3 ready modules batched into a single targeted querySelectorAll scan.
    expect(upgradeSelectors).to.have.length(1);
    expect(upgradeSelectors[0]).to.equal(
      'perf-dep-a:not(:defined),perf-dep-b:not(:defined),perf-dep-parent:not(:defined)',
    );
  });

  it('outperforms unbatched wildcard traversal on a large DOM with open shadow roots', async () => {
    const container = makeContainer();
    const shadowRoots: ShadowRoot[] = [];

    // Build a large DOM (~2,400 elements across light DOM and 30 open shadow roots).
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 1200; i += 1) {
      const row = document.createElement('div');
      row.className = 'row';
      row.textContent = `item-${i}`;
      frag.append(row);
    }
    for (let s = 0; s < 30; s += 1) {
      const host = document.createElement('div');
      const sr = host.attachShadow({ mode: 'open' });
      const srFrag = document.createDocumentFragment();
      for (let j = 0; j < 40; j += 1) {
        const cell = document.createElement('span');
        cell.textContent = `cell-${s}-${j}`;
        srFrag.append(cell);
      }
      sr.append(srFrag);
      shadowRoots.push(sr);
      frag.append(host);
    }
    container.append(frag);

    const benchTags = [
      'perf-bench-1',
      'perf-bench-2',
      'perf-bench-3',
      'perf-bench-4',
      'perf-bench-5',
    ];
    const components: NonNullable<LoaderConfig['components']> =
      Object.fromEntries(
        benchTags.map(tag => [tag, { importPath: plainElement() }]),
      );
    const loader = new LoaderUtils({ components }, { defineTogether: true });
    loader.lazyLoadComponents(container);

    // Measure legacy (before): 200 per-node :not(:defined) scans + 5 wildcard keepingEarlyProperties walks.
    const burstElements: Element[] = [];
    for (let i = 0; i < 200; i += 1) {
      burstElements.push(document.createElement('div'));
    }

    const legacyKeepingEarlyProperties = (tags: string[]) => {
      const wanted = new Set(tags);
      const visit = (root: Document | ShadowRoot) => {
        for (const el of root.querySelectorAll('*')) {
          if (wanted.has(el.localName) && !el.matches(':defined')) {
            Object.keys(el);
          }
          if (el.shadowRoot) visit(el.shadowRoot);
        }
      };
      visit(document);
    };

    const ROUNDS = 5;
    const beforeStart = performance.now();
    for (let r = 0; r < ROUNDS; r += 1) {
      for (const el of burstElements) {
        el.querySelectorAll(':not(:defined)');
      }
      for (const tag of benchTags) {
        legacyKeepingEarlyProperties([tag]);
      }
    }
    const beforeMs = performance.now() - beforeStart;

    // Measure optimized (after): coalesced loadRoots + targeted keepingEarlyProperties.
    const internal = loader as unknown as {
      loadRoots: (roots: Element[]) => Promise<void>;
      keepingEarlyProperties: (tags: string[], define: () => void) => void;
    };
    const afterStart = performance.now();
    for (let r = 0; r < ROUNDS; r += 1) {
      internal.loadRoots(burstElements);
      internal.keepingEarlyProperties(benchTags, () => {});
    }
    const afterMs = performance.now() - afterStart;

    // eslint-disable-next-line no-console
    console.log(
      `LoaderUtils microbenchmark (${ROUNDS} rounds, 1200 light + 30x40 shadow elements): before=${beforeMs.toFixed(2)}ms, after=${afterMs.toFixed(2)}ms (${(beforeMs / Math.max(afterMs, 0.01)).toFixed(1)}x faster)`,
    );
    expect(afterMs).to.be.below(beforeMs);
  });
});
