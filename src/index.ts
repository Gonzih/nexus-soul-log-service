import express from "express";
import { loadConfig } from "./config.js";
import { initDb } from "./db.js";
import { runMigrations } from "./migrate.js";
import { EventStorage } from "./storage.js";
import { KafkaManager } from "./kafka.js";
import { healthRouter } from "./routes/health.js";
import { ingestRouter } from "./routes/ingest.js";
import { queryRouter } from "./routes/query.js";
import { streamRouter } from "./routes/stream.js";
import { topicsRouter } from "./routes/topics.js";
import { openApiSpec } from "./openapi.js";

const config = loadConfig();
const sql = initDb(config);
const storage = new EventStorage();
const kafka = new KafkaManager(config);
const startTime = Date.now();

const app = express();
app.use(express.json({ limit: "5mb" }));

app.use(healthRouter(config, storage, kafka, startTime));
app.use(ingestRouter(storage, kafka));
app.use(queryRouter(storage));
app.use(streamRouter(storage));
app.use(topicsRouter(storage, kafka));

app.get("/openapi.json", (_req, res) => {
  res.json(openApiSpec());
});

async function start() {
  // Initialize database schema
  await runMigrations(sql);

  // Try to connect to Kafka (non-blocking — runs in local-only mode if unavailable)
  const kafkaConnected = await kafka.connect();
  if (kafkaConnected) {
    await kafka.ensureTopics();
  }

  app.listen(config.port, config.host, () => {
    console.log(`[soullog] listening on ${config.host}:${config.port}`);
    console.log(`[soullog] kafka: ${kafkaConnected ? "connected" : "local-only mode"}`);
    console.log(`[soullog] data dir: ${config.dataDir}`);
  });
}

start().catch((e) => {
  console.error("[soullog] Fatal:", e);
  process.exit(1);
});
