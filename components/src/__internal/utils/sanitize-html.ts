const BLOCKED_TAGS =
  'script,style,iframe,object,embed,link,meta,base,form,template';
const URL_ATTRIBUTES = ['href', 'src', 'xlink:href', 'action', 'formaction'];

type SanitizerElement = Element & { setHTML?: (html: string) => void };

/**
 * Turns an HTML string into a fragment that is safe to render: scripts, frames and other active
 * elements, event handler attributes and `javascript:` URLs are removed. It uses the browser's
 * Sanitizer API (`Element.setHTML()`) where it exists and falls back to removing those by hand.
 * Use it for markup that can come from data; pass templates where you control the markup.
 */
export function sanitizeHtml(markup: string): DocumentFragment {
  const container = document.createElement('div') as SanitizerElement;
  if (typeof container.setHTML === 'function') {
    container.setHTML(markup);
  } else {
    const doc = new DOMParser().parseFromString(
      `<body>${markup}</body>`,
      'text/html',
    );
    doc.body.querySelectorAll(BLOCKED_TAGS).forEach(el => el.remove());
    doc.body.querySelectorAll('*').forEach(el => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const unsafeUrl =
          URL_ATTRIBUTES.includes(name) &&
          /^(javascript:|data:text\/html)/i.test(attr.value.replace(/\s/g, ''));
        if (name.startsWith('on') || unsafeUrl) el.removeAttribute(attr.name);
      }
    });
    container.append(...Array.from(doc.body.childNodes));
  }
  const fragment = document.createDocumentFragment();
  fragment.append(...Array.from(container.childNodes));
  return fragment;
}
