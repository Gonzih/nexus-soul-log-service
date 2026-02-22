import { Router } from "express";
import type { EventStorage } from "../storage.js";

function param(req: { params: Record<string, string | string[]> }, key: string): string {
  const v = req.params[key];
  return Array.isArray(v) ? v[0] : v;
}

export function streamRouter(storage: EventStorage): Router {
  const router = Router();

  // SSE stream — polls storage for new events
  router.get("/stream", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const topic = (req.query as Record<string, string>).topic;
    const identityId = (req.query as Record<string, string>).identityId;
    const sessionId = (req.query as Record<string, string>).sessionId;

    let lastTimestamp = new Date().toISOString();

    const interval = setInterval(async () => {
      const events = await storage.query({
        topics: topic ? [topic] : undefined,
        identityId,
        sessionId,
        from: lastTimestamp,
        limit: 100,
        offset: 0,
      });

      for (const event of events) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
        if (event.timestamp > lastTimestamp) {
          lastTimestamp = event.timestamp;
        }
      }
    }, 2000);

    req.on("close", () => {
      clearInterval(interval);
    });
  });

  router.get("/stream/:topic", (req, res) => {
    const topic = param(req, "topic");
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    let lastTimestamp = new Date().toISOString();

    const interval = setInterval(async () => {
      const events = await storage.query({
        topics: [topic],
        from: lastTimestamp,
        limit: 100,
        offset: 0,
      });

      for (const event of events) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
        if (event.timestamp > lastTimestamp) {
          lastTimestamp = event.timestamp;
        }
      }
    }, 2000);

    req.on("close", () => {
      clearInterval(interval);
    });
  });

  return router;
}
