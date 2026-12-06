import typescript from '@rollup/plugin-typescript';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import css from 'rollup-plugin-import-css';
import copy from 'rollup-plugin-copy';
import { readFileSync, rmSync } from 'node:fs';
import postcssLit from 'rollup-plugin-postcss-lit';
import postcss from 'rollup-plugin-postcss';
import commonjs from '@rollup/plugin-commonjs';

function isD3CircularDependencyWarning(warning) {
  if (warning.code !== 'CIRCULAR_DEPENDENCY') {
    return false;
  }

  const dependencyIds = Array.isArray(warning.ids) ? warning.ids : [];

  return (
    dependencyIds.length > 0 &&
    dependencyIds.every(id => id.includes('/node_modules/d3-'))
  );
}

/**
 * Monaco's language modes keep a fallback `new Worker(new URL('ts.worker.js', import.meta.url))`.
 * wc-code-editor never uses it (it sets `MonacoEnvironment.getWorker`), but an app's bundler
 * follows the URL and fails, since the workers are built into `monaco/`. Point it there.
 */
function monacoWorkerUrls() {
  return {
    name: 'monaco-worker-urls',
    renderChunk(code) {
      const fixed = code.replace(
        /new URL\((['"])((?:editor|ts|json)\.worker\.js)\1, import\.meta\.url\)/g,
        (_, quote, file) => `new URL(${quote}./monaco/${file}${quote}, import.meta.url)`,
      );
      return fixed === code ? null : { code: fixed, map: null };
    },
  };
}

export default async function () {
  rmSync('dist', { recursive: true, force: true });

  const files = componentEntries();
  return [
    {
      // shipped-icons is an entry of its own so loader-full.js and loader-lazy-full.js run it before
      // the loader; inlined, it would run after.
      input: [
        'src/index.ts',
        'src/loader.ts',
        'src/loader-full.ts',
        'src/loader-lazy.ts',
        'src/loader-lazy-full.ts',
        'src/shipped-icons.ts',
        'src/agent.ts',
        ...files,
      ],
      // Yjs is a peer dependency: the app's collaboration provider and the document editor must
      // share one copy, or Yjs's type checks fail. It loads only when collaboration is turned on.
      external: id => id === 'yjs' || id.startsWith('yjs/'),
      output: {
        dir: 'dist',
        format: 'esm', // Output as ES Modules (esm), also supports cjs, umd, etc.
        sourcemap: true,
      },
      onwarn(warning, warn) {
        if (isD3CircularDependencyWarning(warning)) {
          return;
        }

        warn(warning);
      },
      plugins: [
        typescript(), // The plugin loads options from tsconfig.json by default
        nodeResolve(),
        commonjs(),
        postcss({
          inject: false,
          use: {
            sass: {
              // This tells Dart Sass to ignore the legacy API warning
              silenceDeprecations: ['legacy-js-api'],
            },
          },
        }),
        postcssLit({
          include: 'src/**/*.scss',
          silenceDeprecations: ['legacy-js-api'],
        }),
        monacoWorkerUrls(),

        copy({
          targets: [
            {
              src: '../readme.md',
              dest: './',
            },
            {
              src: './assets/*',
              dest: './dist/assets/',
            },
            // Material Symbols for loader-full.js, which loads icons from here instead of the CDN.
            {
              src: [
                './node_modules/@material-symbols/svg-500/outlined/*',
                './node_modules/@material-symbols/svg-500/LICENSE',
              ],
              dest: './dist/icons/material-symbols/',
            },
          ],
        }),
      ],
    },
    {
      // Monaco's language workers for wc-code-editor, served beside it from this origin: modules a
      // page's content security policy allows, unlike workers from a CDN or a blob.
      input: {
        'editor.worker': 'node_modules/monaco-editor/esm/vs/editor/editor.worker.js',
        'ts.worker': 'node_modules/monaco-editor/esm/vs/language/typescript/ts.worker.js',
        'json.worker': 'node_modules/monaco-editor/esm/vs/language/json/json.worker.js',
      },
      output: {
        dir: 'dist/monaco',
        format: 'esm',
        chunkFileNames: 'chunks/[name]-[hash].js',
      },
      plugins: [nodeResolve(), commonjs(), postcss({ inject: false })],
    },
  ];
}

/**
 * One entry file per component, taken from src/components.manifest.json (the list that
 * gen-components.mjs also uses for loader.ts and index.ts).
 */
function componentEntries() {
  const { components } = JSON.parse(
    readFileSync(new URL('./src/components.manifest.json', import.meta.url), 'utf8'),
  );
  const files = components.map(c => `src/${c.source}.ts`);
  console.log(`🚀 ${files.length} components from components.manifest.json`);
  return files;
}
