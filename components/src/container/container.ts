import { LitElement, html } from 'lit';
import { property } from 'lit/decorators.js';
import styles from './container.scss';

type ContainerSize = 'max' | 'xl' | 'lg' | 'md' | 'sm' | 'full';

/**
 * @label Container
 * @tag wc-container
 * @rawTag container
 * @summary A centred block that caps the width of page content at a breakpoint size and gives it side gutters.
 *
 * @overview
 * <p><code>size</code> sets the maximum width: <code>sm</code>, <code>md</code>, <code>lg</code>,
 * <code>xl</code> or <code>max</code>, from the matching <code>--container-*</code> tokens, or
 * <code>full</code> (the default) for no maximum. <code>--container-max-width</code> overrides the
 * width for any size.</p>
 * <p>The content is centred and kept off the edges by a side gutter that grows with the width of the
 * container (16px, then 24px from 672px, then 32px from 1312px; measured with a container query,
 * not the viewport). Set <code>--container-gutter</code> to use one gutter at every width, or add
 * <code>flush</code> to remove it. The gutter sits at the sides only; add vertical space with the
 * content or with <code>wc-stack</code>.</p>
 * <p>It is layout only, with no behaviour, events or semantics.</p>
 * @cssprop --container-max-width - Controls the maximum width of the container.
 * @cssprop --container-gutter - Controls the space at the start and end of the content, at every width.
 * @csspart container - The centred box that carries the maximum width and the gutter.
 * @tags layout
 *
 * @example
 * ```html
 * <wc-container size="md">Content</wc-container>
 * ```
 */
export class Container extends LitElement {
  static styles = [styles];

  /**
   * Max-width breakpoint of the container.
   * Possible values are `"max"`, `"xl"`, `"lg"`, `"md"`, `"sm"`, `"full"`. Defaults to `"full"`.
   */
  @property({ type: String, reflect: true })
  size: ContainerSize = 'full';

  /** Removes the side gutter, so the content runs to the edges of the container. */
  @property({ type: Boolean, reflect: true })
  flush = false;

  render() {
    return html`<div class="container" part="container"><slot></slot></div>`;
  }
}
