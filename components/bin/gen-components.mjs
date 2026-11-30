// Generates the component registration code in src/loader.ts and src/index.ts from
// src/components.manifest.json, the single list of Peacock components.
//
// - loader.ts: the component imports (between the `@generated:imports` markers) and the
//   `components` entries of `loaderConfig`.
// - index.ts: the class exports (between the `@generated:exports` markers).
// Hand-written exports of non-component names (types, helpers) stay where they are. Any
// `import`/`export … from` statement that names a component is stripped from the hand-written
// code first, so a component is listed exactly once.
//
// Run `node bin/gen-components.mjs` after editing the manifest, then `npx prettier --write` on the
// two files. `--check` exits 1 when the files are out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const loaderPath = path.join(srcDir, 'loader.ts');
const indexPath = path.join(srcDir, 'index.ts');
const check = process.argv.includes('--check');

/** Reads a source file with LF line ends, as Prettier writes them, whatever git checked out (CRLF under core.autocrlf). */
function readSource(file) {
  return readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

const { components } = JSON.parse(
  readFileSync(path.join(srcDir, 'components.manifest.json'), 'utf8'),
);

/** Name the class is known by in the code: `export default class X` gives X. */
function localName(component) {
  if (component.export !== 'default') return component.export;
  const text = readFileSync(path.join(srcDir, `${component.source}.ts`), 'utf8');
  const match = /export\s+default\s+class\s+(\w+)/.exec(text) ?? /export\s+default\s+(\w+)\s*;/.exec(text);
  if (!match) throw new Error(`${component.tag}: no default class in ${component.source}`);
  return match[1];
}

const names = new Map(components.map(c => [c.tag, localName(c)]));
const componentNames = new Set(names.values());

/** Removes component names from a list of `{ a, b }` names. */
function keepNonComponents(list) {
  return list
    .split(',')
    .map(s => s.trim())
    .filter(s => s && !componentNames.has(s.split(/\s+as\s+/)[0]));
}

function stripHandWritten(text) {
  // export { A, B } from '…'; (named re-exports only — `export type` is left alone)
  return text.replace(/export\s*\{([^}]*)\}\s*from\s*'([^']+)';\n?/g, (statement, list, from) => {
    const kept = keepNonComponents(list);
    const original = list.split(',').map(s => s.trim()).filter(Boolean);
    if (kept.length === original.length) return statement;
    if (kept.length === 0) return '';
    return `export { ${kept.join(', ')} } from '${from}';\n`;
  });
}

function replaceRegion(text, name, lines) {
  const begin = `// @generated:${name} begin`;
  const end = `// @generated:${name} end`;
  const start = text.indexOf(begin);
  const stop = text.indexOf(end);
  if (start < 0 || stop < 0) throw new Error(`missing @generated:${name} markers`);
  return `${text.slice(0, start + begin.length)}\n${lines.join('\n')}\n${text.slice(stop)}`;
}

function replaceComponents(text, lines) {
  // The `components: { … }` entries of loaderConfig run from its opening line to the first
  // `  },` that closes it, which is followed by `};`.
  const open = '  components: {\n';
  const start = text.indexOf(open);
  const close = '\n  },\n};';
  const stop = text.indexOf(close, start);
  if (start < 0 || stop < 0) throw new Error('loaderConfig components block not found');
  return `${text.slice(0, start + open.length)}${lines.join('\n')}${text.slice(stop)}`;
}

// ---- loader.ts ----
const loaderImports = components
  .filter(c => c.load === 'eager')
  .map(c =>
    c.export === 'default'
      ? `import ${names.get(c.tag)} from '@/${c.source}.js';`
      : `import { ${c.export} } from '@/${c.source}.js';`,
  );

const loaderEntries = components.flatMap(c => {
  const body =
    c.load === 'eager'
      ? [`      CustomElementClass: ${names.get(c.tag)},`]
      : [`      importPath: \`\${distDirectory}/${path.posix.basename(c.source)}.js\`,`];
  if (c.dependencies.length) {
    body.push(`      dependencies: [${c.dependencies.map(d => `'${d}'`).join(', ')}],`);
  }
  return [`    '${c.tag}': {`, ...body, '    },'];
});

let loader = readSource(loaderPath);
loader = stripHandWritten(loader);
loader = loader.replace(
  /^import\s+(?:\{([^}]*)\}|(\w+))\s+from\s+'@\/[^']+';\n/gm,
  (statement, list, def) => {
    if (list) {
      return keepNonComponents(list).length ? statement : '';
    }
    return componentNames.has(def) ? '' : statement;
  },
);
loader = replaceRegion(loader, 'imports', loaderImports);
loader = replaceComponents(loader, loaderEntries);

// ---- index.ts ----
// exportFromIndex: false keeps a component out of the package's public exports (its class was never
// exported from index.ts before the manifest).
const indexExports = components.filter(c => c.exportFromIndex !== false).map(c =>
  c.export === 'default'
    ? `export { default as ${names.get(c.tag)} } from './${c.source}.js';`
    : `export { ${c.export} } from './${c.source}.js';`,
);

let index = readSource(indexPath);
index = stripHandWritten(index);
index = replaceRegion(index, 'exports', indexExports);

// Format with the repository's Prettier config so --check compares like with like.
const loaderOptions = await prettier.resolveConfig(loaderPath);
const indexOptions = await prettier.resolveConfig(indexPath);
loader = await prettier.format(loader, { ...loaderOptions, filepath: loaderPath });
index = await prettier.format(index, { ...indexOptions, filepath: indexPath });

if (check) {
  const current = {
    loader: readSource(loaderPath),
    index: readSource(indexPath),
  };
  if (current.loader !== loader || current.index !== index) {
    console.error('src/loader.ts or src/index.ts is out of date; run node bin/gen-components.mjs');
    process.exit(1);
  }
  console.log('Generated component code is up to date.');
} else {
  writeFileSync(loaderPath, loader);
  writeFileSync(indexPath, index);
  console.log(`Wrote ${components.length} components to loader.ts and index.ts.`);
}
