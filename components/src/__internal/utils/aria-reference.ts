/**
 * ARIA ID references (`aria-controls="menu"`) only resolve inside one shadow root, so a control
 * rendered in a component's shadow root cannot point at an element that lives next to the host.
 * Element references (`ariaControlsElements`, `ariaActiveDescendantElement`, ...) are not scoped
 * that way. These helpers set the element reference where the browser supports it and fall back
 * to the ID attribute, which still works when both elements share a root.
 */

type ListReference = 'ariaControlsElements' | 'ariaOwnsElements';
type SingleReference = 'ariaActiveDescendantElement';

type WithReferences = Element & {
  [Key in ListReference]?: Element[] | null;
} & { [Key in SingleReference]?: Element | null };

const ATTRIBUTES: Record<ListReference | SingleReference, string> = {
  ariaControlsElements: 'aria-controls',
  ariaOwnsElements: 'aria-owns',
  ariaActiveDescendantElement: 'aria-activedescendant',
};

/** Finds an element by id in the tree that holds `from`, as an ID reference would. */
export function resolveReference(
  from: Element,
  id: string | null | undefined,
): Element | null {
  if (!id) return null;
  const root = from.getRootNode() as Document | ShadowRoot;
  return root.getElementById?.(id) ?? null;
}

/**
 * Points `source` at `target` with an element reference, across shadow roots. Pass `null` to
 * clear it. Without browser support, falls back to the target's `id`.
 */
export function setAriaReference(
  source: Element,
  property: ListReference | SingleReference,
  target: Element | null,
): void {
  const el = source as WithReferences;
  if (property in el) {
    if (property === 'ariaActiveDescendantElement') {
      el.ariaActiveDescendantElement = target;
    } else {
      el[property] = target ? [target] : null;
    }
    // The attribute would shadow nothing but could point at the wrong element; drop it.
    source.removeAttribute(ATTRIBUTES[property]);
    return;
  }
  if (target?.id) source.setAttribute(ATTRIBUTES[property], target.id);
  else source.removeAttribute(ATTRIBUTES[property]);
}
