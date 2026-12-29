import { describe, expect, it } from "vitest";
import worker, { type Env } from "./index";

const env = {
  ALLOWED_ORIGIN: "http://localhost:4200",
  APP_VERSION: "0.1.0",
  ENVIRONMENT: "local",
} as Env;

describe("diagnostic API", () => {
  it("returns actual health and version responses", async () => {
    const health = await worker.fetch(
      new Request("http://localhost/api/v1/health"),
      env,
    );
    const version = await worker.fetch(
      new Request("http://localhost/api/v1/version"),
      env,
    );
    expect(await health.json()).toEqual({ status: "ok" });
    expect(await version.json()).toEqual({ version: "0.1.0", api: "v1" });
  });

  it("permits only the configured origin", async () => {
    const allowed = await worker.fetch(
      new Request("http://localhost/api/v1/health", {
        headers: { Origin: "http://localhost:4200" },
      }),
      env,
    );
    const denied = await worker.fetch(
      new Request("http://localhost/api/v1/health", {
        headers: { Origin: "https://other.invalid" },
      }),
      env,
    );
    expect(allowed.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:4200",
    );
    expect(denied.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("does not expose diagnostic room endpoints outside local development", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/v1/diagnostics/room/probe"),
      { ...env, ENVIRONMENT: "production" },
    );
    expect(response.status).toBe(404);
  });

  it("rejects WebSocket probes from an untrusted origin", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/v1/diagnostics/room/socket", {
        headers: { Origin: "https://other.invalid", Upgrade: "websocket" },
      }),
      env,
    );
    expect(response.status).toBe(403);
  });
});
