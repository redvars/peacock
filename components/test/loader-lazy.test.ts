/// <reference types="mocha" />
/* eslint-disable max-classes-per-file */
import { expect } from '@open-wc/testing';
import { LoaderConfig, LoaderUtils } from '../src/loader-utils.js';
import { componentTable } from '../src/component-table.js';

/** A module, as a blob URL, with `source` as its text. */
function moduleUrl(source: string): string {
  return URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
}

/** A module whose default export is a plain element class. */
const plainElement = () =>
  moduleUrl('export default class extends HTMLElement {}');

/** Records, on window, whether the given tags were defined when an element connected. */
declare global {
  interface Window {
    __connectLog: string[];
  }
}
window.__connectLog = [];

describe('Lazy loading (loader-lazy.js)', () => {
  let loader: LoaderUtils;
  const components: NonNullable<LoaderConfig['components']> = {};

  before(() => {
    // A parent that, when it connects, logs whether its light-DOM child is already upgraded.
    components['lazy-parent'] = {
      importPath: moduleUrl(`
        export default class extends HTMLElement {
          connectedCallback() {
            const child = this.querySelector('lazy-child');
            window.__connectLog.push('parent saw child ' + (child && child.matches(':defined') ? 'defined' : 'undefined'));
          }
        }`),
    };
    components['lazy-child'] = { importPath: plainElement() };
    // An element that renders another lazy tag in its shadow root after it connects, in a
    // microtask, as a Lit component does. It does not list the inner tag.
    components['lazy-outer'] = {
      importPath: moduleUrl(`
        export default class extends HTMLElement {
          connectedCallback() {
            const root = this.attachShadow({ mode: 'open' });
            queueMicrotask(() => { root.innerHTML = '<lazy-inner></lazy-inner>'; });
          }
        }`),
    };
    components['lazy-inner'] = { importPath: plainElement() };
    // A component that renders a tag it lists, which must be defined before it.
    components['lazy-renderer'] = {
      importPath: moduleUrl(`
        export default class extends HTMLElement {
          connectedCallback() {
            window.__connectLog.push('renderer saw part ' + (customElements.get('lazy-part') ? 'defined' : 'undefined'));
          }
        }`),
      dependencies: ['lazy-part'],
    };
    components['lazy-part'] = { importPath: plainElement() };
    components['lazy-broken'] = {
      importPath: moduleUrl('this is not javascript'),
    };
    components['lazy-taken'] = { importPath: plainElement() };
    components['lazy-unused'] = { importPath: plainElement() };
    // A module that exports a helper element class before the component's own class.
    components['lazy-named'] = {
      importPath: moduleUrl(`
        export class Helper extends HTMLElement {}
        export class Named extends HTMLElement { static named = true; }`),
      exportName: 'Named',
    };
    // A module whose export is a function but not a constructor: defining it throws.
    components['lazy-throws'] = {
      importPath: moduleUrl('export default () => {};'),
    };
    components['lazy-after'] = { importPath: plainElement() };
    // A class field with an initialiser, and an accessor, which a value set before the tag is
    // defined would lose: the initialiser overwrites it, and an own property hides the accessor.
    components['lazy-props'] = {
      importPath: moduleUrl(`
        export default class extends HTMLElement {
          anchor = null;
          #value = '';
          get value() { return this.#value; }
          set value(next) { this.#value = 'set:' + next; }
        }`),
    };

    loader = new LoaderUtils({ components }, { defineTogether: true });
    loader.start();
  });

  afterEach(() => {
    document
      .querySelectorAll('[data-test]')
      .forEach(element => element.remove());
  });

  function add(markup: string): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.dataset.test = '';
    wrapper.innerHTML = markup;
    document.body.append(wrapper);
    return wrapper;
  }

  it('defines a tag only when it appears, and only that tag', async () => {
    expect(customElements.get('lazy-child')).to.equal(undefined);
    add('<lazy-child></lazy-child>');
    await loader.whenDefined();
    expect(customElements.get('lazy-child')).to.exist;
    expect(customElements.get('lazy-unused')).to.equal(undefined);
  });

  it('defines the tags of one scan together, children before their parent', async () => {
    window.__connectLog = [];
    add('<lazy-parent><lazy-child></lazy-child></lazy-parent>');
    await loader.whenDefined();
    expect(window.__connectLog).to.deep.equal(['parent saw child defined']);
  });

  it('defines the tags a component renders before the component', async () => {
    window.__connectLog = [];
    add('<lazy-renderer></lazy-renderer>');
    await loader.whenDefined();
    expect(window.__connectLog).to.deep.equal(['renderer saw part defined']);
  });

  it('whenDefined waits for tags that appear in shadow roots as components upgrade', async () => {
    const wrapper = add('<lazy-outer></lazy-outer>');
    await loader.whenDefined();
    const inner = wrapper
      .querySelector('lazy-outer')
      ?.shadowRoot?.querySelector('lazy-inner');
    expect(inner, 'the inner tag rendered').to.exist;
    expect(inner?.matches(':defined')).to.be.true;
  });

  it('whenDefined does not wait for a tag whose module fails to load', async () => {
    const original = console.error;
    const errors: unknown[] = [];
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      add('<lazy-broken></lazy-broken><lazy-child></lazy-child>');
      await loader.whenDefined();
      expect(customElements.get('lazy-broken')).to.equal(undefined);
      expect(errors).to.have.length(1);
    } finally {
      console.error = original;
    }
  });

  it('keeps properties set on an element before its tag was defined', async () => {
    const anchor = document.createElement('button');
    const wrapper = add('');
    const element = document.createElement('lazy-props') as HTMLElement & {
      anchor: unknown;
      value: string;
    };
    element.anchor = anchor;
    element.value = 'early';
    wrapper.append(element);
    // One in a shadow root too, as a component renders it.
    const host = document.createElement('div');
    wrapper.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const inner = document.createElement('lazy-props') as typeof element;
    inner.anchor = anchor;
    shadowRoot.append(inner);
    await loader.whenDefined();
    expect(element.matches(':defined')).to.be.true;
    expect(element.anchor).to.equal(anchor);
    expect(element.value, 'set through the accessor').to.equal('set:early');
    expect(Object.keys(element), 'no own property hides it').not.to.include(
      'value',
    );
    expect(inner.anchor).to.equal(anchor);
  });

  it('defines a tag with the export the table names', async () => {
    add('<lazy-named></lazy-named>');
    await loader.whenDefined();
    const defined = customElements.get('lazy-named') as unknown as {
      named?: boolean;
    };
    expect(defined?.named).to.equal(true);
  });

  it('whenDefined does not wait for a tag whose definition throws', async () => {
    const original = console.error;
    const errors: unknown[] = [];
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      // The throwing tag is defined first; the tag after it is defined all the same.
      add('<lazy-after></lazy-after><lazy-throws></lazy-throws>');
      await loader.whenDefined();
      expect(customElements.get('lazy-throws')).to.equal(undefined);
      expect(customElements.get('lazy-after')).to.exist;
      expect(errors).to.have.length(1);
    } finally {
      console.error = original;
    }
  });

  it('keeps a definition made by other code and warns once', async () => {
    class Other extends HTMLElement {}
    customElements.define('lazy-taken', Other);
    const original = console.warn;
    const warnings: string[] = [];
    console.warn = (message: string) => warnings.push(message);
    try {
      add('<lazy-taken></lazy-taken>');
      await loader.whenDefined();
      // Defined already, so the loader has nothing to load and nothing to replace.
      expect(customElements.get('lazy-taken')).to.equal(Other);
      LoaderUtils.registerComponent('lazy-taken', class extends HTMLElement {});
      LoaderUtils.registerComponent('lazy-taken', class extends HTMLElement {});
      expect(warnings).to.have.length(1);
      expect(warnings[0]).to.contain('<lazy-taken> is already defined');
    } finally {
      console.warn = original;
    }
  });
});

