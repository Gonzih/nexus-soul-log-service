import { Router } from "express";
import type { EventStorage } from "../storage.js";
import type { KafkaManager } from "../kafka.js";
import { ok, err } from "../types.js";

function param(req: { params: Record<string, string | string[]> }, key: string): string {
  const v = req.params[key];
  return Array.isArray(v) ? v[0] : v;
}

export function topicsRouter(
  storage: EventStorage,
  kafka: KafkaManager,
): Router {
  const router = Router();

  router.get("/topics", async (_req, res) => {
    const localTopics = await storage.listTopicNames();
    const kafkaTopics = await kafka.listTopics();
    const all = [...new Set([...localTopics, ...kafkaTopics])].sort();
    res.json(ok({ topics: all, count: all.length }));
  });

  router.post("/topics", async (req, res) => {
    const { topic, partitions } = req.body as {
      topic?: string;
      partitions?: number;
    };
    if (!topic || typeof topic !== "string") {
      res.status(400).json(err("topic is required"));
      return;
    }

    const created = await kafka.createTopic(topic, partitions);
    res.status(201).json(ok({ topic, created }));
  });

  router.get("/topics/:topic/stats", async (req, res) => {
    const topic = param(req, "topic");
    const stats = await storage.topicStats(topic);
    res.json(ok(stats));
  });

  return router;
}
