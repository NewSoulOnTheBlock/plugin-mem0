import {
  type Action,
  type IAgentRuntime,
  type Memory,
  type State,
  type HandlerCallback,
  logger,
} from '@elizaos/core';
import { Mem0Service } from '../services/mem0Service.ts';

/**
 * FORGET — Delete memories
 * 
 * Triggered when users say:
 * - "Forget everything about my credit"
 * - "Delete that memory"
 * - "Clear my memories"
 * - "Remove what you know about my disputes"
 */
export const forgetAction: Action = {
  name: 'FORGET',
  description: 'Delete specific memories or all memories for a user. Use when asked to forget, delete, or clear stored information.',
  similes: [
    'forget',
    'delete memory',
    'clear memories',
    'remove from memory',
    'erase',
    'wipe my data',
    'delete everything',
  ],
  examples: [
    [
      {
        user: '{{user1}}',
        content: { text: 'Forget everything you know about me' },
      },
      {
        user: '{{agentName}}',
        content: {
          text: 'All your memories have been deleted. I\'m starting fresh — I won\'t remember anything from our previous conversations.',
          action: 'FORGET',
        },
      },
    ],
  ],

  validate: async (_runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const text = (message.content?.text || '').toLowerCase();
    return (
      text.includes('forget') ||
      text.includes('delete memory') ||
      text.includes('delete memories') ||
      text.includes('clear memory') ||
      text.includes('clear memories') ||
      text.includes('erase') ||
      text.includes('wipe my data') ||
      text.includes('remove from memory')
    );
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    _state: State | undefined,
    _options: Record<string, unknown>,
    callback?: HandlerCallback
  ): Promise<void> => {
    const mem0 = runtime.getService('mem0' as any) as Mem0Service | undefined;
    if (!mem0 || !mem0.isConfigured()) {
      callback?.({ text: 'Memory service not available. Set MEM0_API_KEY in your environment.' });
      return;
    }

    const text = (message.content?.text || '').toLowerCase();
    const userId = message.userId?.toString() || undefined;

    try {
      if (
        text.includes('everything') ||
        text.includes('all') ||
        text.includes('clear') ||
        text.includes('wipe')
      ) {
        await mem0.deleteAll(userId);
        callback?.({ text: 'All memories deleted. Starting fresh.' });
        logger.info(`[mem0] Deleted all memories for user: ${userId || 'default'}`);
      } else {
        // Try to find and delete specific memories matching the query
        const results = await mem0.search(text, userId, 3);
        if (results.length === 0) {
          callback?.({ text: 'No matching memories found to delete.' });
          return;
        }

        for (const r of results) {
          await mem0.delete(r.id);
        }

        const deleted = results.map(r => `• ${r.memory}`).join('\n');
        callback?.({
          text: `Deleted ${results.length} memories:\n${deleted}`
        });
        logger.info(`[mem0] Deleted ${results.length} specific memories`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error(`[mem0] Forget failed: ${msg}`);
      callback?.({ text: `Failed to delete memories: ${msg}` });
    }
  },
};
