import db from "./db.js";
import type { SoullogEvent, QueryRequest, TopicStats } from "./types.js";

export class EventStorage {
  async append(event: SoullogEvent): Promise<void> {
    await db()`
      INSERT INTO soullog.events (id, service, topic, event_type, timestamp,
        identity_id, session_id, jail_id, payload, metadata)
      VALUES (${event.id}, ${event.service}, ${event.topic}, ${event.eventType},
        ${event.timestamp}, ${event.identityId ?? null}, ${event.sessionId ?? null},
        ${event.jailId ?? null}, ${JSON.stringify(event.payload)},
        ${JSON.stringify(event.metadata)})
    `;
  }

  async appendBatch(events: SoullogEvent[]): Promise<void> {
    if (events.length === 0) return;
    const values = events.map((e) => ({
      id: e.id,
      service: e.service,
      topic: e.topic,
      event_type: e.eventType,
      timestamp: e.timestamp,
      identity_id: e.identityId ?? null,
      session_id: e.sessionId ?? null,
      jail_id: e.jailId ?? null,
      payload: JSON.stringify(e.payload),
      metadata: JSON.stringify(e.metadata),
    }));

    await db()`
      INSERT INTO soullog.events ${db()(values)}
    `;
  }

  async query(req: QueryRequest): Promise<SoullogEvent[]> {
    const conditions: string[] = ["1=1"];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (req.topics && req.topics.length > 0) {
      conditions.push(`topic = ANY($${paramIdx})`);
      params.push(req.topics);
      paramIdx++;
    }
    if (req.identityId) {
      conditions.push(`identity_id = $${paramIdx}`);
      params.push(req.identityId);
      paramIdx++;
    }
    if (req.sessionId) {
      conditions.push(`session_id = $${paramIdx}`);
      params.push(req.sessionId);
      paramIdx++;
    }
    if (req.jailId) {
      conditions.push(`jail_id = $${paramIdx}`);
      params.push(req.jailId);
      paramIdx++;
    }
    if (req.eventType) {
      conditions.push(`event_type = $${paramIdx}`);
      params.push(req.eventType);
      paramIdx++;
    }
    if (req.from) {
      conditions.push(`timestamp >= $${paramIdx}`);
      params.push(req.from);
      paramIdx++;
    }
    if (req.to) {
      conditions.push(`timestamp <= $${paramIdx}`);
      params.push(req.to);
      paramIdx++;
    }

    const where = conditions.join(" AND ");
    const offset = req.offset ?? 0;
    const limit = req.limit ?? 100;

    const rows = await db().unsafe(
      `SELECT * FROM soullog.events WHERE ${where} ORDER BY timestamp OFFSET $${paramIdx} LIMIT $${paramIdx + 1}`,
      [...params, offset, limit],
    );

    return rows.map(toEvent);
  }

  async queryByIdentityCost(identityId: string): Promise<{
    totalCostUsd: number;
    totalRequests: number;
  }> {
    const [row] = await db()`
      SELECT
        COALESCE(SUM((payload->>'cost_usd')::numeric), 0)::float AS total_cost_usd,
        COUNT(*)::int AS total_requests
      FROM soullog.events
      WHERE identity_id = ${identityId}
        AND topic = ANY(${["soullog.jail.cost", "soullog.shepherd.cost"]})
        AND payload->>'cost_usd' IS NOT NULL
    `;
    return {
      totalCostUsd: row.totalCostUsd as number,
      totalRequests: row.totalRequests as number,
    };
  }

  async topicStats(topic: string): Promise<TopicStats> {
    const [row] = await db()`
      SELECT
        COUNT(*)::int AS message_count,
        MIN(timestamp) AS oldest_timestamp,
        MAX(timestamp) AS newest_timestamp
      FROM soullog.events
      WHERE topic = ${topic}
    `;
    return {
      topic,
      messageCount: row.messageCount as number,
      oldestTimestamp: row.oldestTimestamp ? toIso(row.oldestTimestamp) : null,
      newestTimestamp: row.newestTimestamp ? toIso(row.newestTimestamp) : null,
    };
  }

  async listTopicNames(): Promise<string[]> {
    const rows = await db()`
      SELECT DISTINCT topic FROM soullog.events ORDER BY topic
    `;
    return rows.map((r) => r.topic as string);
  }
}

function toEvent(row: Record<string, unknown>): SoullogEvent {
  return {
    id: row.id as string,
    service: row.service as string,
    topic: row.topic as string,
    eventType: row.eventType as string,
    timestamp: toIso(row.timestamp),
    identityId: (row.identityId as string) ?? undefined,
    sessionId: (row.sessionId as string) ?? undefined,
    jailId: (row.jailId as string) ?? undefined,
    payload: row.payload,
    metadata: (row.metadata as SoullogEvent["metadata"]) ?? { version: "1.0" },
  };
}

function toIso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return String(v);
}
