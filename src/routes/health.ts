import { Router } from "express";
import type { Config } from "../config.js";
import type { EventStorage } from "../storage.js";
import type { KafkaManager } from "../kafka.js";

export function healthRouter(
  config: Config,
  storage: EventStorage,
  kafka: KafkaManager,
  startTime: number,
): Router {
  const router = Router();

  router.get("/health", async (_req, res) => {
    const uptimeSecs = Math.floor((Date.now() - startTime) / 1000);
    const topics = await storage.listTopicNames();
    res.json({
      success: true,
      data: {
        status: "ok",
        service: "soullog",
        version: "0.1.0",
        uptime_secs: uptimeSecs,
        kafka_connected: kafka.isConnected(),
        kafka_brokers: config.kafkaBrokers,
        topics_count: topics.length,
        topics,
      },
    });
  });

  return router;
}
