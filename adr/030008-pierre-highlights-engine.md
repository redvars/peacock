# ADR-030008: `@pierre/highlights` as the syntax highlighting engine

- **Status:** Accepted
- **Date:** 2026-12-12
- **Packages:** `@redvars/peacock` (`wc-code-highlighter`, and through it `wc-code-group`, `wc-markdown` and the docs site)
- **Links:** `components/src/code-highlighter/highlighter-theme.ts`, `components/src/code-highlighter/token-colors.ts`, <https://diffs.com/highlights>

## Context

`wc-code-highlighter` tokenized code with Shiki: the Oniguruma TextMate engine, a grammar download per language and a CSS-variables theme. It works, but every language is a separate async chunk, large files are slow, and the grammars use a lot of memory.

`@pierre/highlights` (0.7, Apache-2.0, from The Pierre Computer Co.) is a highlighter written in WebAssembly Text. Its lexers for about 190 languages are compiled into one small Wasm module (about 400 KB, inlined in the package as base64), with no grammar downloads. Its API is Shiki-shaped (`codeToTokens`, `codeToHtml`) and it has streaming and incremental tokenizers. Its theme model supports a palette of CSS variables with fallbacks, which is what Peacock's token colors already are. The vendor claims large speed and memory gains over Shiki; we did not verify the claim, and it is a 0.x release.

## Decision

Replace Shiki with `@pierre/highlights` in `wc-code-highlighter`, and remove the `shiki` dependency.

- **Same public colors.** A palette theme (`highlighter-theme.ts`) maps each syntax scope to one of the existing `--code-highlighter-token-*` variables, each falling back to a Peacock color role. Nothing that sets those variables changes, and light, dark and custom themes follow the color roles.
- **Lazy load.** The engine is imported on first use, as Shiki was, so a page without code does not load it.
- **Languages.** `language` is a plain string: any name or alias the engine knows (checked with `isSupportedLanguage`), or `text`. An unknown language shows plain lines, as before.
- **Editable.** `wc-code-highlighter` has an `editable` mode: a transparent textarea over the colored lines, re-tokenized on every input. `wc-diff-viewer` takes a `language` and colors both sides with the same engine.
- **Not changed.** `wc-code-editor` stays on Monaco, which has its own tokenizer and the editor features (completion, diagnostics) a highlighter does not.

## Alternatives

- **Keep Shiki.** Most mature grammars, but slower and heavier, and a chunk per language.
- **Support both behind an option.** Two engines, two themes and two sets of tests for an app with no outside users. Not worth it; Shiki stays one `git revert` away.
- **Adopt `@pierre/diffs` for diff views.** Considered separately. It is a React-first library of about 12 MB unpacked; `wc-diff-viewer` will get highlighting from the same engine instead.

## Consequences

- Colors can differ slightly from Shiki's for some languages, because the engine's scopes are coarser than TextMate's.
- `CodeHighlighterLanguage` is now `string`, not Shiki's `BundledLanguage` union.
- A 0.x dependency: pin updates deliberately and re-run the code highlighter tests.
