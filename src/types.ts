import { z } from "zod";

// ── Event Envelope ─────────────────────────────────────────

export const SoullogEventSchema = z.object({
  id: z.string().uuid(),
  service: z.string().min(1).max(64),
  topic: z.string().min(1).max(128),
  eventType: z.string().min(1).max(128),
  timestamp: z.string().datetime(),
  identityId: z.string().optional(),
  sessionId: z.string().optional(),
  jailId: z.string().optional(),
  payload: z.unknown(),
  metadata: z
    .object({
      version: z.string().default("1.0"),
      sourceIp: z.string().optional(),
      correlationId: z.string().optional(),
    })
    .default({ version: "1.0" }),
});

export type SoullogEvent = z.infer<typeof SoullogEventSchema>;

export const BatchIngestSchema = z.object({
  events: z.array(SoullogEventSchema).min(1).max(1000),
});

export type BatchIngestRequest = z.infer<typeof BatchIngestSchema>;

// ── Query ──────────────────────────────────────────────────

export const QuerySchema = z.object({
  topics: z.array(z.string()).optional(),
  identityId: z.string().optional(),
  sessionId: z.string().optional(),
  jailId: z.string().optional(),
  eventType: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(1000).default(100),
  offset: z.number().int().min(0).default(0),
});

export type QueryRequest = z.infer<typeof QuerySchema>;

// ── Topics ─────────────────────────────────────────────────

export const TOPICS = [
  "soullog.jail.events",
  "soullog.jail.cost",
  "soullog.shepherd.sessions",
  "soullog.shepherd.cost",
  "soullog.shadow.auth",
  "soullog.shadow.balance",
  "soullog.trading.orders",
  "soullog.identity.changes",
  "soullog.system.errors",
] as const;

export type TopicName = (typeof TOPICS)[number] | string;

// ── Topic Stats ────────────────────────────────────────────

export interface TopicStats {
  topic: string;
  messageCount: number;
  oldestTimestamp: string | null;
  newestTimestamp: string | null;
}

// ── API Response ───────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  hint?: string;
}

export function ok<T>(data: T): ApiResponse<T> {
  return { success: true, data };
}

export function err(error: string, hint?: string): ApiResponse {
  return { success: false, error, hint };
}