describe('Component table', () => {
  it('lists every component of the manifest once, with its module', async () => {
    const manifest = (await (
      await fetch('/src/components.manifest.json')
    ).json()) as {
      components: { tag: string; source: string; export: string }[];
    };
    expect(Object.keys(componentTable)).to.have.length(
      manifest.components.length,
    );
    for (const { tag, source, export: exportName } of manifest.components) {
      expect(componentTable[tag]?.module, tag).to.equal(
        source.split('/').pop(),
      );
      expect(componentTable[tag]?.export, tag).to.equal(exportName);
    }
  });

  it('lists only Peacock tags as rendered, never the tag itself', () => {
    for (const [tag, entry] of Object.entries(componentTable)) {
      for (const rendered of entry.renders ?? []) {
        expect(rendered, tag).not.to.equal(tag);
        expect(componentTable[rendered], `${tag} renders ${rendered}`).to.exist;
      }
    }
    expect(componentTable['wc-select'].renders).to.include.members([
      'wc-menu',
      'wc-field',
    ]);
  });

  it('builds a loader config: every tag lazy, rendered tags only on request', () => {
    const lazy = LoaderUtils.configFromTable(componentTable, '/dist', {
      withRenders: true,
    }).components!;
    expect(lazy['wc-select'].importPath).to.equal('/dist/select.js');
    expect(lazy['wc-select'].exportName).to.equal('Select');
    expect(lazy['wc-select'].CustomElementClass).to.equal(undefined);
    expect(lazy['wc-select'].dependencies).to.include('wc-menu');

    class Eager extends HTMLElement {}
    const eager = LoaderUtils.configFromTable(componentTable, '/dist', {
      eager: { 'wc-select': Eager },
    }).components!;
    expect(eager['wc-select'].CustomElementClass).to.equal(Eager);
    expect(eager['wc-select'].dependencies).to.equal(undefined);
    expect(eager['wc-markdown'].dependencies).to.include('wc-code-highlighter');
  });
});
