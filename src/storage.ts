import fs from "fs";
import path from "path";
import type { Config } from "./config.js";
import { eventsDir, topicDir } from "./config.js";
import type { SoullogEvent, QueryRequest, TopicStats } from "./types.js";

export class EventStorage {
  constructor(private config: Config) {}

  append(event: SoullogEvent): void {
    const dir = topicDir(this.config, event.topic);
    fs.mkdirSync(dir, { recursive: true });

    const date = event.timestamp.slice(0, 10); // YYYY-MM-DD
    const filePath = path.join(dir, `${date}.jsonl`);
    fs.appendFileSync(filePath, JSON.stringify(event) + "\n");
  }

  appendBatch(events: SoullogEvent[]): void {
    // Group by topic+date for efficient writes
    const groups = new Map<string, SoullogEvent[]>();
    for (const event of events) {
      const date = event.timestamp.slice(0, 10);
      const key = `${event.topic}::${date}`;
      const list = groups.get(key) || [];
      list.push(event);
      groups.set(key, list);
    }

    for (const [key, batch] of groups) {
      const [topic, date] = key.split("::");
      const dir = topicDir(this.config, topic);
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, `${date}.jsonl`);
      const lines = batch.map((e) => JSON.stringify(e)).join("\n") + "\n";
      fs.appendFileSync(filePath, lines);
    }
  }

  query(req: QueryRequest): SoullogEvent[] {
    const baseDir = eventsDir(this.config);
    if (!fs.existsSync(baseDir)) return [];

    const topics = req.topics || this.listTopicNames();
    let events: SoullogEvent[] = [];

    for (const topic of topics) {
      const dir = topicDir(this.config, topic);
      if (!fs.existsSync(dir)) continue;

      const files = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".jsonl"))
        .sort();

      for (const file of files) {
        // Date range filter on filename
        const fileDate = file.replace(".jsonl", "");
        if (req.from && fileDate < req.from.slice(0, 10)) continue;
        if (req.to && fileDate > req.to.slice(0, 10)) continue;

        const content = fs.readFileSync(path.join(dir, file), "utf-8");
        for (const line of content.split("\n")) {
          if (!line.trim()) continue;
          try {
            const event: SoullogEvent = JSON.parse(line);
            if (this.matchesFilters(event, req)) {
              events.push(event);
            }
          } catch {
            // Skip malformed lines
          }
        }
      }
    }

    // Sort by timestamp
    events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    // Apply offset + limit
    return events.slice(req.offset || 0, (req.offset || 0) + (req.limit || 100));
  }

  queryByIdentityCost(identityId: string): {
    totalCostUsd: number;
    totalRequests: number;
  } {
    const costEvents = this.query({
      topics: ["soullog.jail.cost", "soullog.shepherd.cost"],
      identityId,
      limit: 10000,
      offset: 0,
    });

    let totalCostUsd = 0;
    let totalRequests = 0;
    for (const event of costEvents) {
      const payload = event.payload as Record<string, unknown>;
      if (typeof payload?.cost_usd === "number") {
        totalCostUsd += payload.cost_usd;
        totalRequests += 1;
      }
    }
    return { totalCostUsd, totalRequests };
  }

  topicStats(topic: string): TopicStats {
    const dir = topicDir(this.config, topic);
    if (!fs.existsSync(dir)) {
      return { topic, messageCount: 0, oldestTimestamp: null, newestTimestamp: null };
    }

    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".jsonl"))
      .sort();

    let messageCount = 0;
    let oldestTimestamp: string | null = null;
    let newestTimestamp: string | null = null;

    for (const file of files) {
      const content = fs.readFileSync(path.join(dir, file), "utf-8");
      for (const line of content.split("\n")) {
        if (!line.trim()) continue;
        messageCount++;
        try {
          const event: SoullogEvent = JSON.parse(line);
          if (!oldestTimestamp || event.timestamp < oldestTimestamp) {
            oldestTimestamp = event.timestamp;
          }
          if (!newestTimestamp || event.timestamp > newestTimestamp) {
            newestTimestamp = event.timestamp;
          }
        } catch {
          // Skip
        }
      }
    }

    return { topic, messageCount, oldestTimestamp, newestTimestamp };
  }

  listTopicNames(): string[] {
    const baseDir = eventsDir(this.config);
    if (!fs.existsSync(baseDir)) return [];
    return this.scanTopicDirs(baseDir, "");
  }

  private scanTopicDirs(dir: string, prefix: string): string[] {
    const topics: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const subPrefix = prefix ? `${prefix}.${entry.name}` : entry.name;
        // Check if this dir has .jsonl files
        const subDir = path.join(dir, entry.name);
        const hasFiles = fs
          .readdirSync(subDir)
          .some((f) => f.endsWith(".jsonl"));
        if (hasFiles) {
          topics.push(subPrefix);
        }
        // Recurse
        topics.push(...this.scanTopicDirs(subDir, subPrefix));
      }
    }
    return topics;
  }

  private matchesFilters(event: SoullogEvent, req: QueryRequest): boolean {
    if (req.identityId && event.identityId !== req.identityId) return false;
    if (req.sessionId && event.sessionId !== req.sessionId) return false;
    if (req.jailId && event.jailId !== req.jailId) return false;
    if (req.eventType && event.eventType !== req.eventType) return false;
    if (req.from && event.timestamp < req.from) return false;
    if (req.to && event.timestamp > req.to) return false;
    return true;
  }
}
