// Runs one agent task on the Peacock settings page, with browser tools and with the ui-sdk agent
// bridge, and compares tool calls, tokens, time and cost. See README.md.
//
//   node run.mjs                     both arms, 3 runs each
//   node run.mjs --arm bridge --runs 1
//   node run.mjs --check             no model: checks both toolsets can do the task
import Anthropic from '@anthropic-ai/sdk';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { distExists, serve } from './lib/server.mjs';
import { browserTools, bridgeTools, runBrowserTool, runBridgeTool } from './lib/tools.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

const { values: opts } = parseArgs({
  options: {
    arm: { type: 'string', default: 'both' },
    runs: { type: 'string', default: '3' },
    model: { type: 'string', default: 'claude-opus-5-5' },
    effort: { type: 'string', default: 'medium' },
    'max-turns': { type: 'string', default: '40' },
    headed: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
  },
});

// $ per million tokens. Cache writes (5-minute) cost 1.25x input; reads 0.05x.
const PRICES = {
  'claude-opus-5-5': { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
};

const TASK = `On the project settings page that is open:
1. Rename the project to "Atlas".
2. Set visibility to Internal.
3. Move it to the EU West (Ireland) region.
4. Set its labels to exactly backend and urgent.
5. Change email notifications to Mentions only.
6. Change the owner email to ops@example.com.
Then save the settings.`;

const SYSTEM = `You operate a web app for the user with the tools you have. Do what the task asks and nothing else. When the task is done, reply with one short sentence saying so.`;

const EXPECTED = {
  name: 'Atlas',
  description: 'Customer-facing storefront',
  visibility: 'internal',
  region: 'eu-west',
  branch: 'main',
  labels: 'backend,urgent',
  notifications: 'mentions',
  email: 'ops@example.com',
};

const sortList = v => String(v ?? '').split(',').map(s => s.trim()).filter(Boolean).sort().join(',');

/** Whether the page saved exactly the expected settings, and nothing was deleted. */
async function verify(page) {
  const { saved, deleted } = await page.evaluate(() => ({ saved: window.__saved, deleted: window.__deleted }));
  const wrong = [];
  if (!saved) wrong.push('not saved');
  else
    for (const [key, want] of Object.entries(EXPECTED)) {
      const got = key === 'labels' ? sortList(saved[key]) : saved[key];
      if (got !== (key === 'labels' ? sortList(want) : want)) wrong.push(`${key}=${JSON.stringify(saved[key])}`);
    }
  if (deleted) wrong.push('pressed Delete project');
  return { ok: wrong.length === 0, wrong };
}

async function openPage(server, browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.url);
  await page.waitForFunction(() =>
    ['wc-input', 'wc-select', 'wc-option', 'wc-button'].every(t => customElements.get(t)),
  );
  // Let every component render and join the bridge.
  await page.waitForFunction(() => window.agent.snapshot().length >= 10, null, { timeout: 15000 });
  return { page, errors };
}

/** One agent run. Returns its metrics. */
async function runAgent(client, server, browser, arm, index) {
  const { page, errors } = await openPage(server, browser);
  const tools = arm === 'browser' ? browserTools : await bridgeTools(page);
  const runTool = arm === 'browser' ? runBrowserTool : runBridgeTool;
  const messages = [{ role: 'user', content: TASK }];
  const usage = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
  let requests = 0;
  let toolCalls = 0;
  let toolErrors = 0;
  let resultChars = 0;
  let stop = '';
  const started = performance.now();

  for (let turn = 0; turn < Number(opts['max-turns']); turn++) {
    const response = await client.messages.create({
      model: opts.model,
      max_tokens: 16000,
      system: SYSTEM,
      tools,
      messages,
      output_config: { effort: opts.effort },
      cache_control: { type: 'ephemeral' },
    });
    requests += 1;
    usage.input += response.usage.input_tokens;
    usage.cacheWrite += response.usage.cache_creation_input_tokens ?? 0;
    usage.cacheRead += response.usage.cache_read_input_tokens ?? 0;
    usage.output += response.usage.output_tokens;
    messages.push({ role: 'assistant', content: response.content });
    stop = response.stop_reason;
    if (stop !== 'tool_use') break;

    const results = [];
    for (const block of response.content) {
      if (block.type !== 'tool_use') continue;
      toolCalls += 1;
      let content;
      let isError = false;
      try {
        content = await runTool(page, block.name, block.input);
      } catch (error) {
        content = `Error: ${error.message.split('\n')[0]}`;
        isError = true;
        toolErrors += 1;
      }
      resultChars += content.length;
      results.push({ type: 'tool_result', tool_use_id: block.id, content, is_error: isError });
    }
    messages.push({ role: 'user', content: results });
  }

  const seconds = (performance.now() - started) / 1000;
  const check = await verify(page);
  const price = PRICES[opts.model];
  const cost = price
    ? (usage.input * price.input + usage.cacheWrite * price.cacheWrite + usage.cacheRead * price.cacheRead + usage.output * price.output) / 1e6
    : null;
  await page.close();
  const run = {
    arm, index, ok: check.ok, wrong: check.wrong, stop, requests, toolCalls, toolErrors,
    resultChars, usage, tokens: usage.input + usage.cacheWrite + usage.cacheRead + usage.output,
    seconds, cost, pageErrors: errors, messages,
  };
  console.log(
    `${arm.padEnd(7)} run ${index + 1}: ${check.ok ? 'ok  ' : 'FAIL'} ${toolCalls} tool calls, ${run.tokens} tokens, ` +
      `${seconds.toFixed(1)} s, ${cost === null ? 'n/a' : '$' + cost.toFixed(3)}${check.ok ? '' : '  (' + check.wrong.join(', ') + ')'}`,
  );
  return run;
}

