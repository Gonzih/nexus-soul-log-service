import { describe, it, expect } from "vitest";
import { openApiSpec } from "../src/openapi.js";

describe("OpenAPI spec", () => {
  it("returns valid OpenAPI 3.0 structure", () => {
    const spec = openApiSpec();
    expect(spec.openapi).toBe("3.0.3");
    expect((spec.info as any).title).toBe("AMAI Soullog");
    expect((spec.info as any).version).toBe("0.1.0");
  });

  it("contains all expected paths", () => {
    const spec = openApiSpec();
    const paths = spec.paths as Record<string, unknown>;
    const expected = [
      "/health",
      "/ingest",
      "/ingest/batch",
      "/query",
      "/query/cost/{identityId}",
      "/query/session/{sessionId}",
      "/query/jail/{jailId}",
      "/stream",
      "/stream/{topic}",
      "/topics",
      "/topics/{topic}/stats",
      "/openapi.json",
    ];
    for (const p of expected) {
      expect(paths).toHaveProperty(p);
    }
  });

  it("has component schemas", () => {
    const spec = openApiSpec();
    const schemas = (spec.components as any).schemas;
    expect(schemas).toHaveProperty("SoullogEvent");
    expect(schemas).toHaveProperty("QueryRequest");
  });
});
