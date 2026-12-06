interface ComponentConfig {
  CustomElementClass?: any; // earger load
  importPath?: string; // lazy load
  /** The export of `importPath` that holds the element class; `default` for a default export. */
  exportName?: string;
  /** Tags to load with this one, defined before it. */
  dependencies?: string[];
}

interface LoaderConfig {
  components?: Record<string, ComponentConfig>;
}

/** One tag of the component table: the module that holds its class, and the tags it needs. */
interface ComponentTableEntry {
  /** The module's file name in `dist/`, without `.js`: `button` for `dist/button.js`. */
  module: string;
  /** The module's export that holds the element class: `Button`, or `default`. */
  export: string;
  /** Tags listed in the manifest to load with it. */
  dependencies?: string[];
  /** Other Peacock tags it renders in its shadow root, found by scanning its source. */
  renders?: string[];
}

type ComponentTable = Record<string, ComponentTableEntry>;

interface LoaderOptions {
  /**
   * Define every tag that one scan finds in a single step, inner tags first, once all their
   * modules are in. Without it each tag is defined as soon as its own modules are in. Lazy loading
   * of every tag needs it: a parent upgraded before its children would read children that are
   * still plain elements.
   */
  defineTogether?: boolean;
}

export {
  LoaderConfig,
  ComponentConfig,
  ComponentTable,
  ComponentTableEntry,
  LoaderOptions,
};

type LoadRoot = Element | Document | DocumentFragment;

/** Marks `Element.prototype` once its `attachShadow` is wrapped. */
const PATCHED = Symbol.for('peacock.attachShadowPatched');

const warnedTags = new Set<string>();

/** Waits a task, so components defined meanwhile render and their inner tags are found. */
function nextTask(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve);
  });
}

export class LoaderUtils {
  private _loaderConfig: LoaderConfig;

  private _options: LoaderOptions;

