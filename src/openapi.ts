export function openApiSpec(): Record<string, unknown> {
  return {
    openapi: "3.0.3",
    info: {
      title: "AMAI Soullog",
      version: "0.1.0",
      description:
        "Kafka-based unified event logging for all AMAI services. Provides ingestion, query, streaming, and topic management.",
    },
    servers: [{ url: "http://localhost:8086", description: "Local" }],
    paths: {
      "/health": {
        get: {
          operationId: "getHealth",
          tags: ["Health"],
          summary: "Service health",
          responses: { "200": { description: "OK" } },
        },
      },
      "/ingest": {
        post: {
          operationId: "ingestEvent",
          tags: ["Ingest"],
          summary: "Ingest a single event",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SoullogEvent" },
              },
            },
          },
          responses: {
            "201": { description: "Event ingested" },
            "400": { description: "Invalid event" },
          },
        },
      },
      "/ingest/batch": {
        post: {
          operationId: "ingestBatch",
          tags: ["Ingest"],
          summary: "Ingest a batch of events (up to 1000)",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    events: {
                      type: "array",
                      items: { $ref: "#/components/schemas/SoullogEvent" },
                      maxItems: 1000,
                    },
                  },
                  required: ["events"],
                },
              },
            },
          },
          responses: {
            "201": { description: "Batch ingested" },
            "400": { description: "Invalid batch" },
          },
        },
      },
      "/query": {
        post: {
          operationId: "queryEvents",
          tags: ["Query"],
          summary: "Query events with filters",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/QueryRequest" },
              },
            },
          },
          responses: { "200": { description: "Query results" } },
        },
      },
      "/query/cost/{identityId}": {
        get: {
          operationId: "queryCostByIdentity",
          tags: ["Query"],
          summary: "Total cost for an identity",
          parameters: [
            {
              name: "identityId",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: { "200": { description: "Cost summary" } },
        },
      },
      "/query/session/{sessionId}": {
        get: {
          operationId: "queryBySession",
          tags: ["Query"],
          summary: "All events for a session",
          parameters: [
            {
              name: "sessionId",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: { "200": { description: "Session events" } },
        },
      },
      "/query/jail/{jailId}": {
        get: {
          operationId: "queryByJail",
          tags: ["Query"],
          summary: "All events for a jail",
          parameters: [
            {
              name: "jailId",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: { "200": { description: "Jail events" } },
        },
      },
      "/stream": {
        get: {
          operationId: "streamEvents",
          tags: ["Stream"],
          summary: "SSE stream of events (filterable by topic, identity, session)",
          parameters: [
            { name: "topic", in: "query", schema: { type: "string" } },
            { name: "identityId", in: "query", schema: { type: "string" } },
            { name: "sessionId", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": {
              description: "SSE stream",
              content: { "text/event-stream": {} },
            },
          },
        },
      },
      "/stream/{topic}": {
        get: {
          operationId: "streamByTopic",
          tags: ["Stream"],
          summary: "SSE stream for a specific topic",
          parameters: [
            {
              name: "topic",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "SSE stream",
              content: { "text/event-stream": {} },
            },
          },
        },
      },
      "/topics": {
        get: {
          operationId: "listTopics",
          tags: ["Topics"],
          summary: "List all topics",
          responses: { "200": { description: "Topic list" } },
        },
        post: {
          operationId: "createTopic",
          tags: ["Topics"],
          summary: "Create a new topic",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    topic: { type: "string" },
                    partitions: { type: "integer" },
                  },
                  required: ["topic"],
                },
              },
            },
          },
          responses: { "201": { description: "Topic created" } },
        },
      },
      "/topics/{topic}/stats": {
        get: {
          operationId: "topicStats",
          tags: ["Topics"],
          summary: "Get topic statistics",
          parameters: [
            {
              name: "topic",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: { "200": { description: "Topic stats" } },
        },
      },
      "/openapi.json": {
        get: {
          operationId: "getOpenApi",
          tags: ["Health"],
          summary: "OpenAPI specification",
          responses: { "200": { description: "OpenAPI 3.0 spec" } },
        },
      },
    },
    components: {
      schemas: {
        SoullogEvent: {
          type: "object",
          required: ["id", "service", "topic", "eventType", "timestamp", "payload"],
          properties: {
            id: { type: "string", format: "uuid" },
            service: { type: "string" },
            topic: { type: "string" },
            eventType: { type: "string" },
            timestamp: { type: "string", format: "date-time" },
            identityId: { type: "string" },
            sessionId: { type: "string" },
            jailId: { type: "string" },
            payload: {},
            metadata: {
              type: "object",
              properties: {
                version: { type: "string" },
                sourceIp: { type: "string" },
                correlationId: { type: "string" },
              },
            },
          },
        },
        QueryRequest: {
          type: "object",
          properties: {
            topics: { type: "array", items: { type: "string" } },
            identityId: { type: "string" },
            sessionId: { type: "string" },
            jailId: { type: "string" },
            eventType: { type: "string" },
            from: { type: "string", format: "date-time" },
            to: { type: "string", format: "date-time" },
            limit: { type: "integer", minimum: 1, maximum: 1000 },
            offset: { type: "integer", minimum: 0 },
          },
        },
      },
    },
  };
}
