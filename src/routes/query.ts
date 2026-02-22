import { Router } from "express";
import type { EventStorage } from "../storage.js";
import { QuerySchema, ok, err } from "../types.js";

function param(req: { params: Record<string, string | string[]> }, key: string): string {
  const v = req.params[key];
  return Array.isArray(v) ? v[0] : v;
}

export function queryRouter(storage: EventStorage): Router {
  const router = Router();

  router.post("/query", async (req, res) => {
    const parsed = QuerySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(err("Invalid query", parsed.error.message));
      return;
    }

    const events = await storage.query(parsed.data);
    res.json(
      ok({
        events,
        count: events.length,
        query: parsed.data,
      }),
    );
  });

  router.get("/query/cost/:identityId", async (req, res) => {
    const identityId = param(req, "identityId");
    const result = await storage.queryByIdentityCost(identityId);
    res.json(ok(result));
  });

  router.get("/query/session/:sessionId", async (req, res) => {
    const sessionId = param(req, "sessionId");
    const events = await storage.query({
      sessionId,
      limit: 1000,
      offset: 0,
    });
    res.json(ok({ events, count: events.length }));
  });

  router.get("/query/jail/:jailId", async (req, res) => {
    const jailId = param(req, "jailId");
    const events = await storage.query({
      jailId,
      limit: 1000,
      offset: 0,
    });
    res.json(ok({ events, count: events.length }));
  });

  return router;
}
