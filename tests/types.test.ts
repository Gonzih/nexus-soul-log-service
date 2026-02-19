import { describe, it, expect } from "vitest";
import {
  SoullogEventSchema,
  BatchIngestSchema,
  QuerySchema,
  TOPICS,
  ok,
  err,
} from "../src/types.js";

describe("SoullogEventSchema", () => {
  it("validates a complete event", () => {
    const valid = {
      id: "550e8400-e29b-41d4-a716-446655440000",
      service: "agent-jail",
      topic: "soullog.jail.events",
      eventType: "jail.created",
      timestamp: "2026-02-04T12:00:00Z",
      identityId: "agent-1",
      payload: { jail_id: "jail_abc123" },
      metadata: { version: "1.0" },
    };
    expect(SoullogEventSchema.safeParse(valid).success).toBe(true);
  });

  it("validates event with minimal fields", () => {
    const minimal = {
      id: "550e8400-e29b-41d4-a716-446655440000",
      service: "test",
      topic: "soullog.test",
      eventType: "test.event",
      timestamp: "2026-02-04T12:00:00Z",
      payload: null,
    };
    expect(SoullogEventSchema.safeParse(minimal).success).toBe(true);
  });

  it("rejects missing required fields", () => {
    expect(SoullogEventSchema.safeParse({}).success).toBe(false);
    expect(SoullogEventSchema.safeParse({ id: "abc" }).success).toBe(false);
  });

  it("rejects invalid UUID", () => {
    const invalid = {
      id: "not-a-uuid",
      service: "test",
      topic: "t",
      eventType: "e",
      timestamp: "2026-02-04T12:00:00Z",
      payload: null,
    };
    expect(SoullogEventSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects invalid timestamp", () => {
    const invalid = {
      id: "550e8400-e29b-41d4-a716-446655440000",
      service: "test",
      topic: "t",
      eventType: "e",
      timestamp: "not-a-date",
      payload: null,
    };
    expect(SoullogEventSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("BatchIngestSchema", () => {
  it("validates batch of events", () => {
    const events = [
      {
        id: "550e8400-e29b-41d4-a716-446655440000",
        service: "test",
        topic: "soullog.test",
        eventType: "test",
        timestamp: "2026-02-04T12:00:00Z",
        payload: {},
      },
    ];
    expect(BatchIngestSchema.safeParse({ events }).success).toBe(true);
  });

  it("rejects empty batch", () => {
    expect(BatchIngestSchema.safeParse({ events: [] }).success).toBe(false);
  });
});

describe("QuerySchema", () => {
  it("validates query with defaults", () => {
    const result = QuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(100);
      expect(result.data.offset).toBe(0);
    }
  });

  it("validates query with all fields", () => {
    const query = {
      topics: ["soullog.jail.events"],
      identityId: "agent-1",
      sessionId: "sess_abc",
      jailId: "jail_abc",
      eventType: "jail.created",
      from: "2026-01-01T00:00:00Z",
      to: "2026-02-01T00:00:00Z",
      limit: 50,
      offset: 10,
    };
    expect(QuerySchema.safeParse(query).success).toBe(true);
  });

  it("rejects limit above 1000", () => {
    expect(QuerySchema.safeParse({ limit: 2000 }).success).toBe(false);
  });
});

describe("TOPICS", () => {
  it("has expected default topics", () => {
    expect(TOPICS).toContain("soullog.jail.events");
    expect(TOPICS).toContain("soullog.jail.cost");
    expect(TOPICS).toContain("soullog.shepherd.sessions");
    expect(TOPICS).toContain("soullog.shadow.auth");
    expect(TOPICS).toContain("soullog.shadow.balance");
    expect(TOPICS).toContain("soullog.trading.orders");
    expect(TOPICS).toContain("soullog.identity.changes");
    expect(TOPICS).toContain("soullog.system.errors");
    expect(TOPICS.length).toBe(9);
  });
});

describe("API response helpers", () => {
  it("ok() wraps data", () => {
    const resp = ok({ count: 42 });
    expect(resp.success).toBe(true);
    expect(resp.data).toEqual({ count: 42 });
  });

  it("err() wraps error", () => {
    const resp = err("bad request", "check format");
    expect(resp.success).toBe(false);
    expect(resp.error).toBe("bad request");
    expect(resp.hint).toBe("check format");
  });
});
