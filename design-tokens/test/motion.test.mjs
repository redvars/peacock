import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildThemeCss, defaultThemeConfig } from '../src/engine/index.mjs';
import { settleTime, springEasing, springPosition, SPRINGS } from '../src/engine/motion.mjs';

test('spatial springs overshoot and effects springs do not', () => {
  for (const [name, spring] of Object.entries(SPRINGS)) {
    const duration = settleTime(spring);
    let peak = 0;
    for (let t = 0; t <= duration; t += 0.001) peak = Math.max(peak, springPosition(t, spring));
    if (name.endsWith('spatial')) assert.ok(peak > 1, `${name} overshoots`);
    else assert.ok(peak <= 1, `${name} never overshoots`);
  }
});

test('spring easings start at 0 and end at 1', () => {
  for (const spring of Object.values(SPRINGS)) {
    const easing = springEasing(spring);
    assert.match(easing, /^linear\(0, .+, 1\)$/);
  }
});

test('theme CSS has spring tokens, the expressive shape scale and reduced motion', async () => {
  const css = await buildThemeCss(defaultThemeConfig);
  assert.match(css, /--motion-spring-fast-spatial-easing: linear\(/);
  assert.match(css, /--motion-spring-default-spatial-duration: \d+ms/);
  assert.match(css, /--shape-corner-extra-large-increased: 32px/);
  assert.match(css, /--shape-corner-extra-extra-large: 48px/);
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{\n {2}:root \{\n {4}--motion-spring-fast-spatial-easing: cubic-bezier\(0\.2, 0, 0, 1\);/,
  );
});
