import { describe, it, expect } from "vitest";
import { loadConfig, eventsDir, topicDir } from "../src/config.js";

describe("Config", () => {
  it("loads default config", () => {
    const config = loadConfig();
    expect(config.port).toBe(8086);
    expect(config.host).toBe("0.0.0.0");
    expect(config.kafkaBrokers).toEqual(["localhost:9092"]);
    expect(config.kafkaClientId).toBe("soullog");
    expect(config.dataDir).toBe("./data");
    expect(config.retentionDays).toBe(30);
    expect(config.defaultPartitions).toBe(6);
  });

  it("computes path helpers", () => {
    const config = loadConfig();
    config.dataDir = "/tmp/soullog";

    expect(eventsDir(config)).toBe("/tmp/soullog/events");
    expect(topicDir(config, "soullog.jail.events")).toBe(
      "/tmp/soullog/events/soullog/jail/events",
    );
  });
});
