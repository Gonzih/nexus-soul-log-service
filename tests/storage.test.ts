import { describe, it, expect, beforeEach } from "vitest";
import { EventStorage } from "../src/storage.js";
import type { Config } from "../src/config.js";
import type { SoullogEvent } from "../src/types.js";
import fs from "fs";
import os from "os";
import path from "path";

function tmpConfig(): Config {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "soullog-test-"));
  return {
    port: 8086,
    host: "localhost",
    kafkaBrokers: ["localhost:9092"],
    kafkaClientId: "test",
    dataDir,
    logLevel: "error",
    retentionDays: 30,
    defaultPartitions: 1,
  };
}

function makeEvent(
  overrides: Partial<SoullogEvent> = {},
): SoullogEvent {
  return {
    id: crypto.randomUUID(),
    service: "test-service",
    topic: "soullog.test.events",
    eventType: "test.created",
    timestamp: "2026-02-04T12:00:00.000Z",
    payload: { data: "hello" },
    metadata: { version: "1.0" },
    ...overrides,
  };
}

describe("EventStorage", () => {
  let storage: EventStorage;

  beforeEach(() => {
    storage = new EventStorage(tmpConfig());
  });

  it("appends and queries an event", () => {
    const event = makeEvent();
    storage.append(event);

    const results = storage.query({ topics: ["soullog.test.events"], limit: 10, offset: 0 });
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(event.id);
    expect(results[0].eventType).toBe("test.created");
  });

  it("appends batch of events", () => {
    const events = [
      makeEvent({ id: crypto.randomUUID(), eventType: "test.a" }),
      makeEvent({ id: crypto.randomUUID(), eventType: "test.b" }),
      makeEvent({ id: crypto.randomUUID(), eventType: "test.c" }),
    ];
    storage.appendBatch(events);

    const results = storage.query({ topics: ["soullog.test.events"], limit: 10, offset: 0 });
    expect(results).toHaveLength(3);
  });

  it("filters by identityId", () => {
    storage.append(makeEvent({ identityId: "agent-1" }));
    storage.append(makeEvent({ identityId: "agent-2" }));
    storage.append(makeEvent({ identityId: "agent-1" }));

    const results = storage.query({ identityId: "agent-1", limit: 10, offset: 0 });
    expect(results).toHaveLength(2);
  });

  it("filters by sessionId", () => {
    storage.append(makeEvent({ sessionId: "sess_aaa" }));
    storage.append(makeEvent({ sessionId: "sess_bbb" }));

    const results = storage.query({ sessionId: "sess_aaa", limit: 10, offset: 0 });
    expect(results).toHaveLength(1);
  });

  it("filters by jailId", () => {
    storage.append(makeEvent({ jailId: "jail_123" }));
    storage.append(makeEvent({ jailId: "jail_456" }));

    const results = storage.query({ jailId: "jail_123", limit: 10, offset: 0 });
    expect(results).toHaveLength(1);
  });

  it("filters by eventType", () => {
    storage.append(makeEvent({ eventType: "jail.created" }));
    storage.append(makeEvent({ eventType: "jail.stopped" }));

    const results = storage.query({
      eventType: "jail.created",
      limit: 10,
      offset: 0,
    });
    expect(results).toHaveLength(1);
  });

  it("respects limit and offset", () => {
    for (let i = 0; i < 5; i++) {
      storage.append(
        makeEvent({
          id: crypto.randomUUID(),
          timestamp: `2026-02-04T12:0${i}:00.000Z`,
        }),
      );
    }

    const page1 = storage.query({ limit: 2, offset: 0 });
    expect(page1).toHaveLength(2);

    const page2 = storage.query({ limit: 2, offset: 2 });
    expect(page2).toHaveLength(2);

    const page3 = storage.query({ limit: 2, offset: 4 });
    expect(page3).toHaveLength(1);
  });

  it("sorts by timestamp", () => {
    storage.append(makeEvent({ timestamp: "2026-02-04T15:00:00.000Z" }));
    storage.append(makeEvent({ timestamp: "2026-02-04T10:00:00.000Z" }));
    storage.append(makeEvent({ timestamp: "2026-02-04T12:00:00.000Z" }));

    const results = storage.query({ limit: 10, offset: 0 });
    expect(results[0].timestamp).toBe("2026-02-04T10:00:00.000Z");
    expect(results[2].timestamp).toBe("2026-02-04T15:00:00.000Z");
  });

  it("queries across multiple topics", () => {
    storage.append(makeEvent({ topic: "soullog.jail.events" }));
    storage.append(makeEvent({ topic: "soullog.jail.cost" }));
    storage.append(makeEvent({ topic: "soullog.shadow.auth" }));

    const results = storage.query({
      topics: ["soullog.jail.events", "soullog.jail.cost"],
      limit: 10,
      offset: 0,
    });
    expect(results).toHaveLength(2);
  });

  it("returns empty for nonexistent topic", () => {
    const results = storage.query({
      topics: ["soullog.nonexistent"],
      limit: 10,
      offset: 0,
    });
    expect(results).toHaveLength(0);
  });

  it("computes cost by identity", () => {
    storage.append(
      makeEvent({
        topic: "soullog.jail.cost",
        identityId: "agent-1",
        payload: { cost_usd: 0.05 },
      }),
    );
    storage.append(
      makeEvent({
        topic: "soullog.jail.cost",
        identityId: "agent-1",
        payload: { cost_usd: 0.03 },
      }),
    );
    storage.append(
      makeEvent({
        topic: "soullog.jail.cost",
        identityId: "agent-2",
        payload: { cost_usd: 0.10 },
      }),
    );

    const result = storage.queryByIdentityCost("agent-1");
    expect(result.totalRequests).toBe(2);
    expect(Math.abs(result.totalCostUsd - 0.08)).toBeLessThan(0.001);
  });

  it("returns topic stats", () => {
    storage.append(makeEvent({ topic: "soullog.jail.events", timestamp: "2026-02-04T10:00:00.000Z" }));
    storage.append(makeEvent({ topic: "soullog.jail.events", timestamp: "2026-02-04T15:00:00.000Z" }));

    const stats = storage.topicStats("soullog.jail.events");
    expect(stats.messageCount).toBe(2);
    expect(stats.oldestTimestamp).toBe("2026-02-04T10:00:00.000Z");
    expect(stats.newestTimestamp).toBe("2026-02-04T15:00:00.000Z");
  });

  it("lists topic names", () => {
    storage.append(makeEvent({ topic: "soullog.jail.events" }));
    storage.append(makeEvent({ topic: "soullog.shadow.auth" }));

    const topics = storage.listTopicNames();
    expect(topics).toContain("soullog.jail.events");
    expect(topics).toContain("soullog.shadow.auth");
  });
});
