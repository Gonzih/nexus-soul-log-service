import path from "path";

export interface Config {
  port: number;
  host: string;
  kafkaBrokers: string[];
  kafkaClientId: string;
  databaseUrl: string;
  dataDir: string;
  logLevel: string;
  retentionDays: number;
  defaultPartitions: number;
}

export function loadConfig(): Config {
  const brokersStr = process.env.KAFKA_BROKERS || "localhost:9092";
  return {
    port: parseInt(process.env.PORT || "8086", 10),
    host: process.env.HOST || "0.0.0.0",
    kafkaBrokers: brokersStr.split(",").map((b) => b.trim()),
    kafkaClientId: process.env.KAFKA_CLIENT_ID || "soullog",
    databaseUrl: process.env.DATABASE_URL || "postgres://amai_admin:dev-password@localhost:5432/amai",
    dataDir: process.env.DATA_DIR || "./data",
    logLevel: process.env.LOG_LEVEL || "info",
    retentionDays: parseInt(process.env.RETENTION_DAYS || "30", 10),
    defaultPartitions: parseInt(process.env.DEFAULT_PARTITIONS || "6", 10),
  };
}

export function eventsDir(config: Config): string {
  return path.join(config.dataDir, "events");
}

export function topicDir(config: Config, topic: string): string {
  return path.join(eventsDir(config), topic.replace(/\./g, "/"));
}
