/**
 * The page's origin, or `null` when it is opaque: a sandboxed iframe without `allow-same-origin`,
 * a `data:` page. `location.origin` still reads the URL's origin there, so it cannot tell.
 */
export function pageOrigin(): string | null {
  const origin = window.origin ?? window.location.origin;
  return origin === 'null' ? null : origin;
}

/**
 * Whether `url` is on the page's own origin. Never true in an opaque origin, where every request,
 * even one to the URL's own host, is cross-origin and needs CORS.
 */
export function isSameOrigin(url: string | URL): boolean {
  const origin = pageOrigin();
  return origin !== null && new URL(url, document.baseURI).origin === origin;
}

/**
 * Opens a Cache API cache, or returns `null` without a warning where there is none: an opaque
 * origin (where `caches` throws), an insecure context (where it is missing), or storage the
 * browser blocks. The cache only saves requests; everything works without it.
 */
async function openCache(name: string): Promise<Cache | null> {
  if (pageOrigin() === null) return null;
  try {
    if (typeof caches === 'undefined') return null;
    return await caches.open(name);
  } catch {
    return null;
  }
}

export async function createCacheFetch(name: string) {
  const cache = await openCache(name);
  // This map tracks requests currently being processed
  const inFlightRequests = new Map<string, Promise<string>>();

  return async (url: string): Promise<string> => {
    const pending = inFlightRequests.get(url);
    if (pending) return pending;

    const fetchPromise = (async () => {
      const request = new Request(url);
      const urlObj = new URL(request.url);
      // The Cache API only stores http(s) requests: `put` rejects data: and blob: URLs.
      const cacheable =
        urlObj.protocol === 'http:' || urlObj.protocol === 'https:';

      if (cache && cacheable) {
        const cachedResponse = await cache.match(request);
        if (cachedResponse) {
          return cachedResponse.text();
        }
      }

      // Same origin: a plain request with the page's cookies. Anything else, including every
      // request from an opaque origin, is a CORS request; a no-cors one would read an empty body.
      const sameOrigin = isSameOrigin(urlObj);

      const response = await fetch(request.url, {
        method: 'GET',
        mode: sameOrigin ? 'no-cors' : 'cors',
        credentials: sameOrigin ? 'same-origin' : 'omit',
      });

      if (response.status === 404) {
        console.error(`[Fetch Error] Resource not found (404): ${url}`);
        return '';
      }

      const result = await response.text();

      if (cache && cacheable && response.status === 200) {
        await cache.put(
          request,
          new Response(result, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
          }),
        );
      }

      return result;
    })();

    inFlightRequests.set(url, fetchPromise);

    try {
      return await fetchPromise;
    } finally {
      inFlightRequests.delete(url);
    }
  };
}
