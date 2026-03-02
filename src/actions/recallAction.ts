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
 * RECALL — Explicitly search long-term memory
 * 
 * Triggered when users ask:
 * - "What do you remember about my credit?"
 * - "Recall my preferences"
 * - "What did I tell you about my disputes?"
 * - "Search your memory for DUNS number"
 */
export const recallAction: Action = {
  name: 'RECALL',
  description: 'Search long-term memory for relevant information. Use when the user asks what you remember or know about something.',
  similes: [
    'what do you remember',
    'recall',
    'what do you know about',
    'search your memory',
    'what did I tell you',
    'do you remember',
    'check your memory',
    'look up in memory',
  ],
  examples: [
    [
      {
        user: '{{user1}}',
        content: { text: 'What do you remember about my credit situation?' },
      },
      {
        user: '{{agentName}}',
        content: {
          text: 'Here\'s what I have in memory:\n• Credit score is 680 with 3 collections\n• Prefers FCRA § 611 disputes\n• Disputed Amex account on Feb 15\n\n3 memories found.',
          action: 'RECALL',
        },
      },
    ],
  ],

  validate: async (_runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const text = (message.content?.text || '').toLowerCase();
    return (
      text.includes('remember') ||
      text.includes('recall') ||
      text.includes('what do you know') ||
      text.includes('search your memory') ||
      text.includes('what did i tell') ||
      text.includes('do you remember') ||
      text.includes('check your memory') ||
      text.includes('look up')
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

    const text = message.content?.text || '';
    const userId = message.userId?.toString() || undefined;

    try {
      const results = await mem0.search(text, userId);

      if (results.length === 0) {
        callback?.({ text: 'No relevant memories found. I may not have stored anything about this topic yet.' });
        return;
      }

      const lines = results.map((r, i) => 
        `${i + 1}. ${r.memory} _(${(r.score * 100).toFixed(0)}% match)_`
      );

      callback?.({
        text: `**Recalled ${results.length} memories:**\n\n${lines.join('\n')}`
      });

      logger.info(`[mem0] Recall: ${results.length} results for "${text.slice(0, 50)}"`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error(`[mem0] Recall failed: ${msg}`);
      callback?.({ text: `Memory search failed: ${msg}` });
    }
  },
};
