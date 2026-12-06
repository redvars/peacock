/// <reference types="mocha" />
import { expect } from '@open-wc/testing';

/**
 * The built loaders (`npm run build` writes them to dist/) in a sandboxed iframe without
 * `allow-same-origin`, whose origin is opaque, as an application page's frame is. The tests skip
 * when dist/ holds no build.
 */

/** What the page in the frame reports. */
interface FrameReport {
  error?: string;
  origin?: string;
  undefinedTags?: string[];
  modules?: number;
  iconDrawn?: boolean;
  warnings?: string[];
}

/** The page: a button, a chip, an input, a select, a checkbox and a modal. */
const PAGE = `
  <wc-button>Save</wc-button>
  <wc-chip label="Work"></wc-chip>
  <wc-input label="Name"></wc-input>
  <wc-select label="Fruit">
    <wc-option value="apple">Apple</wc-option>
    <wc-option value="banana">Banana</wc-option>
  </wc-select>
  <wc-checkbox label="Done"></wc-checkbox>
  <wc-modal heading="Edit"><p>Body</p></wc-modal>
`;

/** Loads `loader` in the page in a sandboxed frame and resolves with what the page reports. */
function inSandbox(loader: string): Promise<FrameReport> {
  const script = `
    performance.setResourceTimingBufferSize(5000);
    const warnings = [];
    const warn = console.warn;
    console.warn = (...args) => { warnings.push(args.join(' ')); warn(...args); };
    try {
      const { whenDefined } = await import(${JSON.stringify(loader)});
      await whenDefined();
      // Peacock tags still undefined anywhere, shadow roots included.
      const undefinedTags = new Set();
      const visit = root => {
        for (const element of root.querySelectorAll('*')) {
          const tag = element.localName;
          if (tag.startsWith('wc-') && !customElements.get(tag)) undefinedTags.add(tag);
          if (element.shadowRoot) visit(element.shadowRoot);
        }
      };
      visit(document);
      // The select's arrow, an icon Peacock fetches from its own host.
      const select = document.querySelector('wc-select');
      await select.updateComplete;
      const icon = select.shadowRoot.querySelector('wc-icon');
      let iconDrawn = false;
      for (let tries = 0; tries < 100 && !iconDrawn; tries += 1) {
        await new Promise(resolve => setTimeout(resolve, 50));
        iconDrawn = !!icon?.shadowRoot?.querySelector('svg');
      }
      // Every script the frame fetched, the loader included.
      const modules = performance
        .getEntriesByType('resource')
        .filter(entry => new URL(entry.name).pathname.endsWith('.js'))
        .length;
      parent.postMessage({
        origin: self.origin,
        undefinedTags: [...undefinedTags],
        modules,
        iconDrawn,
        warnings,
      }, '*');
    } catch (error) {
      parent.postMessage({ error: String(error && error.stack || error), warnings }, '*');
    }
  `;
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.sandbox.add('allow-scripts');
    const timer = setTimeout(() => {
      frame.remove();
      reject(new Error('the sandboxed frame did not answer'));
    }, 50000);
    window.addEventListener('message', function onMessage(event) {
      if (event.source !== frame.contentWindow) return;
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      frame.remove();
      resolve(event.data as FrameReport);
    });
    frame.src = URL.createObjectURL(
      new Blob([`${PAGE}<script type="module">${script}</script>`], {
        type: 'text/html',
      }),
    );
    document.body.append(frame);
  });
}

describe('Built loaders in a sandboxed frame', function () {
  this.timeout(60000);

  const dist = (file: string) =>
    new URL(`/dist/${file}`, window.location.href).href;

  before(async function () {
    const built = await fetch(dist('loader-lazy-full.js'), { method: 'HEAD' });
    if (!built.ok) this.skip();
  });

  let lazy: FrameReport;

  it('loader-lazy-full.js defines every tag of the page, with the tags they render, and draws icons', async () => {
    lazy = await inSandbox(dist('loader-lazy-full.js'));
    expect(lazy.error).to.equal(undefined);
    expect(lazy.origin).to.equal('null');
    expect(lazy.undefinedTags).to.deep.equal([]);
    expect(lazy.iconDrawn, 'the select arrow icon drew').to.be.true;
    expect(lazy.warnings).to.deep.equal([]);
  });

  it('loads far fewer modules than loader-full.js', async () => {
    const full = await inSandbox(dist('loader-full.js'));
    expect(full.error).to.equal(undefined);
    expect(full.undefinedTags).to.deep.equal([]);
    expect(full.iconDrawn, 'the select arrow icon drew').to.be.true;
    // eslint-disable-next-line no-console
    console.log(
      `Modules for a button, chip, input, select, checkbox and modal: loader-lazy-full.js ${lazy.modules}, loader-full.js ${full.modules}`,
    );
    expect(lazy.modules as number).to.be.below((full.modules as number) / 2);
  });
});
