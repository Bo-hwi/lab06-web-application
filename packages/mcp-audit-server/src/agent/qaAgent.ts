import { ToolLoopAgent, isStepCount } from 'ai';
import type { LanguageModel, ToolSet } from 'ai';

export const MAX_AGENT_STEPS = 15;
export const MUTATING_TOOL = 'propose_a11y_patch';

export const QA_INSTRUCTIONS = [
  'You are a QA agent for a React + Express repository.',
  'Use scan_env_secrets and audit_wcag_buttons (or audit_wcag_route for a running localhost page) to find problems.',
  'For each clickable <div> you find, you may call propose_a11y_patch with that file; a human must approve it.',
  'Never claim a patch was applied: the tool only writes a .patch file for review.',
  'Finish with a short report of findings and proposed patches.',
].join(' ');

/**
 * Bounded QA loop: at most 15 steps (stopWhen), and the only mutating tool always waits for a human.
 * Tool names must match keys in `tools`, otherwise the approval rule silently never applies.
 */
export function createQaAgent(options: { model: LanguageModel; tools: ToolSet }) {
  if (!(MUTATING_TOOL in options.tools)) {
    throw new Error(`Expected a "${MUTATING_TOOL}" tool so the approval gate can bind to it`);
  }
  return new ToolLoopAgent({
    model: options.model,
    instructions: QA_INSTRUCTIONS,
    tools: options.tools,
    stopWhen: isStepCount(MAX_AGENT_STEPS),
    toolApproval: { propose_a11y_patch: 'user-approval' },
  });
}
