/**
 * Mem0 API Types
 * Docs: https://docs.mem0.ai/api-reference
 */

export interface Mem0Config {
  /** Mem0 API key (from dashboard.mem0.ai) */
  apiKey: string;
  /** Base URL (default: https://api.mem0.ai/v1) */
  baseUrl?: string;
  /** Default user_id for memory operations */
  defaultUserId?: string;
  /** Default agent_id (optional, for agent-scoped memories) */
  agentId?: string;
  /** Auto-capture: save memories after every meaningful interaction */
  autoCapture?: boolean;
  /** Auto-recall: search memories before every response */
  autoRecall?: boolean;
  /** Minimum relevance score for recall (0-1, default 0.5) */
  minRelevance?: number;
  /** Max memories to inject into context (default 10) */
  maxRecallResults?: number;
}

export interface Mem0Memory {
  id: string;
  memory: string;
  user_id?: string;
  agent_id?: string;
  hash?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Mem0SearchResult {
  id: string;
  memory: string;
  score: number;
  user_id?: string;
  agent_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Mem0AddResponse {
  results: Array<{
    id: string;
    memory: string;
    event: 'ADD' | 'UPDATE' | 'DELETE' | 'NOOP';
  }>;
}

export interface Mem0Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export const DEFAULT_CONFIG: Partial<Mem0Config> = {
  baseUrl: 'https://api.mem0.ai/v1',
  autoCapture: true,
  autoRecall: true,
  minRelevance: 0.5,
  maxRecallResults: 10,
};
