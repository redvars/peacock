import { html, LitElement, type PropertyValues } from 'lit';
import { property, query } from 'lit/decorators.js';
import type {
  DiffLineAnnotation,
  FileContents,
  FileDiff,
  FileDiffMetadata,
  Virtualizer,
} from '@pierre/diffs';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import type { PeacockStrings } from '@/__internal/i18n/strings.js';
import { once } from '@/code-highlighter/tokenize.js';
import { tokenColor, TOKEN_DEFAULTS } from '@/code-highlighter/token-colors.js';
import styles from './diff-viewer.scss';

/** How a diff viewer lays out the two texts. */
export type DiffViewerView = 'unified' | 'split';

/** A note or comment attached to a line of the old or the new text. */
export interface DiffViewerAnnotation<T = unknown> {
  /** `deletions` is the old text, `additions` the new text. */
  side: 'deletions' | 'additions';
  /** 1-based line number on that side. */
  lineNumber: number;
  /** Anything your `renderAnnotation` needs, such as the comment's author and text. */
  metadata?: T;
}

/** Detail of the `line-click` event. */
export interface DiffViewerLineClickDetail {
  side: 'deletions' | 'additions';
  lineNumber: number;
}

const loadDiffs = once(() => import('@pierre/diffs'));

/** The registered name of the Peacock syntax theme (a CSS-variables theme). */
const THEME = 'peacock';

/**
 * Registers the Peacock theme once: every syntax color is a `--diffs-token-*` variable that the
 * host maps to the code highlighter's variables (see diff-viewer.scss), so the diff and
 * `wc-code-highlighter` share one palette that follows light, dark and custom themes.
 */
const registerTheme = once(async () => {
  const { registerCustomCSSVariableTheme } = await loadDiffs();
  const defaults = Object.fromEntries(
    Object.keys(TOKEN_DEFAULTS).map(name => [name, tokenColor(name)]),
  );
  registerCustomCSSVariableTheme(THEME, defaults, true);
});

/**
 * @label Diff Viewer
 * @tag wc-diff-viewer
 * @rawTag diff-viewer
 *
 * @summary Shows what changed between two texts, with syntax colors, split or unified layout, line comments and virtualization for large diffs.
 * @overview
 * <p>The viewer compares <code>old-value</code> and <code>new-value</code> and shows the changes
 * with <a href="https://diffs.com">@pierre/diffs</a>: a header with the file name and a count
 * of additions and deletions, line numbers, changed words marked inside changed lines, and
 * unchanged lines far from a change folded into a separator that expands on click.</p>
 * <p><code>view="unified"</code> (the default) lists removed lines before the added lines that
 * replace them; <code>view="split"</code> puts the old text on the left and the new text on the
 * right. <code>wrap</code> wraps long lines instead of scrolling. <code>context</code> sets how
 * many unchanged lines show around each change.</p>
 * <p>Set <code>language</code> (such as <code>typescript</code> or <code>yaml</code>), or give a
 * <code>label</code> with a file extension, to color the code with the same syntax colors as
 * <code>wc-code-highlighter</code>, which follow the light and dark theme.</p>
 * <p><code>annotations</code> attach your own content to a line, such as a review comment:
 * give each a <code>side</code>, a <code>lineNumber</code> and any <code>metadata</code>, and
 * return an element for it from the <code>renderAnnotation</code> function. A click on a line
 * fires <code>line-click</code>, so you can start a comment there.</p>
 * <p>For diffs of thousands of lines set <code>virtualize</code> and a height with
 * <code>--diff-viewer-max-height</code>: only the visible rows are drawn.</p>
 * <p>The diff is drawn by a library in its own shadow root; style it with the custom properties
 * below. The library loads on first use.</p>
 *
 * @cssprop --diff-viewer-background - Block background. Defaults to `--color-surface-container-low`.
 * @cssprop --diff-viewer-border-color - Block border color. Defaults to `--color-outline-variant`.
 * @cssprop --diff-viewer-shape - Block corner radius. Defaults to `--shape-corner-medium`.
 * @cssprop --diff-viewer-foreground - Text color. Defaults to `--color-on-surface`.
 * @cssprop --diff-viewer-max-height - Caps the height of the diff; it scrolls beyond. Required for `virtualize`. Defaults to `none`.
 * @cssprop --diff-viewer-added-color - Hue of added lines and words. Defaults to `--color-success`.
 * @cssprop --diff-viewer-removed-color - Hue of removed lines and words. Defaults to `--color-error`.
 * @cssprop --diff-viewer-modified-color - Hue of selections and the line gutter button. Defaults to `--color-primary`.
 *
 * @csspart container - The outer block.
 * @csspart content - The scrollable area holding the diff.
 *
 * @fires {CustomEvent<DiffViewerLineClickDetail>} line-click - Dispatched when a line is clicked.
 *
 * @example
 * ```html
 * <wc-diff-viewer
 *   label="config.yaml"
 *   old-value="port: 8080&#10;host: localhost&#10;"
 *   new-value="port: 9090&#10;host: localhost&#10;debug: true&#10;"
 * ></wc-diff-viewer>
 * ```
 *
 * @example
 * ```html
 * <wc-diff-viewer view="split" context="1" language="text" old-value="a&#10;b&#10;c" new-value="a&#10;B&#10;c"></wc-diff-viewer>
 * ```
 *
 * @tags display
 */
