import { Router } from "express";
import type { EventStorage } from "../storage.js";
import type { KafkaManager } from "../kafka.js";
import { SoullogEventSchema, BatchIngestSchema, ok, err } from "../types.js";

export function ingestRouter(
  storage: EventStorage,
  kafka: KafkaManager,
): Router {
  const router = Router();

  router.post("/ingest", async (req, res) => {
    const parsed = SoullogEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(err("Invalid event", parsed.error.message));
      return;
    }

    const event = parsed.data;

    // Store locally
    await storage.append(event);

    // Forward to Kafka (async, best-effort)
    kafka.send(event).catch(() => {});

    res.status(201).json(ok({ id: event.id, topic: event.topic }));
  });

  router.post("/ingest/batch", async (req, res) => {
    const parsed = BatchIngestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(err("Invalid batch", parsed.error.message));
      return;
    }

    const { events } = parsed.data;

    // Store locally
    await storage.appendBatch(events);

    // Forward to Kafka (async, best-effort)
    kafka.sendBatch(events).catch(() => {});

    res.status(201).json(
      ok({
        ingested: events.length,
        topics: [...new Set(events.map((e) => e.topic))],
      }),
    );
  });

  return router;
}
