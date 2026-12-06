/**
 * The elements Tab reaches inside `root`, in the order a person tabs through them: the flat tree,
 * so slotted content counts where its slot is and shadow roots are walked into. Inert, hidden and
 * disabled elements are left out, and so are hosts that delegate focus to their shadow root.
 * Positive `tabindex` values are not reordered; Peacock does not use them.
 */
export function tabbableElements(root: Element): HTMLElement[] {
  const result: HTMLElement[] = [];

  const isTabbable = (element: Element): element is HTMLElement => {
    if (!(element instanceof HTMLElement)) return false;
    if (element.tabIndex < 0) return false;
    if (element.shadowRoot?.delegatesFocus) return false;
    if ((element as HTMLElement & { disabled?: boolean }).disabled)
      return false;
    return element.checkVisibility({
      checkVisibilityCSS: true,
      visibilityProperty: true,
    } as Parameters<Element['checkVisibility']>[0]);
  };

  const visit = (element: Element) => {
    if (element instanceof HTMLElement && (element.inert || element.hidden)) {
      return;
    }
    if (isTabbable(element)) result.push(element);
    if (element instanceof HTMLSlotElement) {
      const assigned = element.assignedElements({ flatten: true });
      (assigned.length ? assigned : Array.from(element.children)).forEach(
        visit,
      );
      return;
    }
    const children = element.shadowRoot
      ? element.shadowRoot.children
      : element.children;
    Array.from(children).forEach(visit);
  };

  visit(root);
  return result;
}