  private _observer = new MutationObserver(mutations => {
    for (const { addedNodes } of mutations) {
      for (const node of addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          this.load(node as Element);
        }
      }
    }
  });

  private _observed = new WeakSet<Node>();

  /** Each lazy tag's import, started once. Resolves to its class, or undefined when it failed. */
  private _imports = new Map<string, Promise<unknown>>();

  /** Tags whose module failed to load; `whenDefined` stops waiting for them. */
  private _failed = new Set<string>();

  /** Loads in progress, for `whenDefined`. */
  private _pending = new Set<Promise<void>>();

  constructor(loaderConfig: LoaderConfig, options: LoaderOptions = {}) {
    this._loaderConfig = loaderConfig;
    this._options = options;
  }

  /**
   * Builds a loader config from the component table: each tag loads `<distDirectory>/<module>.js`
   * with the tags it depends on. A tag in `eager` is defined up front with that class. With
   * `withRenders`, the tags a component renders load with it too, as `loader-lazy.js` needs.
   */
  static configFromTable(
    table: ComponentTable,
    distDirectory: string,
    {
      eager = {},
      withRenders = false,
    }: { eager?: Record<string, unknown>; withRenders?: boolean } = {},
  ): LoaderConfig {
    const components: Record<string, ComponentConfig> = {};
    for (const [tag, entry] of Object.entries(table)) {
      const dependencies = [
        ...new Set([
          ...(entry.dependencies ?? []),
          ...(withRenders ? (entry.renders ?? []) : []),
        ]),
      ].filter(dependency => dependency !== tag && dependency in table);
      components[tag] = {
        CustomElementClass: eager[tag],
        importPath: `${distDirectory}/${entry.module}.js`,
        exportName: entry.export,
        ...(dependencies.length ? { dependencies } : {}),
      };
    }
    return { components };
  }

  static registerComponent(tagName: string, CustomElementClass: any) {
    if (!CustomElementClass) return;
    const existing = customElements.get(tagName);
    if (!existing) {
      customElements.define(tagName, CustomElementClass);
    } else if (existing !== CustomElementClass) {
      LoaderUtils.warnTaken(tagName);
    }
  }

  /**
   * Warns once that a tag is already defined by other code, such as a second copy or another
   * version of Peacock on the page. The existing definition stays; Peacock does not replace it.
   */
  static warnTaken(tagName: string) {
    if (warnedTags.has(tagName)) return;
    warnedTags.add(tagName);
    // eslint-disable-next-line no-console
    console.warn(
      `[peacock] <${tagName}> is already defined by other code, so Peacock's version was not registered. Load one copy of Peacock per page.`,
    );
  }

  /**
   * Defines the eager components and starts loading lazy ones as they appear.
   *
   * By default it also wraps `Element.prototype.attachShadow` so components rendered inside any
   * shadow root load too. Pass `watchShadowRoots: false` (or load `loader.js?no-shadow-watch`) to
   * leave `attachShadow` alone, and call `loadComponents(shadowRoot)` for your own shadow roots.
   */
  start({ watchShadowRoots = true }: { watchShadowRoots?: boolean } = {}) {
    // Before the eager components are defined, so their shadow roots are watched too.
    if (watchShadowRoots) this.watchShadowRoots();
    this.eagerLoadComponents();
    this.lazyLoadComponents(document);
  }

  /**
   * Watches every shadow root attached from now on, as it is attached, so lazy components that a
   * component renders in its shadow root load as they do in the document. Patches
   * `attachShadow` once per page, even when two loaders run.
   */
  watchShadowRoots() {
    const proto = Element.prototype as Element & { [PATCHED]?: boolean };
    if (proto[PATCHED]) return;
    proto[PATCHED] = true;

    const watch = (shadowRoot: ShadowRoot) =>
      this.lazyLoadComponents(shadowRoot);
    const { attachShadow } = Element.prototype;
    Element.prototype.attachShadow = function attachShadowAndWatch(init) {
      const shadowRoot = attachShadow.call(this, init);
      watch(shadowRoot);
      return shadowRoot;
    };
  }

  eagerLoadComponents() {
    if (!this._loaderConfig.components) return;
    for (const [name, value] of Object.entries(this._loaderConfig.components)) {
      if (value.CustomElementClass)
        LoaderUtils.registerComponent(name, value.CustomElementClass);
    }
  }

  /** Loads and defines one tag, with the tags it depends on and renders. */
  async registerAsync(tagName: string): Promise<void> {
    await this.track(this.defineAll([tagName]));
  }

  async load(root: LoadRoot): Promise<void> {
    const rootTagName =
      root instanceof Element ? root.tagName.toLowerCase() : '';

    const tags = Array.from(root.querySelectorAll(':not(:defined)')).map(el =>
      el.tagName.toLowerCase(),
    );

    if (rootTagName.includes('-') && !customElements.get(rootTagName)) {
      tags.unshift(rootTagName);
    }

    const tagsToRegister = [...new Set(tags)].filter(tag => this.isLazy(tag));
    if (tagsToRegister.length === 0) return;

    if (this._options.defineTogether) {
      // Last found first: children come after their parents in document order, so they are
      // defined, and upgraded, before the parents that read them.
      await this.track(this.defineAll(tagsToRegister.reverse()));
    } else {
      await Promise.allSettled(
        tagsToRegister.map(tag => this.track(this.defineAll([tag]))),
      );
    }
  }

  /** Loads the lazy components in `root` (a document or a shadow root) and those added later. */
  lazyLoadComponents(root: Document | Element | ShadowRoot) {
    const target = root instanceof Document ? root.documentElement : root;
    if (this._observed.has(target)) return;
    this._observed.add(target);

    this.load(target);

    this._observer.observe(target, {
      subtree: true,
      childList: true,
    });

    // Shadow roots attached before watchShadowRoots() ran; later ones are watched as attached.
    for (const element of target.querySelectorAll('*')) {
      if (element.shadowRoot) this.lazyLoadComponents(element.shadowRoot);
    }
  }

  /**
   * Resolves once every Peacock tag in `root` and in the open shadow roots inside it is defined,
   * including the tags those components render as they upgrade. A tag whose module failed to
   * load is not waited for (the loader logged the error). Tags Peacock does not know are ignored.
   */
  async whenDefined(
    root: Document | Element | ShadowRoot = document,
  ): Promise<void> {
    // Each round waits for the loads in progress, then lets new components render.
    for (;;) {
      const missing = this.undefinedTags(root);
      if (missing.length === 0 && this._pending.size === 0) return;
      // eslint-disable-next-line no-await-in-loop
      await Promise.allSettled([
        ...this._pending,
        // Last found first, as in load(): children before their parents.
        ...(missing.length
          ? [this.track(this.defineAll(missing.reverse()))]
          : []),
      ]);
      // eslint-disable-next-line no-await-in-loop
      await nextTask();
    }
  }

  // ── Private ──────────────────────────────────────────────────────────────

  /** A tag this loader can still load: in the config with a module, not defined, not failed. */
  private isLazy(tagName: string): boolean {
    const config = this._loaderConfig.components?.[tagName];
    return (
      !!config?.importPath &&
      !customElements.get(tagName) &&
      !this._failed.has(tagName)
    );
  }

  /** Lazy tags not yet defined in `root` and the open shadow roots inside it. */
  private undefinedTags(root: Document | Element | ShadowRoot): string[] {
    const tags = new Set<string>();
    const visit = (node: Document | Element | ShadowRoot) => {
      if (node instanceof Element) {
        const tag = node.tagName.toLowerCase();
        if (this.isLazy(tag)) tags.add(tag);
      }
      for (const element of node.querySelectorAll('*')) {
        const tag = element.tagName.toLowerCase();
        if (this.isLazy(tag)) tags.add(tag);
        if (element.shadowRoot) visit(element.shadowRoot);
      }
      if (node instanceof Element && node.shadowRoot) visit(node.shadowRoot);
    };
    visit(root);
    return [...tags];
  }

  /** Counts a load as in progress until it settles. */
  private track(load: Promise<void>): Promise<void> {
    this._pending.add(load);
    const done = () => this._pending.delete(load);
    load.then(done, done);
    return load;
  }

  /**
   * The tags to define for `tags`, each after the tags it depends on and renders: a post-order
   * walk, so inner tags come first. Defined and unknown tags are left out.
   */
  private definitionOrder(tags: string[]): string[] {
    const order: string[] = [];
    const seen = new Set<string>();
    const visit = (tag: string) => {
      if (seen.has(tag)) return;
      seen.add(tag);
      const config = this._loaderConfig.components?.[tag];
      for (const dependency of config?.dependencies ?? []) visit(dependency);
      if (this.isLazy(tag)) order.push(tag);
    };
    tags.forEach(visit);
    return order;
  }

  /**
   * Imports the modules for `tags` and the tags they need, all at once, then defines them inner
   * tags first. In one step when `defineTogether` is set; otherwise each tag as its modules arrive.
   */
  private async defineAll(tags: string[]): Promise<void> {
    const order = this.definitionOrder(tags);
    const classes = order.map(tag => this.importClass(tag));
    if (this._options.defineTogether) {
      const loaded = await Promise.all(classes);
      LoaderUtils.keepingEarlyProperties(order, () =>
        order.forEach((tag, index) => this.define(tag, loaded[index])),
      );
      return;
    }
    // Inner tags first: each waits for the ones before it, which it renders.
    for (let index = 0; index < order.length; index += 1) {
      // eslint-disable-next-line no-await-in-loop
      const ElementClass = await classes[index];
      LoaderUtils.keepingEarlyProperties([order[index]], () =>
        this.define(order[index], ElementClass),
      );
    }
  }

  /**
   * Runs `define`, keeping the properties a page set on elements of `tags` before they were
   * defined. Such a value is an own property of the plain element. When the element upgrades, a
   * class field's initialiser overwrites it, and it hides an accessor of the class. So each one is
   * taken off before `define` upgrades the element, and set again after, through the class.
   * Elements in the document and in its open shadow roots are covered.
   */
  private static keepingEarlyProperties(tags: string[], define: () => void) {
    const wanted = new Set(tags);
    const kept: [Element, [string, unknown][]][] = [];
    const visit = (root: Document | ShadowRoot) => {
      for (const element of root.querySelectorAll('*')) {
        if (wanted.has(element.localName) && !element.matches(':defined')) {
          const values = Object.keys(element).map(
            key =>
              [key, (element as unknown as Record<string, unknown>)[key]] as [
                string,
                unknown,
              ],
          );
          if (values.length) {
            for (const [key] of values) {
              delete (element as unknown as Record<string, unknown>)[key];
            }
            kept.push([element, values]);
          }
        }
        if (element.shadowRoot) visit(element.shadowRoot);
      }
    };
    visit(document);
    try {
      define();
    } finally {
      for (const [element, values] of kept) {
        for (const [key, value] of values) {
          (element as unknown as Record<string, unknown>)[key] = value;
        }
      }
    }
  }

  /**
   * Defines one lazy tag. A definition that throws (a class already defined under another name)
   * marks the tag failed, so the other tags of the step are still defined and `whenDefined` stops
   * waiting for it.
   */
  private define(tagName: string, ElementClass: unknown) {
    // Two loads in progress may both reach a tag; the first one's failure stands.
    if (this._failed.has(tagName)) return;
    try {
      LoaderUtils.registerComponent(tagName, ElementClass);
    } catch (error) {
      this._failed.add(tagName);
      console.error(`Unable to define <${tagName}>`, error);
    }
  }

  /** Imports a lazy tag's module once and returns its element class, or undefined on failure. */
  private importClass(tagName: string): Promise<unknown> {
    const started = this._imports.get(tagName);
    if (started) return started;
    const config = this._loaderConfig.components?.[tagName];
    const importPath = config?.importPath;
    const loading = (async () => {
      if (!importPath) return undefined;
      try {
        const module = await import(importPath);
        // Runtime definition: the module's element class, by the export the table names. Without
        // one, pick the export that is a custom element class, since a module may also export
        // helpers (such as a list of defaults).
        const ElementClass =
          (config?.exportName ? module[config.exportName] : undefined) ||
          module.default ||
          Object.values(module).find(
            value =>
              typeof value === 'function' &&
              (value as { prototype: unknown }).prototype instanceof
                HTMLElement,
          ) ||
          module[Object.keys(module)[0]];
        if (typeof ElementClass !== 'function') {
          throw new Error('the module exports no element class');
        }
        return ElementClass;
      } catch (error) {
        this._failed.add(tagName);
        console.error(`Unable to load <${tagName}> from ${importPath}`, error);
        return undefined;
      }
    })();
    this._imports.set(tagName, loading);
    return loading;
  }
}
