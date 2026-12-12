/// <reference types="mocha" />
import { html } from 'lit';
import { fixtureSync, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { DiffViewer } from '../src/diff-viewer/index.js';
import {
  diffTexts,
  editScript,
  splitText,
  wordDiff,
} from '../src/diff-viewer/diff.js';

if (!customElements.get('wc-diff-viewer')) {
  customElements.define('wc-diff-viewer', DiffViewer);
}

async function mount(template: ReturnType<typeof html>) {
  const el = fixtureSync<DiffViewer>(template);
  await el.updateComplete;
  return el;
}

function types(oldText: string, newText: string) {
  return diffTexts(oldText, newText).lines.map(
    line => `${line.type[0]}:${line.text}`,
  );
}

describe('diff (algorithm)', () => {
  it('finds the shortest edit script', () => {
    const a = 'abcabba'.split('').map(c => c.charCodeAt(0));
    const b = 'cbabac'.split('').map(c => c.charCodeAt(0));
    const ops = editScript(a, b, 100);
    expect(ops?.filter(op => op !== 'equal').length).to.equal(5);
    expect(ops?.filter(op => op !== 'insert').length).to.equal(a.length);
    expect(ops?.filter(op => op !== 'delete').length).to.equal(b.length);
  });

  it('gives up above the edit limit', () => {
    expect(editScript([1, 2, 3], [4, 5, 6], 2)).to.equal(null);
  });

  it('handles empty sides', () => {
    expect(types('', '')).to.deep.equal([]);
    expect(types('', 'a\nb\n')).to.deep.equal(['a:a', 'a:b']);
    expect(types('a\nb', '')).to.deep.equal(['r:a', 'r:b']);
    const result = diffTexts('', 'x');
    expect(result.additions).to.equal(1);
    expect(result.deletions).to.equal(0);
  });

  it('reports no changes for identical texts', () => {
    const result = diffTexts('a\nb\nc\n', 'a\nb\nc\n');
    expect(result.additions + result.deletions).to.equal(0);
    expect(result.lines.map(l => l.type)).to.deep.equal([
      'equal',
      'equal',
      'equal',
    ]);
  });

  it('numbers lines on both sides and lists removed before added', () => {
    const { lines } = diffTexts('a\nb\nc\nd', 'a\nB\nc\nd\ne');
    expect(lines.map(l => [l.type, l.oldNumber, l.newNumber])).to.deep.equal([
      ['equal', 1, 1],
      ['removed', 2, undefined],
      ['added', undefined, 2],
      ['equal', 3, 3],
      ['equal', 4, 4],
      ['added', undefined, 5],
    ]);
  });

  it('marks a missing final newline when only one side has it', () => {
    const { lines } = diffTexts('a\nb', 'a\nb\n');
    expect(types('a\nb', 'a\nb\n')).to.deep.equal(['e:a', 'r:b', 'a:b']);
    expect(lines[1].noNewline).to.equal(true);
    expect(lines[2].noNewline).to.equal(undefined);
    expect(types('a\nb', 'a\nb')).to.deep.equal(['e:a', 'e:b']);
  });

  it('compares CRLF and LF lines as equal and notes the difference', () => {
    const result = diffTexts('a\r\nb\r\n', 'a\nb\n');
    expect(result.additions + result.deletions).to.equal(0);
    expect(result.lineEndings).to.deep.equal({ old: 'CRLF', new: 'LF' });
    expect(diffTexts('a\nb\n', 'a\nc\n').lineEndings).to.equal(null);
    expect(splitText('a\rb').lines).to.deep.equal(['a', 'b']);
  });

  it('marks changed words in paired lines', () => {
    const words = wordDiff('const port = 8080;', 'const port = 9090;');
    expect(words?.old.filter(s => s.changed).map(s => s.text)).to.deep.equal([
      '8080',
    ]);
    expect(words?.new.filter(s => s.changed).map(s => s.text)).to.deep.equal([
      '9090',
    ]);
    // Completely different lines are not word-marked.
    expect(wordDiff('alpha beta', 'gamma delta')).to.equal(null);
    const { lines } = diffTexts('port: 8080\n', 'port: 9090\n');
    expect(lines[0].segments).to.exist;
    expect(lines[1].segments?.map(s => s.text).join('')).to.equal('port: 9090');
  });

  it('stays fast on long files with few changes', () => {
    const big = Array.from({ length: 50000 }, (_, i) => `line ${i}`);
    const changed = big.slice();
    changed[100] = 'changed';
    changed[40000] = 'changed too';
    const start = performance.now();
    const result = diffTexts(big.join('\n'), changed.join('\n'));
    expect(performance.now() - start).to.be.below(1000);
    expect(result.additions).to.equal(2);
    expect(result.deletions).to.equal(2);
    expect(result.approximate).to.equal(false);
  });

  it('falls back to replace-all when the texts are too different', () => {
    const a = Array.from({ length: 3000 }, (_, i) => `a${i}`).join('\n');
    const b = Array.from({ length: 3000 }, (_, i) => `b${i}`).join('\n');
    const start = performance.now();
    const result = diffTexts(a, b);
    expect(performance.now() - start).to.be.below(2000);
    expect(result.approximate).to.equal(true);
    expect(result.deletions).to.equal(3000);
    expect(result.additions).to.equal(3000);
    expect(result.lines[0].type).to.equal('removed');
    expect(result.lines[3000].type).to.equal('added');
  });
});

describe('wc-diff-viewer', () => {
  const oldText = Array.from(
    { length: 30 },
    (_, i) => `const v${i + 1} = ${i + 1};`,
  ).join('\n');
  const newText = oldText.replace('const v15 = 15;', 'const v15 = 150;');

  /** The shadow root the library draws into. */
  const drawn = (el: DiffViewer) =>
    el.shadowRoot!.querySelector('diffs-container')?.shadowRoot as ShadowRoot;

  async function rendered(el: DiffViewer, selector = '[data-line]') {
    await waitUntil(
      () => drawn(el)?.querySelector(selector),
      'diff did not render',
      {
        timeout: 15000,
      },
    );
  }

  it('shows the file name and the counts of additions and deletions', async function header() {
    this.timeout(20000);
    const el = await mount(
      html`<wc-diff-viewer
        label="vars.ts"
        .oldValue=${oldText}
        .newValue=${newText}
      ></wc-diff-viewer>`,
    );
    await rendered(el, '[data-diffs-header]');
    expect(drawn(el).querySelector('[data-title]')?.textContent).to.equal(
      'vars.ts',
    );
    expect(
      drawn(el).querySelector('[data-additions-count]')?.textContent,
    ).to.equal('+1');
    expect(
      drawn(el).querySelector('[data-deletions-count]')?.textContent,
    ).to.equal('-1');
    expect(el.additions).to.equal(1);
    expect(el.deletions).to.equal(1);
  });

  it('folds unchanged lines beyond the context', async function folds() {
    this.timeout(20000);
    const el = await mount(
      html`<wc-diff-viewer
        context="1"
        .oldValue=${oldText}
        .newValue=${newText}
      ></wc-diff-viewer>`,
    );
    await rendered(el);
    // One changed pair and one line of context on each side, not all 30 lines.
    expect(drawn(el).querySelectorAll('[data-line]').length).to.be.lessThan(8);
  });

  it('colors the code with the Peacock syntax variables', async function colors() {
    this.timeout(20000);
    const el = await mount(
      html`<wc-diff-viewer
        label="vars.ts"
        .oldValue=${oldText}
        .newValue=${newText}
      ></wc-diff-viewer>`,
    );
    await rendered(el);
    const styles = [
      ...drawn(el).querySelectorAll<HTMLElement>('[data-line] span[style]'),
    ].map(span => span.getAttribute('style'));
    expect(
      styles.some(style => style?.includes('--code-highlighter-token-keyword')),
    ).to.be.true;
  });

  it('uses the language property when the label has no extension', async function language() {
    this.timeout(20000);
    const el = await mount(
      html`<wc-diff-viewer
        language="typescript"
        old-value="const a = 1;"
        new-value="const a = 2;"
      ></wc-diff-viewer>`,
    );
    await rendered(el);
    expect(drawn(el).querySelector('[data-line] span[style]')).to.exist;
  });

  it('switches between unified and split', async function split() {
    this.timeout(20000);
    const el = await mount(
      html`<wc-diff-viewer
        view="split"
        .oldValue=${oldText}
        .newValue=${newText}
      ></wc-diff-viewer>`,
    );
    await rendered(el);
    expect(drawn(el).querySelector('code[data-additions]')).to.exist;
    expect(drawn(el).querySelector('code[data-unified]')).to.not.exist;
    el.view = 'unified';
    await el.updateComplete;
    await waitUntil(
      () => drawn(el).querySelector('code[data-unified]'),
      'did not switch',
      { timeout: 15000 },
    );
  });

  it('draws annotations and fires line-click', async function annotations() {
    this.timeout(20000);
    const el = await mount(
      html`<wc-diff-viewer
        .oldValue=${oldText}
        .newValue=${newText}
        .annotations=${[
          { side: 'additions', lineNumber: 15, metadata: 'Why 150?' },
        ]}
        .renderAnnotation=${(annotation: { metadata?: unknown }) => {
          const note = document.createElement('div');
          note.className = 'note';
          note.textContent = String(annotation.metadata);
          return note;
        }}
      ></wc-diff-viewer>`,
    );
    await rendered(el);
    await waitUntil(
      () => el.shadowRoot!.querySelector('diffs-container .note'),
      'no annotation',
      { timeout: 15000 },
    );
    expect(
      el.shadowRoot!.querySelector('diffs-container .note')?.textContent,
    ).to.equal('Why 150?');
    setTimeout(() =>
      (drawn(el).querySelector('[data-line]') as HTMLElement).click(),
    );
    const event = await oneEvent(el, 'line-click');
    expect(event.detail.lineNumber).to.be.a('number');
  });

  it('draws only the rows in view when virtualized', async function virtualized() {
    this.timeout(30000);
    const big = Array.from({ length: 3000 }, (_, i) => `row ${i}`).join('\n');
    const changed = big.replace('row 1500', 'row changed');
    const el = await mount(
      html`<wc-diff-viewer
        virtualize
        context="3000"
        style="--diff-viewer-max-height: 300px"
        .oldValue=${big}
        .newValue=${changed}
      ></wc-diff-viewer>`,
    );
    await rendered(el);
    expect(drawn(el).querySelectorAll('[data-line]').length).to.be.lessThan(
      500,
    );
  });
});
