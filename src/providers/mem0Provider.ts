import { type IAgentRuntime, type Memory, type Provider, type State, logger } from '@elizaos/core';
import { Mem0Service } from '../services/mem0Service.ts';

/**
 * Mem0 Context Provider
 * 
 * Auto-recall: Before every response, searches Mem0 for memories relevant
 * to the current message and injects them into the agent's context.
 * 
 * This gives the agent persistent long-term memory across sessions,
 * restarts, and context windows — powered entirely by the Mem0 API.
 */
export const mem0Provider: Provider = {
  name: 'mem0-recall',
  description: 'Recalls relevant long-term memories from Mem0 before each response',

  get: async (runtime: IAgentRuntime, message: Memory, _state?: State): Promise<string> => {
    const mem0 = runtime.getService('mem0' as any) as Mem0Service | undefined;
    if (!mem0 || !mem0.isConfigured()) return '';

    const config = mem0.getConfig();
    if (!config.autoRecall) return '';

    const text = message.content?.text;
    if (!text || text.length < 5) return '';

    try {
      // Use the message sender as user_id if available
      const userId = message.userId?.toString() || undefined;
      const context = await mem0.recall(text, userId);
      
      if (context) {
        logger.debug(`[mem0] Recalled memories for: "${text.slice(0, 50)}..."`);
      }

      return context;
    } catch (err) {
      logger.error(`[mem0] Recall failed: ${err}`);
      return '';
    }
  },
};
