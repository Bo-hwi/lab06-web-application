import { ToolLoopAgent, isStepCount } from 'ai';
import type { LanguageModel, ToolSet } from 'ai';

/** Slide 14: `stopWhen: isStepCount(20)`. */
export const MAX_AGENT_STEPS = 20;

/** Must equal the key in `tools`, otherwise the approval rule never matches and the tool runs unattended. */
export const MUTATING_TOOL = 'applyPatch';

export const QA_INSTRUCTIONS = [
  'You are a QA agent for a React + Express monorepo.',
  'Call check_env_leaks and audit_wcag_buttons to find problems; use read_source_file to inspect a component.',
  'For an accessibility finding, you may call applyPatch with a unified diff that turns the element into a native <button>.',
  'applyPatch only writes a .patch file for human review and needs approval. Never claim a patch was applied.',
  'Finish with a short report: findings, and which patches are waiting for review.',
].join(' ');

/**
 * Bounded QA loop: at most 20 model steps, and the only mutating tool always waits for a human.
 * Throws if the tool set has no `applyPatch`, so a renamed tool cannot silently escape the approval gate.
 */
export function createQaAgent(options: { model: LanguageModel; tools: ToolSet }) {
  if (!(MUTATING_TOOL in options.tools)) {
    throw new Error(`Expected an "${MUTATING_TOOL}" tool so the approval gate can bind to it`);
  }
  return new ToolLoopAgent({
    model: options.model,
    instructions: QA_INSTRUCTIONS,
    tools: options.tools,
    stopWhen: isStepCount(MAX_AGENT_STEPS),
    toolApproval: { [MUTATING_TOOL]: 'user-approval' },
  });
}
