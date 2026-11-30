/**
 * The agent bridge (ADR-030004): lets an agent read Peacock components and call their actions.
 *
 * Import it from `@redvars/peacock/agent`, not from `@ui-sdk/*`: components register with the
 * copy of ui-sdk bundled in Peacock, and a bridge from another copy sees none of them. Call
 * `createAgent()` once, before components render.
 */
export {
  agentTools,
  createAgent,
  registerTools,
  type AgentAction,
  type AgentChange,
  type AgentComponent,
  type AgentStep,
  type ObservedChange,
} from '@ui-sdk/web/agent';