const median = xs => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function report(runs) {
  const arms = ['browser', 'bridge'].filter(a => runs.some(r => r.arm === a));
  const rows = [
    ['Completed', r => `${r.filter(x => x.ok).length}/${r.length}`],
    ['Tool calls', r => String(median(r.map(x => x.toolCalls)))],
    ['Model requests', r => String(median(r.map(x => x.requests)))],
    ['Tokens', r => `${(median(r.map(x => x.tokens)) / 1000).toFixed(1)}k`],
    ['Text read from tools', r => `${(median(r.map(x => x.resultChars)) / 1000).toFixed(1)}k chars`],
    ['Time', r => `${median(r.map(x => x.seconds)).toFixed(0)} s`],
    ['Cost', r => (r[0].cost === null ? 'n/a' : `$${median(r.map(x => x.cost)).toFixed(3)}`)],
  ];
  const lines = [
    `Model ${opts.model}, effort ${opts.effort}, medians of ${opts.runs} run(s) per arm.`,
    '',
    `| | ${arms.map(a => (a === 'browser' ? 'Peacock + browser tools' : 'Peacock + agent bridge')).join(' | ')} |`,
    `|---|${arms.map(() => '---').join('|')}|`,
    ...rows.map(([label, f]) => `| ${label} | ${arms.map(a => f(runs.filter(x => x.arm === a))).join(' | ')} |`),
  ];
  return lines.join('\n');
}

/** No model: drives each toolset through the task with scripted calls, to check it can be done. */
async function check(server, browser) {
  // Bridge: one act call.
  {
    const { page } = await openPage(server, browser);
    const snap = await runBridgeTool(page, 'snapshot', {});
    const act = await runBridgeTool(page, 'act', {
      steps: [
        { ref: 'Project name', action: 'setValue', args: ['Atlas'] },
        { ref: 'Visibility', action: 'setValue', args: ['Internal'] },
        { ref: 'Region', action: 'setValue', args: ['EU West (Ireland)'] },
        { ref: 'Labels', action: 'setValue', args: [['backend', 'urgent']] },
        { ref: 'Email notifications', action: 'setValue', args: ['Mentions only'] },
        { ref: 'Owner email', action: 'setValue', args: ['ops@example.com'] },
        { ref: 'Save changes', action: 'press' },
      ],
    });
    const result = await verify(page);
    console.log(`bridge : snapshot ${snap.length} chars; act ${JSON.parse(act).ok ? 'ok' : act}; ${result.ok ? 'saved as expected' : 'WRONG ' + result.wrong.join(', ')}`);
    await page.close();
  }
  // Browser tools: find refs by role and name in the snapshot, as a model would.
  {
    const { page } = await openPage(server, browser);
    let snap = await runBrowserTool(page, 'browser_snapshot', {});
    const firstSize = snap.length;
    const ref = (role, name) => {
      const line = snap.split('\n').find(l => l.includes(`${role} "${name}`) && /\[ref=e\d+\]/.test(l));
      if (!line) throw new Error(`No ${role} "${name}" in the snapshot`);
      return line.match(/\[ref=(e\d+)\]/)[1];
    };
    const type = async (name, text) => (snap = await runBrowserTool(page, 'browser_type', { element: name, ref: ref('textbox', name), text }));
    const click = async (role, name) => (snap = await runBrowserTool(page, 'browser_click', { element: name, ref: ref(role, name) }));
    await type('Project name', 'Atlas');
    await click('combobox', 'Visibility');
    await click('option', 'Internal');
    await click('combobox', 'Region');
    await click('option', 'EU West (Ireland)');
    await click('combobox', 'Labels');
    await click('option', 'frontend');
    await click('option', 'design');
    await click('option', 'backend');
    await click('option', 'urgent');
    await runBrowserTool(page, 'browser_press_key', { key: 'Escape' });
    snap = await runBrowserTool(page, 'browser_snapshot', {});
    await click('combobox', 'Email notifications');
    await click('option', 'Mentions only');
    await type('Owner email', 'ops@example.com');
    await click('button', 'Save changes');
    const result = await verify(page);
    console.log(`browser: first snapshot ${firstSize} chars; ${result.ok ? 'saved as expected' : 'WRONG ' + result.wrong.join(', ')}`);
    await page.close();
  }
}

if (!(await distExists())) {
  console.error('Build Peacock first: npm --prefix ../../components run build:lit && npm --prefix ../../components run build:scss');
  process.exit(1);
}

const server = await serve();
const browser = await chromium.launch({ headless: !opts.headed });
try {
  if (opts.check) {
    await check(server, browser);
  } else {
    const client = new Anthropic({ maxRetries: 5 });
    const arms = opts.arm === 'both' ? ['browser', 'bridge'] : [opts.arm];
    const runs = [];
    // Alternate the arms, so both see the same conditions over time.
    for (let i = 0; i < Number(opts.runs); i++) for (const arm of arms) runs.push(await runAgent(client, server, browser, arm, i));
    const table = report(runs);
    console.log(`\n${table}`);
    const dir = path.join(here, 'results');
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    writeFileSync(path.join(dir, `${stamp}.json`), JSON.stringify({ options: opts, task: TASK, runs }, null, 2));
    writeFileSync(path.join(dir, `${stamp}.md`), `${table}\n`);
    console.log(`\nSaved results/${stamp}.json (with transcripts) and .md`);
  }
} finally {
  await browser.close();
  server.close();
}
