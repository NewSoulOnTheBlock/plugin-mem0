import { type Evaluator, type IAgentRuntime, type Memory, logger } from '@elizaos/core';
import { Mem0Service } from '../services/mem0Service.ts';

/**
 * Auto-Capture Evaluator
 * 
 * Runs after every interaction. If autoCapture is enabled, sends the
 * user message + assistant response to Mem0 for automatic fact extraction.
 * 
 * Mem0 handles deduplication — if the same fact already exists, it won't
 * create duplicates (returns NOOP or UPDATE).
 * 
 * Skips trivial messages (< 20 chars) to avoid noise.
 */
export const autoCaptureEvaluator: Evaluator = {
  name: 'mem0-auto-capture',
  description: 'Automatically captures meaningful exchanges to Mem0 long-term memory',
  similes: ['auto-save memory', 'persistent memory capture'],
  alwaysRun: true,

  validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const mem0 = runtime.getService('mem0' as any) as Mem0Service | undefined;
    if (!mem0 || !mem0.isConfigured()) return false;

    const config = mem0.getConfig();
    if (!config.autoCapture) return false;

    // Skip trivial messages
    const text = message.content?.text || '';
    if (text.length < 20) return false;

    // Skip system/bot commands
    if (text.startsWith('/') || text.startsWith('!')) return false;

    return true;
  },

  handler: async (runtime: IAgentRuntime, message: Memory): Promise<void> => {
    const mem0 = runtime.getService('mem0' as any) as Mem0Service | undefined;
    if (!mem0) return;

    const userText = message.content?.text || '';
    const userId = message.userId?.toString() || undefined;

    try {
      // Capture the user's message — Mem0 extracts facts automatically
      await mem0.add(
        [{ role: 'user', content: userText }],
        userId,
        { source: 'auto-capture', timestamp: new Date().toISOString() }
      );
    } catch (err) {
      // Silent fail — don't break the conversation
      logger.debug(`[mem0] Auto-capture failed: ${err}`);
    }
  },

  examples: [],
};