export class DiffViewer extends LitElement {
  // ── Static ────────────────────────────────────────────────────────────────

  static styles = [styles];

  // ── Properties ────────────────────────────────────────────────────────────

  /** The text before the change. */
  @property({ attribute: 'old-value', type: String })
  oldValue: string = '';

  /** The text after the change. */
  @property({ attribute: 'new-value', type: String })
  newValue: string = '';

  /** `unified` lists both sides in one column; `split` shows them side by side. */
  @property({ type: String, reflect: true })
  view: DiffViewerView = 'unified';

  /** Unchanged lines shown around each change; the rest fold into separators. */
  @property({ type: Number })
  context: number = 3;

  /** Title shown in the header, such as a file name; its extension also picks the language. */
  @property({ type: String })
  label: string = '';

  /**
   * Language of the texts, such as `typescript`, `yaml` or `json`, for syntax colors. When empty
   * it comes from the extension of `label`; with neither, the text is plain.
   */
  @property({ type: String })
  language: string = '';

  /** Wraps long lines instead of scrolling horizontally. */
  @property({ type: Boolean, reflect: true })
  wrap: boolean = false;

  /** Draws only the rows in view. Set `--diff-viewer-max-height` so the diff has a scroll box. */
  @property({ type: Boolean })
  virtualize: boolean = false;

  /** Notes or comments on lines. Each is drawn by `renderAnnotation`. */
  @property({ attribute: false })
  annotations: DiffViewerAnnotation[] = [];

  /**
   * Returns the element for an annotation. Without it an annotation shows its `metadata` as text.
   * Return `undefined` to draw nothing for one.
   */
  @property({ attribute: false })
  renderAnnotation?: (
    annotation: DiffViewerAnnotation,
  ) => HTMLElement | undefined;

  /** Overrides Peacock's strings for this instance only. */
  @property({ attribute: false }) strings?: Partial<PeacockStrings>;

  // ── Queries ───────────────────────────────────────────────────────────────

  @query('diffs-container') private __container?: HTMLElement;

  @query('.content') private __content?: HTMLElement;

  // ── Private fields ────────────────────────────────────────────────────────

  private readonly __i18n = new I18nController(this);

  private __instance?: FileDiff<DiffViewerAnnotation>;

  private __virtualizer?: Virtualizer;

  /** Whether the current instance is virtualized, to rebuild it when `virtualize` flips. */
  private __virtualized = false;

  /** Increments per render so a stale async render is dropped. */
  private __run = 0;

  private __diff?: FileDiffMetadata;

  // ── Public methods ────────────────────────────────────────────────────────

  /** Number of added lines. Available once the diff has rendered. */
  get additions(): number {
    return (this.__diff?.hunks ?? []).reduce(
      (sum, hunk) => sum + hunk.additionLines,
      0,
    );
  }

