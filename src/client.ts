import { v4 as uuid } from "uuid";
import type { SoullogEvent } from "./types.js";

const TOPIC_MAP: Record<string, string> = {
  "jail.created": "soullog.jail.events",
  "jail.started": "soullog.jail.events",
  "jail.stopped": "soullog.jail.events",
  "jail.destroyed": "soullog.jail.events",
  "jail.cost": "soullog.jail.cost",
  "session.created": "soullog.shepherd.sessions",
  "session.started": "soullog.shepherd.sessions",
  "session.stopped": "soullog.shepherd.sessions",
  "session.budget_exceeded": "soullog.shepherd.sessions",
  "shepherd.cost": "soullog.shepherd.cost",
  "shadow.login": "soullog.shadow.auth",
  "shadow.signup": "soullog.shadow.auth",
  "shadow.sign": "soullog.shadow.auth",
  "balance.deposit": "soullog.shadow.balance",
  "balance.debit": "soullog.shadow.balance",
  "balance.credit": "soullog.shadow.balance",
  "order.created": "soullog.trading.orders",
  "order.cancelled": "soullog.trading.orders",
  "order.filled": "soullog.trading.orders",
  "identity.registered": "soullog.identity.changes",
  "identity.updated": "soullog.identity.changes",
  "identity.key_added": "soullog.identity.changes",
  "system.error": "soullog.system.errors",
  "system.health": "soullog.system.errors",
};

export class SoullogClient {
  constructor(
    private baseUrl: string,
    private service: string,
  ) {}

  topicFor(eventType: string): string {
    return TOPIC_MAP[eventType] || `soullog.${this.service}.events`;
  }

  async emit(
    eventType: string,
    payload: unknown,
    context?: {
      identityId?: string;
      sessionId?: string;
      jailId?: string;
      correlationId?: string;
    },
  ): Promise<void> {
    const event: SoullogEvent = {
      id: uuid(),
      service: this.service,
      topic: this.topicFor(eventType),
      eventType,
      timestamp: new Date().toISOString(),
      identityId: context?.identityId,
      sessionId: context?.sessionId,
      jailId: context?.jailId,
      payload,
      metadata: {
        version: "1.0",
        correlationId: context?.correlationId,
      },
    };

    try {
      await fetch(`${this.baseUrl}/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      });
    } catch {
      // Fire and forget — don't block caller
    }
  }

  async emitBatch(
    events: Array<{
      eventType: string;
      payload: unknown;
      context?: {
        identityId?: string;
        sessionId?: string;
        jailId?: string;
        correlationId?: string;
      };
    }>,
  ): Promise<void> {
    const soullogEvents: SoullogEvent[] = events.map((e) => ({
      id: uuid(),
      service: this.service,
      topic: this.topicFor(e.eventType),
      eventType: e.eventType,
      timestamp: new Date().toISOString(),
      identityId: e.context?.identityId,
      sessionId: e.context?.sessionId,
      jailId: e.context?.jailId,
      payload: e.payload,
      metadata: {
        version: "1.0",
        correlationId: e.context?.correlationId,
      },
    }));

    try {
      await fetch(`${this.baseUrl}/ingest/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: soullogEvents }),
      });
    } catch {
      // Fire and forget
    }
  }
}
