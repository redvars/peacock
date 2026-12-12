import { executeServerCommand } from '@web/test-runner-commands';

export interface AXNode {
  role: string;
  name?: string;
  invalid?: boolean | string;
  orientation?: string;
  children?: AXNode[];
}

/**
 * Every node in the page's accessibility tree, in document order. The tree is what a screen reader
 * sees, so it includes roles and states set through `ElementInternals`, which have no attribute.
 */
export async function axNodes(): Promise<AXNode[]> {
  const root = (await executeServerCommand('ax-tree', {})) as AXNode | null;
  const found: AXNode[] = [];
  const walk = (node: AXNode) => {
    found.push(node);
    node.children?.forEach(walk);
  };
  if (root) walk(root);
  return found;
}

/** The nodes with this role. */
export async function axByRole(role: string): Promise<AXNode[]> {
  return (await axNodes()).filter(node => node.role === role);
}
