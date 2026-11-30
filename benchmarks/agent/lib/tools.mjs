// The two toolsets an agent gets. Each tool returns text, as the model reads it.

/**
 * Browser tools, modelled on Playwright's MCP server: the agent reads the page's accessibility
 * tree with element refs, then clicks, types and presses keys. Like that server, each action
 * returns the page's snapshot afterwards, so the agent sees what changed.
 */
export const browserTools = [
  {
    name: 'browser_snapshot',
    description:
      'Capture an accessibility snapshot of the current page. Each element has a ref, like [ref=e12], that the other tools take.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'browser_click',
    description: 'Click an element on the page. Returns the page snapshot after the click.',
    input_schema: {
      type: 'object',
      properties: {
        element: { type: 'string', description: 'Human-readable description of the element, for the log.' },
        ref: { type: 'string', description: 'Exact element ref from the page snapshot, like e12.' },
      },
      required: ['element', 'ref'],
      additionalProperties: false,
    },
  },
  {
    name: 'browser_type',
    description:
      'Replace the text of an editable element. Returns the page snapshot afterwards. Set submit to press Enter after typing.',
    input_schema: {
      type: 'object',
      properties: {
        element: { type: 'string', description: 'Human-readable description of the element, for the log.' },
        ref: { type: 'string', description: 'Exact element ref from the page snapshot.' },
        text: { type: 'string', description: 'Text to type.' },
        submit: { type: 'boolean', description: 'Press Enter after typing.' },
      },
      required: ['element', 'ref', 'text'],
      additionalProperties: false,
    },
  },
  {
    name: 'browser_press_key',
    description: 'Press a key on the keyboard, like ArrowDown, Enter or Escape. Returns the page snapshot afterwards.',
    input_schema: {
      type: 'object',
      properties: { key: { type: 'string', description: 'Name of the key, like ArrowLeft, or a character, like a.' } },
      required: ['key'],
      additionalProperties: false,
    },
  },
];

const snapshotOf = async page =>
  `### Page snapshot\n${await page.locator('body').ariaSnapshot({ mode: 'ai' })}`;

/** Runs one browser tool call; returns the text the model reads. */
export async function runBrowserTool(page, name, input) {
  const settle = () => page.waitForTimeout(250);
  switch (name) {
    case 'browser_snapshot':
      return snapshotOf(page);
    case 'browser_click':
      await page.locator(`aria-ref=${input.ref}`).click({ timeout: 5000 });
      await settle();
      return `Clicked ${input.element}.\n\n${await snapshotOf(page)}`;
    case 'browser_type': {
      const target = page.locator(`aria-ref=${input.ref}`);
      await target.fill(input.text, { timeout: 5000 });
      if (input.submit) await target.press('Enter');
      await settle();
      return `Typed into ${input.element}.\n\n${await snapshotOf(page)}`;
    }
    case 'browser_press_key':
      await page.keyboard.press(input.key);
      await settle();
      return `Pressed ${input.key}.\n\n${await snapshotOf(page)}`;
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

/** The bridge's own tool definitions (`agentTools` from ui-sdk), in the Messages API's shape. */
export async function bridgeTools(page) {
  const defs = await page.evaluate(async () => {
    const { agentTools } = await import('/dist/agent.js');
    return agentTools;
  });
  return defs.map(tool => ({ name: tool.name, description: tool.description, input_schema: tool.inputSchema }));
}

/** Runs one bridge tool call (`snapshot`, `query` or `act`) through the page's agent. */
export async function runBridgeTool(page, name, input) {
  const result = await page.evaluate(([n, i]) => window.agent[n](i ?? {}), [name, input]);
  await page.waitForTimeout(100);
  return JSON.stringify(result);
}
