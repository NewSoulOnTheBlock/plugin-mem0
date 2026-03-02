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
 * REMEMBER — Explicitly save something to long-term memory
 * 
 * Triggered when users say things like:
 * - "Remember that I prefer aggressive trading"
 * - "Save this: my credit score is 680"
 * - "Don't forget my DUNS number is 123456789"
 * - "Note that I'm disputing the Amex account"
 */
export const rememberAction: Action = {
  name: 'REMEMBER',
  description: 'Save important information to persistent long-term memory via Mem0. Use when the user asks you to remember, save, or note something.',
  similes: [
    'remember this',
    'save this',
    'don\'t forget',
    'keep in mind',
    'note that',
    'store this',
    'memorize',
    'write this down',
    'log this',
    'from now on',
  ],
  examples: [
    [
      {
        user: '{{user1}}',
        content: { text: 'Remember that my credit score is 680 and I have 3 collections' },
      },
      {
        user: '{{agentName}}',
        content: {
          text: 'Saved. I\'ll remember your credit score is 680 with 3 collections. This will persist across our conversations.',
          action: 'REMEMBER',
        },
      },
    ],
    [
      {
        user: '{{user1}}',
        content: { text: 'Note: I prefer to dispute via FCRA 611 method first' },
      },
      {
        user: '{{agentName}}',
        content: {
          text: 'Noted. Your preference for FCRA § 611 reinvestigation disputes is saved. I\'ll prioritize that method going forward.',
          action: 'REMEMBER',
        },
      },
    ],
  ],

  validate: async (_runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const text = (message.content?.text || '').toLowerCase();
    return (
      text.includes('remember') ||
      text.includes('save this') ||
      text.includes('don\'t forget') ||
      text.includes('note that') ||
      text.includes('note:') ||
      text.includes('keep in mind') ||
      text.includes('store this') ||
      text.includes('memorize') ||
      text.includes('write this down') ||
      text.includes('log this') ||
      text.includes('from now on')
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
      const result = await mem0.remember(text, userId);

      const added = result.results?.filter(r => r.event === 'ADD').length || 0;
      const updated = result.results?.filter(r => r.event === 'UPDATE').length || 0;
      const noops = result.results?.filter(r => r.event === 'NOOP').length || 0;

      let response: string;
      if (added > 0) {
        const memories = result.results.filter(r => r.event === 'ADD').map(r => r.memory);
        response = `Saved to memory:\n${memories.map(m => `• ${m}`).join('\n')}\n\nThis persists across all our conversations.`;
      } else if (updated > 0) {
        response = 'Memory updated with the new information.';
      } else if (noops > 0) {
        response = 'I already have this in memory. No update needed.';
      } else {
        response = 'Processed, but Mem0 didn\'t extract any distinct facts to store. Try being more specific.';
      }

      callback?.({ text: response });
      logger.info(`[mem0] Remember: ${added} added, ${updated} updated, ${noops} unchanged`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error(`[mem0] Remember failed: ${msg}`);
      callback?.({ text: `Failed to save memory: ${msg}` });
    }
  },
};