  /** Number of removed lines. Available once the diff has rendered. */
  get deletions(): number {
    return (this.__diff?.hunks ?? []).reduce(
      (sum, hunk) => sum + hunk.deletionLines,
      0,
    );
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  disconnectedCallback() {
    this.__cleanUp();
    super.disconnectedCallback();
  }

  protected updated(changed: PropertyValues<this>) {
    if (changed.size > 0) this.__render();
  }

  // ── Private methods ───────────────────────────────────────────────────────

  private __cleanUp() {
    this.__run += 1;
    this.__instance?.cleanUp();
    this.__instance = undefined;
    this.__virtualizer?.cleanUp();
    this.__virtualizer = undefined;
  }

  /** The file names the library infers the language from. */
  private __name(): string {
    return this.label || (this.language ? `file.${this.language}` : 'file.txt');
  }

  private __file(contents: string): FileContents {
    const file: FileContents = {
      name: this.__name(),
      contents: contents ?? '',
    };
    if (this.language) file.lang = this.language as FileContents['lang'];
    return file;
  }

  private __annotations(): DiffLineAnnotation<DiffViewerAnnotation>[] {
    return (this.annotations ?? []).map(annotation => ({
      side: annotation.side,
      lineNumber: annotation.lineNumber,
      metadata: annotation,
    }));
  }

  private __renderAnnotation(
    line: DiffLineAnnotation<DiffViewerAnnotation>,
  ): HTMLElement | undefined {
    const annotation = line.metadata;
    if (this.renderAnnotation) return this.renderAnnotation(annotation);
    if (annotation.metadata === undefined) return undefined;
    const element = document.createElement('div');
    element.textContent = String(annotation.metadata);
    element.style.cssText =
      'padding: 0.5rem 1rem; font: inherit; white-space: normal;';
    return element;
  }

  private __options() {
    return {
      theme: THEME,
      themeType: 'system' as const,
      preferredHighlighter: 'highlights' as const,
      diffStyle:
        this.view === 'split' ? ('split' as const) : ('unified' as const),
      overflow: this.wrap ? ('wrap' as const) : ('scroll' as const),
      disableFileHeader: !this.label,
      hunkSeparators: 'line-info' as const,
      // +/- markers in the gutter, so a change never relies on color alone.
      diffIndicators: 'classic' as const,
      lineDiffType: 'word-alt' as const,
      renderAnnotation: (line: DiffLineAnnotation<DiffViewerAnnotation>) =>
        this.__renderAnnotation(line),
      onLineClick: (props: { lineNumber: number; annotationSide?: string }) => {
        this.dispatchEvent(
          new CustomEvent<DiffViewerLineClickDetail>('line-click', {
            detail: {
              side:
                props.annotationSide === 'deletions'
                  ? 'deletions'
                  : 'additions',
              lineNumber: props.lineNumber,
            },
            bubbles: true,
            composed: true,
          }),
        );
      },
    };
  }

  /** Draws the diff with the library, creating or reusing its instance. */
  private async __render() {
    this.__run += 1;
    const run = this.__run;
    const diffs = await loadDiffs();
    await registerTheme();
    if (run !== this.__run || !this.isConnected) return;
    const container = this.__container;
    if (!container) return;

    const context = Number.isNaN(this.context) ? 3 : Math.max(0, this.context);
    const oldFile = this.__file(this.oldValue);
    const newFile = this.__file(this.newValue);
    const fileDiff = diffs.parseDiffFromFile(oldFile, newFile, { context });
    this.__diff = fileDiff;

    // The virtualizer and the instance type differ per mode, so a flip builds a new one.
    if (this.__instance && this.__virtualized !== this.virtualize) {
      this.__instance.cleanUp();
      this.__instance = undefined;
      this.__virtualizer?.cleanUp();
      this.__virtualizer = undefined;
    }
    if (!this.__instance) {
      if (this.virtualize && this.__content) {
        this.__virtualizer = new diffs.Virtualizer();
        this.__virtualizer.setup(this.__content, container);
        this.__instance = new diffs.VirtualizedFileDiff(
          this.__options(),
          this.__virtualizer,
        );
      } else {
        this.__instance = new diffs.FileDiff(this.__options());
      }
      this.__virtualized = this.virtualize;
    } else {
      this.__instance.setOptions(this.__options());
    }
    this.__instance.render({
      fileDiff,
      fileContainer: container,
      lineAnnotations: this.__annotations(),
      forceRender: true,
    });
    this.requestUpdate();
  }

  // ── Render ────────────────────────────────────────────────────────────────

  render() {
    return html`
      <div class="code-block" part="container">
        <div
          class="content"
          part="content"
          dir="ltr"
          role="region"
          tabindex="0"
          aria-label=${this.label || this.__i18n.t('diffViewer')}
        >
          <diffs-container></diffs-container>
        </div>
      </div>
    `;
  }
}
