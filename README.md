# @elizaos/plugin-mem0

Persistent long-term memory for ElizaOS agents. Only needs a Mem0 API key — no local vector DB, no infra.

## What It Does

Your agent remembers things across sessions, restarts, and context windows.

| Component | What It Does |
|-----------|-------------|
| **Auto-Recall** (provider) | Before every response, searches Mem0 for relevant memories and injects them into context |
| **Auto-Capture** (evaluator) | After every meaningful exchange, sends it to Mem0 for automatic fact extraction |
| **REMEMBER** (action) | "Remember my credit score is 680" → explicit save |
| **RECALL** (action) | "What do you remember about my disputes?" → explicit search |
| **FORGET** (action) | "Forget everything about me" → delete memories |

## Setup

1. Get an API key from [dashboard.mem0.ai](https://dashboard.mem0.ai)
2. Add to `.env`:

```env
MEM0_API_KEY=m0-xxxxxxxxxxxx
```

3. Add plugin to your agent:

```ts
import mem0Plugin from './plugin-mem0/src/index.ts';

export const projectAgent: ProjectAgent = {
  character,
  plugins: [mem0Plugin],
};
```

## Configuration

Optional — configure via character settings:

```ts
export const character: Character = {
  name: 'MyAgent',
  settings: {
    mem0: {
      autoCapture: true,        // Auto-save facts (default: true)
      autoRecall: true,         // Auto-search before responses (default: true)
      minRelevance: 0.5,        // Minimum match score 0-1 (default: 0.5)
      maxRecallResults: 10,     // Max memories in context (default: 10)
      defaultUserId: 'user1',   // Default user scope
      agentId: 'my-agent',      // Optional agent scope
    },
  },
};
```

## How It Works

### Auto-Recall (before every response)
```
User: "Should I dispute my Amex?"
                │
                ▼
   mem0Provider searches: "dispute Amex"
                │
                ▼
   [RECALLED MEMORIES]
   1. Credit score is 680 with 3 collections (92% match)
   2. Prefers FCRA § 611 disputes (87% match)
   3. Amex balance is $4,200, 90 days late (85% match)
                │
                ▼
   Agent responds with full context
```

### Auto-Capture (after every exchange)
```
User: "I just got approved for a Capital One card with $5K limit"
                │
                ▼
   autoCaptureEvaluator sends to Mem0
                │
                ▼
   Mem0 extracts: "User has Capital One card, $5K limit"
   (stored permanently, searchable forever)
```

### Explicit Actions

```
User: "Remember that I'm self-employed, LLC formed in Texas"
Agent: Saved to memory:
       • User is self-employed
       • LLC formed in Texas

User: "What do you know about my business?"
Agent: Recalled 2 memories:
       1. User is self-employed (95% match)
       2. LLC formed in Texas (91% match)

User: "Forget my business info"
Agent: Deleted 2 memories:
       • User is self-employed
       • LLC formed in Texas
```

## Programmatic Access

```ts
const mem0 = runtime.getService('mem0') as Mem0Service;

// Save
await mem0.remember('User prefers conservative risk', 'user123');

// Search
const results = await mem0.search('risk preferences', 'user123');

// Get context string for injection
const context = await mem0.recall('What are user preferences?', 'user123');

// Capture full exchange
await mem0.captureExchange(
  'What is my credit score?',
  'Based on your profile, your score is approximately 680.',
  'user123'
);

// Get all memories
const all = await mem0.getAll('user123');

// Delete
await mem0.delete(memoryId);
await mem0.deleteAll('user123');

// Update
await mem0.update(memoryId, 'Updated fact text');

// History
const versions = await mem0.history(memoryId);
```

## Architecture

```
┌─────────────────────────────────────────────┐
│              ElizaOS Agent                  │
│                                             │
│  ┌─ mem0Provider (auto-recall) ──────────┐ │
│  │  Runs before every response            │ │
│  │  Searches Mem0 → injects context       │ │
│  └────────────────────────────────────────┘ │
│                                             │
│  ┌─ autoCaptureEvaluator ────────────────┐ │
│  │  Runs after every exchange             │ │
│  │  Sends to Mem0 → auto-extracts facts   │ │
│  └────────────────────────────────────────┘ │
│                                             │
│  ┌─ Actions ─────────────────────────────┐ │
│  │  REMEMBER → explicit save              │ │
│  │  RECALL   → explicit search            │ │
│  │  FORGET   → explicit delete            │ │
│  └────────────────────────────────────────┘ │
│                                             │
│  ┌─ Mem0Service ─────────────────────────┐ │
│  │  HTTP client for Mem0 API              │ │
│  │  add / search / get / delete / update  │ │
│  └─────────────┬─────────────────────────┘ │
│                │                            │
└────────────────┼────────────────────────────┘
                 │ HTTPS
                 ▼
         ┌──────────────┐
         │   Mem0 API   │
         │  (cloud)     │
         └──────────────┘
```

## Per-User Isolation

Memories are scoped by `user_id`. Each user talking to your agent gets their own memory namespace. The plugin auto-extracts `userId` from the ElizaOS message context.

## Deduplication

Mem0 handles this automatically. If you save "credit score is 680" twice, it returns `NOOP` the second time. If you save "credit score is 720", it returns `UPDATE` and replaces the old fact.

## License

MIT
