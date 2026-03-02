import { logger, type IAgentRuntime, Service, ServiceType } from '@elizaos/core';
import type {
  Mem0Config,
  Mem0Memory,
  Mem0SearchResult,
  Mem0AddResponse,
  Mem0Message,
} from '../types.ts';
import { DEFAULT_CONFIG } from '../types.ts';

/**
 * Mem0Service — Persistent memory layer for ElizaOS agents via Mem0 API.
 * 
 * Handles all Mem0 API communication:
 * - Add memories (from conversations or explicit saves)
 * - Search memories (semantic search)
 * - Get all memories for a user
 * - Get specific memory by ID
 * - Delete memories
 * - Update memories
 * 
 * Only requires a Mem0 API key. No local infra needed.
 */
export class Mem0Service extends Service {
  static serviceType: ServiceType = 'mem0' as ServiceType;

  private config: Mem0Config = { apiKey: '', ...DEFAULT_CONFIG };
  private runtime: IAgentRuntime | null = null;

  constructor() {
    super();
  }

  static get serviceType(): ServiceType {
    return 'mem0' as ServiceType;
  }

  get serviceType(): ServiceType {
    return 'mem0' as ServiceType;
  }

  async initialize(runtime: IAgentRuntime): Promise<void> {
    this.runtime = runtime;

    // Load API key from environment or settings
    const apiKey = runtime.getSetting('MEM0_API_KEY') as string
      || process.env.MEM0_API_KEY
      || '';

    if (!apiKey) {
      logger.warn('[mem0] No MEM0_API_KEY found. Memory operations will fail.');
    }

    const settings = runtime.getSetting('mem0') as Partial<Mem0Config> | undefined;

    this.config = {
      ...DEFAULT_CONFIG,
      ...settings,
      apiKey,
    } as Mem0Config;

    logger.info(`[mem0] Initialized — autoCapture: ${this.config.autoCapture}, autoRecall: ${this.config.autoRecall}`);
  }

  /**
   * Get the resolved user ID for a given context
   */
  getUserId(userId?: string): string {
    return userId || this.config.defaultUserId || 'default';
  }

  /**
   * Make an authenticated request to the Mem0 API
   */
  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, unknown>
  ): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;
    const headers: Record<string, string> = {
      'Authorization': `Token ${this.config.apiKey}`,
      'Content-Type': 'application/json',
    };

    const opts: RequestInit = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);

    if (!res.ok) {
      const errText = await res.text().catch(() => 'unknown');
      throw new Error(`Mem0 API ${method} ${path} failed (${res.status}): ${errText}`);
    }

    return res.json() as Promise<T>;
  }

  // ─── Core Operations ───────────────────────────────────────

  /**
   * Add memories from messages. Mem0 auto-extracts facts.
   */
  async add(
    messages: Mem0Message[],
    userId?: string,
    metadata?: Record<string, unknown>
  ): Promise<Mem0AddResponse> {
    const body: Record<string, unknown> = {
      messages,
      user_id: this.getUserId(userId),
    };
    if (this.config.agentId) body.agent_id = this.config.agentId;
    if (metadata) body.metadata = metadata;

    const result = await this.request<Mem0AddResponse>('POST', '/memories/', body);
    
    const added = result.results?.filter(r => r.event === 'ADD').length || 0;
    const updated = result.results?.filter(r => r.event === 'UPDATE').length || 0;
    if (added || updated) {
      logger.info(`[mem0] Stored ${added} new, ${updated} updated memories`);
    }

    return result;
  }

  /**
   * Shorthand: add a single text memory
   */
  async remember(text: string, userId?: string, metadata?: Record<string, unknown>): Promise<Mem0AddResponse> {
    return this.add([{ role: 'user', content: text }], userId, metadata);
  }

  /**
   * Search memories semantically
   */
  async search(
    query: string,
    userId?: string,
    limit?: number
  ): Promise<Mem0SearchResult[]> {
    const body: Record<string, unknown> = {
      query,
      user_id: this.getUserId(userId),
      limit: limit || this.config.maxRecallResults || 10,
    };
    if (this.config.agentId) body.agent_id = this.config.agentId;

    const results = await this.request<Mem0SearchResult[]>('POST', '/memories/search/', body);

    // Filter by minimum relevance
    const minScore = this.config.minRelevance || 0.5;
    return (results || []).filter(r => r.score >= minScore);
  }

  /**
   * Get all memories for a user
   */
  async getAll(userId?: string): Promise<Mem0Memory[]> {
    const uid = this.getUserId(userId);
    const params = new URLSearchParams({ user_id: uid });
    if (this.config.agentId) params.set('agent_id', this.config.agentId);

    return this.request<Mem0Memory[]>('GET', `/memories/?${params}`);
  }

  /**
   * Get a specific memory by ID
   */
  async get(memoryId: string): Promise<Mem0Memory> {
    return this.request<Mem0Memory>('GET', `/memories/${memoryId}/`);
  }

  /**
   * Delete a specific memory
   */
  async delete(memoryId: string): Promise<void> {
    await this.request<void>('DELETE', `/memories/${memoryId}/`);
    logger.info(`[mem0] Deleted memory: ${memoryId}`);
  }

  /**
   * Delete all memories for a user
   */
  async deleteAll(userId?: string): Promise<void> {
    const uid = this.getUserId(userId);
    const params = new URLSearchParams({ user_id: uid });
    if (this.config.agentId) params.set('agent_id', this.config.agentId);

    await this.request<void>('DELETE', `/memories/?${params}`);
    logger.info(`[mem0] Deleted all memories for user: ${uid}`);
  }

  /**
   * Update a specific memory's text
   */
  async update(memoryId: string, text: string): Promise<Mem0Memory> {
    return this.request<Mem0Memory>('PUT', `/memories/${memoryId}/`, { text });
  }

  /**
   * Get memory history (versions) for a specific memory
   */
  async history(memoryId: string): Promise<Mem0Memory[]> {
    return this.request<Mem0Memory[]>('GET', `/memories/${memoryId}/history/`);
  }

  // ─── Convenience Methods ───────────────────────────────────

  /**
   * Capture a conversation exchange (user message + assistant response)
   */
  async captureExchange(
    userMessage: string,
    assistantResponse: string,
    userId?: string
  ): Promise<Mem0AddResponse> {
    return this.add([
      { role: 'user', content: userMessage },
      { role: 'assistant', content: assistantResponse },
    ], userId);
  }

  /**
   * Recall relevant memories for a query and format as context string
   */
  async recall(query: string, userId?: string): Promise<string> {
    const results = await this.search(query, userId);
    if (results.length === 0) return '';

    const lines = results.map((r, i) => `${i + 1}. ${r.memory} (relevance: ${(r.score * 100).toFixed(0)}%)`);
    return `[RECALLED MEMORIES]\n${lines.join('\n')}`;
  }

  /**
   * Check if the service is properly configured
   */
  isConfigured(): boolean {
    return !!this.config.apiKey;
  }

  getConfig(): Mem0Config {
    return { ...this.config };
  }

  async cleanup(): Promise<void> {
    this.runtime = null;
  }
}
