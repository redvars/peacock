/// <reference types="mocha" />
import { expect } from '@open-wc/testing';
import {
  createCacheFetch,
  isSameOrigin,
  pageOrigin,
} from '../src/__internal/utils/cache-fetch.js';

/**
 * Runs `script` as a module in a sandboxed iframe without `allow-same-origin`, whose origin is
 * opaque ("null"), as an application page's frame is, and resolves with what it posts back. The
 * page comes from a URL (a blob of this origin), so `location.origin` still reads this origin while
 * `self.origin` is "null": the case where deciding same-origin from `location` went wrong.
 */
function inSandbox(script: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.sandbox.add('allow-scripts');
    const timer = setTimeout(() => {
      frame.remove();
      reject(new Error('the sandboxed frame did not answer'));
    }, 8000);
    window.addEventListener('message', function onMessage(event) {
      if (event.source !== frame.contentWindow) return;
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      frame.remove();
      resolve(event.data);
    });
    frame.src = URL.createObjectURL(
      new Blob([`<script type="module">${script}</script>`], {
        type: 'text/html',
      }),
    );
    document.body.append(frame);
  });
}

describe('cache fetch', () => {
  const realFetch = window.fetch;
  type FetchInit = Parameters<typeof fetch>[1];
  let calls: { url: string; init?: FetchInit }[] = [];

  beforeEach(() => {
    calls = [];
    window.fetch = async (
      input: Parameters<typeof fetch>[0],
      init?: FetchInit,
    ) => {
      calls.push({ url: String(input), init });
      return new Response('<svg></svg>', { status: 200 });
    };
  });

  afterEach(() => {
    window.fetch = realFetch;
  });

  it('knows the page origin and what is on it', () => {
    expect(pageOrigin()).to.equal(window.location.origin);
    expect(isSameOrigin('/icons/home.svg')).to.be.true;
    expect(isSameOrigin('https://cdn.jsdelivr.net/npm/x.svg')).to.be.false;
    expect(isSameOrigin('data:image/svg+xml,<svg></svg>')).to.be.false;
  });

  it('fetches cross-origin URLs as CORS requests without credentials', async () => {
    const fetchSvg = await createCacheFetch(`test-${Math.random()}`);
    await fetchSvg(`https://cdn.example.test/${Math.random()}.svg`);
    expect(calls[0].init?.mode).to.equal('cors');
    expect(calls[0].init?.credentials).to.equal('omit');
  });

  it('fetches same-origin URLs with the page credentials', async () => {
    const fetchSvg = await createCacheFetch(`test-${Math.random()}`);
    await fetchSvg(`/icons/${Math.random()}.svg`);
    expect(calls[0].init?.credentials).to.equal('same-origin');
  });

  it('reads icons in an opaque-origin sandboxed frame, with no Cache API warning', async () => {
    window.fetch = realFetch;
    const moduleUrl = new URL(
      '../src/__internal/utils/cache-fetch.js',
      import.meta.url,
    ).href;
    // Any file the test server serves stands in for an icon on Peacock's host.
    const iconUrl = new URL('/package.json', window.location.href).href;
    const result = (await inSandbox(`
      const warnings = [];
      console.warn = (...args) => warnings.push(args.join(' '));
      try {
        const { createCacheFetch, pageOrigin, isSameOrigin } = await import(${JSON.stringify(moduleUrl)});
        const fetchIcon = await createCacheFetch('svg-cache');
        const body = await fetchIcon(${JSON.stringify(iconUrl)});
        parent.postMessage({
          origin: self.origin,
          locationOrigin: location.origin,
          pageOrigin: pageOrigin(),
          sameOrigin: isSameOrigin(${JSON.stringify(iconUrl)}),
          length: body.length,
          warnings,
        }, '*');
      } catch (error) {
        parent.postMessage({ error: String(error), warnings }, '*');
      }
    `)) as Record<string, unknown>;

    expect(result.error).to.equal(undefined);
    expect(result.origin).to.equal('null');
    expect(result.locationOrigin).to.equal(window.location.origin);
    expect(result.pageOrigin).to.equal(null);
    expect(result.sameOrigin).to.equal(false);
    expect(result.length as number).to.be.above(0);
    expect(result.warnings).to.deep.equal([]);
  });
});
