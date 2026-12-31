export interface Env {
  ROOMS: DurableObjectNamespace;
  ALLOWED_ORIGIN: string;
  APP_VERSION: string;
  ENVIRONMENT: string;
}

function json(
  body: unknown,
  status = 200,
  headers: HeadersInit = {},
): Response {
  return Response.json(body, { status, headers });
}

export class RoomDurableObject implements DurableObject {
  constructor(private readonly state: DurableObjectState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/probe") && request.method === "POST") {
      const count =
        ((await this.state.storage.get<number>("probeCount")) ?? 0) + 1;
      await this.state.storage.put("probeCount", count);
      return json({ count });
    }
    if (url.pathname.endsWith("/probe") && request.method === "GET") {
      return json({
        count: (await this.state.storage.get<number>("probeCount")) ?? 0,
      });
    }
    if (
      url.pathname.endsWith("/socket") &&
      request.headers.get("Upgrade") === "websocket"
    ) {
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return json({ error: "not_found" }, 404);
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== "string" || message.length > 1024) {
      socket.close(1009, "Invalid message");
      return;
    }
    socket.send(JSON.stringify({ type: "probe.echo", message }));
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestId = crypto.randomUUID();
    const origin = request.headers.get("Origin");
    const allowedOrigin =
      env.ENVIRONMENT === "staging"
        ? new URL(request.url).origin
        : env.ALLOWED_ORIGIN;
    const cors: Record<string, string> =
      origin === allowedOrigin
        ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
        : {};
    const headers = {
      ...cors,
      "X-Request-Id": requestId,
      "Cache-Control": "no-store",
    };
    try {
      const url = new URL(request.url);
      if (request.method === "OPTIONS") {
        if (!origin || origin !== allowedOrigin)
          return json({ error: "origin_forbidden" }, 403, headers);
        return new Response(null, {
          status: 204,
          headers: {
            ...headers,
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          },
        });
      }
      if (request.method === "GET" && url.pathname === "/api/v1/health")
        return json({ status: "ok" }, 200, headers);
      if (request.method === "GET" && url.pathname === "/api/v1/version")
        return json({ version: env.APP_VERSION, api: "v1" }, 200, headers);
      if (url.pathname.startsWith("/api/v1/diagnostics/room/")) {
        if (env.ENVIRONMENT !== "local")
          return json({ error: "not_found" }, 404, headers);
        if (url.pathname.endsWith("/socket") && origin !== env.ALLOWED_ORIGIN)
          return json({ error: "origin_forbidden" }, 403, headers);
        if (
          url.pathname !== "/api/v1/diagnostics/room/probe" &&
          url.pathname !== "/api/v1/diagnostics/room/socket"
        )
          return json({ error: "not_found" }, 404, headers);
        if (request.method !== "GET" && request.method !== "POST")
          return json({ error: "method_not_allowed" }, 405, headers);
        const stub = env.ROOMS.get(env.ROOMS.idFromName("local-diagnostic"));
        const response = await stub.fetch(request);
        if (response.status === 101) return response;
        return new Response(response.body, {
          status: response.status,
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }
      return json({ error: "not_found" }, 404, headers);
    } catch (error) {
      console.error(
        JSON.stringify({
          level: "error",
          requestId,
          error: error instanceof Error ? error.name : "Unknown",
        }),
      );
      return json({ error: "internal_error", requestId }, 500, headers);
    }
  },
} satisfies ExportedHandler<Env>;
