/**
 * @elizaos/plugin-mem0
 * 
 * Persistent long-term memory for ElizaOS agents via Mem0 API.
 * Only requires a MEM0_API_KEY — no local infrastructure needed.
 * 
 * Features:
 * - Auto-recall: Searches Mem0 before every response, injects relevant memories into context
 * - Auto-capture: Saves facts from conversations automatically after each exchange
 * - Explicit remember/recall/forget via natural language actions
 * - Semantic search across all stored memories
 * - Per-user memory isolation (user_id scoping)
 * - Deduplication (Mem0 handles ADD/UPDATE/NOOP automatically)
 * 
 * Setup:
 * 1. Get API key from https://dashboard.mem0.ai
 * 2. Set MEM0_API_KEY in your .env
 * 3. Add plugin to your agent
 * 
 * ```ts
 * import mem0Plugin from 'plugin-mem0';
 * 
 * const agent: ProjectAgent = {
 *   character,
 *   plugins: [mem0Plugin],
 * };
 * ```
 * 
 * Configure via character settings:
 * ```ts
 * settings: {
 *   mem0: {
 *     autoCapture: true,     // Save facts after every exchange
 *     autoRecall: true,      // Search memories before every response
 *     minRelevance: 0.5,     // Minimum score for recalled memories
 *     maxRecallResults: 10,  // Max memories injected into context
 *     defaultUserId: 'user1', // Default user scope
 *     agentId: 'my-agent',   // Optional agent scope
 *   },
 * }
 * ```
 * 
 * Actions:
 * - REMEMBER: "Remember that my credit score is 680" → saves to Mem0
 * - RECALL: "What do you remember about my disputes?" → searches Mem0
 * - FORGET: "Forget everything about me" → deletes from Mem0
 * 
 * Programmatic:
 * ```ts
 * const mem0 = runtime.getService('mem0') as Mem0Service;
 * await mem0.remember('User prefers aggressive trading', 'user123');
 * const results = await mem0.search('trading preferences', 'user123');
 * const context = await mem0.recall('What are the user preferences?', 'user123');
 * ```
 */

import type { Plugin } from '@elizaos/core';
import { Mem0Service } from './services/mem0Service.ts';
import { rememberAction } from './actions/rememberAction.ts';
import { recallAction } from './actions/recallAction.ts';
import { forgetAction } from './actions/forgetAction.ts';
import { mem0Provider } from './providers/mem0Provider.ts';
import { autoCaptureEvaluator } from './evaluators/autoCaptureEvaluator.ts';

export const mem0Plugin: Plugin = {
  name: 'mem0',
  description: 'Persistent long-term memory via Mem0 API — auto-recall, auto-capture, remember/recall/forget actions',
  actions: [rememberAction, recallAction, forgetAction],
  providers: [mem0Provider],
  evaluators: [autoCaptureEvaluator],
  services: [new Mem0Service()],
};

export default mem0Plugin;

// Named exports
export { Mem0Service } from './services/mem0Service.ts';
export { rememberAction } from './actions/rememberAction.ts';
export { recallAction } from './actions/recallAction.ts';
export { forgetAction } from './actions/forgetAction.ts';
export { mem0Provider } from './providers/mem0Provider.ts';
export { autoCaptureEvaluator } from './evaluators/autoCaptureEvaluator.ts';
export * from './types.ts';
