import { Kafka, Producer, Consumer, logLevel, Admin } from "kafkajs";
import type { Config } from "./config.js";
import type { SoullogEvent } from "./types.js";
import { TOPICS } from "./types.js";

export class KafkaManager {
  private kafka: Kafka;
  private producer: Producer | null = null;
  private consumer: Consumer | null = null;
  private admin: Admin | null = null;
  private connected = false;

  constructor(private config: Config) {
    this.kafka = new Kafka({
      clientId: config.kafkaClientId,
      brokers: config.kafkaBrokers,
      logLevel: logLevel.WARN,
      retry: { retries: 3 },
      connectionTimeout: 5000,
      requestTimeout: 10000,
    });
  }

  async connect(): Promise<boolean> {
    try {
      this.producer = this.kafka.producer({
        allowAutoTopicCreation: true,
      });
      await this.producer.connect();
      this.connected = true;
      console.log("[soullog] Kafka producer connected");
      return true;
    } catch (e) {
      console.warn(
        `[soullog] Kafka unavailable: ${e instanceof Error ? e.message : e}. Running in local-only mode.`,
      );
      this.connected = false;
      return false;
    }
  }

  async disconnect(): Promise<void> {
    if (this.producer) await this.producer.disconnect().catch(() => {});
    if (this.consumer) await this.consumer.disconnect().catch(() => {});
    if (this.admin) await this.admin.disconnect().catch(() => {});
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  async send(event: SoullogEvent): Promise<void> {
    if (!this.connected || !this.producer) return;
    await this.producer.send({
      topic: event.topic,
      messages: [
        {
          key: event.identityId || event.id,
          value: JSON.stringify(event),
          timestamp: new Date(event.timestamp).getTime().toString(),
        },
      ],
    });
  }

  async sendBatch(events: SoullogEvent[]): Promise<void> {
    if (!this.connected || !this.producer) return;

    const topicMessages = new Map<string, Array<{ key: string; value: string; timestamp: string }>>();
    for (const event of events) {
      const msgs = topicMessages.get(event.topic) || [];
      msgs.push({
        key: event.identityId || event.id,
        value: JSON.stringify(event),
        timestamp: new Date(event.timestamp).getTime().toString(),
      });
      topicMessages.set(event.topic, msgs);
    }

    await this.producer.sendBatch({
      topicMessages: Array.from(topicMessages.entries()).map(
        ([topic, messages]) => ({ topic, messages }),
      ),
    });
  }

  async ensureTopics(): Promise<void> {
    if (!this.connected) return;
    try {
      this.admin = this.kafka.admin();
      await this.admin.connect();
      const existing = await this.admin.listTopics();
      const toCreate = TOPICS.filter((t) => !existing.includes(t));
      if (toCreate.length > 0) {
        await this.admin.createTopics({
          topics: toCreate.map((topic) => ({
            topic,
            numPartitions: this.config.defaultPartitions,
            replicationFactor: 1,
          })),
        });
        console.log(`[soullog] Created topics: ${toCreate.join(", ")}`);
      }
      await this.admin.disconnect();
      this.admin = null;
    } catch (e) {
      console.warn(`[soullog] Failed to ensure topics: ${e instanceof Error ? e.message : e}`);
    }
  }

  async listTopics(): Promise<string[]> {
    if (!this.connected) return [];
    try {
      this.admin = this.kafka.admin();
      await this.admin.connect();
      const topics = await this.admin.listTopics();
      await this.admin.disconnect();
      this.admin = null;
      return topics.filter((t) => t.startsWith("soullog."));
    } catch {
      return [];
    }
  }

  async createTopic(
    topic: string,
    partitions?: number,
  ): Promise<boolean> {
    if (!this.connected) return false;
    try {
      this.admin = this.kafka.admin();
      await this.admin.connect();
      const result = await this.admin.createTopics({
        topics: [
          {
            topic,
            numPartitions: partitions || this.config.defaultPartitions,
            replicationFactor: 1,
          },
        ],
      });
      await this.admin.disconnect();
      this.admin = null;
      return result;
    } catch {
      return false;
    }
  }
}
