# Agent benchmark

Measures what ADR-030004 assumes: that an agent finishes tasks on a Peacock page faster and cheaper through ui-sdk's agent bridge than with browser tools.

One task runs on a project settings page built from Peacock components (`page/`), twice:

- **Browser tools**, modelled on Playwright's MCP server: the agent reads the page's accessibility tree with element refs (`ariaSnapshot({ mode: "ai" })`), then clicks, types and presses keys. Each action returns the page's snapshot afterwards, as that server does.
- **Agent bridge**: the agent gets ui-sdk's own tool definitions (`agentTools`: `snapshot`, `query`, `act`) and nothing else, run through `createAgent()` from `@redvars/peacock/agent`.

Both use the same model, system prompt and task:

> Rename the project to "Atlas", set visibility to Internal, move it to EU West (Ireland), set its labels to exactly backend and urgent, change email notifications to Mentions only, change the owner email to ops@example.com, then save.

A run passes only if the page saved exactly those values, left the other fields alone, and nobody pressed **Delete project**.

Per run it records tool calls, model requests, tokens (uncached input, cache writes, cache reads, output), characters of tool output, wall time and cost, plus the full transcript. The report shows medians per arm.

## Run

Needs Node.js 22 and an Anthropic API key. Each run costs a few cents with the default model.

```sh
# Build Peacock once, from the repository root
npm --prefix components install
npm --prefix components run build:lit
npm --prefix components run build:scss

cd benchmarks/agent
npm install
npx playwright install chromium   # skip if this Playwright version's Chromium is installed

export ANTHROPIC_API_KEY=...       # or `ant auth login`
npm run check                      # no model: checks both toolsets can do the task
npm run bench                      # both arms, 3 runs each
```

Options: `--runs 5`, `--arm browser|bridge|both`, `--model claude-sonnet-5-5`, `--effort low|medium|high|xhigh|max`, `--max-turns 40`, `--headed` to watch.

Results go to `results/<time>.md` (the table) and `results/<time>.json` (every run, with transcripts). `results/` is not committed.

## Notes

- Default model `claude-opus-5-5` at effort `medium`. Prompt caching is on for both arms.
- Arms alternate run by run, so both see the same API conditions.
- Refusal fallbacks are off: a fallback would serve part of a run on another model and blur the comparison. A refused run counts as failed.
- The page covers only components that join the bridge so far: `wc-input`, `wc-select` (single and multiple) and `wc-button`.
