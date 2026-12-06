// Finds the Peacock tags a component renders by scanning its source and the local modules it
// imports. The framework bindings use it to define those tags with the component
// (framework-gen/model.mjs), and gen-components.mjs to write them into the component table, so
// loader-lazy.js loads them with the component.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** Local modules a source file imports, resolved to `.ts` files under `srcDir`. */
function localImports(code, file, srcDir) {
  const result = [];
  for (const [, spec] of code.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)) {
    let target;
    if (spec.startsWith('@/')) target = path.join(srcDir, spec.slice(2));
    else if (spec.startsWith('.')) target = path.join(path.dirname(file), spec);
    else continue;
    target = target.replace(/\.js$/, '.ts');
    if (!target.endsWith('.ts')) target += '.ts';
    if (existsSync(target)) result.push(target);
  }
  return result;
}

/** Drops JSDoc and `//` comment lines, where tags appear in examples, not templates. */
function withoutCommentLines(code) {
  return code
    .split(/\r?\n/)
    .filter(line => !/^\s*(\*|\/\*\*|\/\/)/.test(line))
    .join('\n');
}

/**
 * Every `<wc-*>` tag the file and the local modules it imports render, transitively.
 *
 * By default comments are scanned too: stripping them with a regex can swallow code (a `/*`
 * inside a string), and a tag named in a comment only costs one extra registration. With
 * `skipCommentLines`, lines that start as a comment (JSDoc `*` lines, `//` lines) are skipped,
 * which drops the tags of `@example` blocks; a tag the scan misses still loads through the
 * loader's shadow-root watch, only later.
 *
 * @param {string} file  a `.ts` source file
 * @param {string} srcDir  `components/src`
 * @param {Map<string, {tags: string[], imports: string[]}>} cache  shared between calls with the same options
 * @param {{skipCommentLines?: boolean}} [options]
 * @returns {Set<string>}
 */
export function renderedTags(file, srcDir, cache, { skipCommentLines = false } = {}) {
  const seen = new Set();
  const tags = new Set();
  const stack = [file];
  while (stack.length) {
    const current = stack.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    if (!cache.has(current)) {
      const source = readFileSync(current, 'utf8');
      const code = skipCommentLines ? withoutCommentLines(source) : source;
      cache.set(current, {
        tags: [...code.matchAll(/<(wc-[a-z0-9-]+)/g)].map(m => m[1]),
        imports: localImports(source, current, srcDir),
      });
    }
    const entry = cache.get(current);
    entry.tags.forEach(tag => tags.add(tag));
    stack.push(...entry.imports);
  }
  return tags;
}
