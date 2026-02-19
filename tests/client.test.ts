import { describe, it, expect } from "vitest";
import { SoullogClient } from "../src/client.js";

describe("SoullogClient", () => {
  it("maps event types to correct topics", () => {
    const client = new SoullogClient("http://localhost:8086", "test-service");

    expect(client.topicFor("jail.created")).toBe("soullog.jail.events");
    expect(client.topicFor("jail.cost")).toBe("soullog.jail.cost");
    expect(client.topicFor("session.started")).toBe("soullog.shepherd.sessions");
    expect(client.topicFor("shadow.login")).toBe("soullog.shadow.auth");
    expect(client.topicFor("balance.deposit")).toBe("soullog.shadow.balance");
    expect(client.topicFor("order.created")).toBe("soullog.trading.orders");
    expect(client.topicFor("identity.registered")).toBe("soullog.identity.changes");
    expect(client.topicFor("system.error")).toBe("soullog.system.errors");
  });

  it("falls back to service-specific topic for unknown events", () => {
    const client = new SoullogClient("http://localhost:8086", "my-service");
    expect(client.topicFor("unknown.event")).toBe("soullog.my-service.events");
  });
});
