/** Host-only bridge. Never expose this client to a guest network connection. */
export const ENGINE_PROTOCOL_VERSION = 1;

export interface GameConfig {
  /** Must be a deck payload accepted by the pinned Phase initializer. */
  deckData: Record<string, unknown>;
  /** A FormatConfig obtained from the engine's format registry. */
  formatConfig: Record<string, unknown>;
  seed: number;
  playerCount: 4;
  firstPlayer: 0 | 1 | 2 | 3;
}

export interface EngineInfo {
  ping: string;
  sourceRevision: string;
  engineVersion: string;
}

export interface LegalActions {
  actions: ReadonlyArray<{ type: string; [key: string]: unknown }>;
  legalActionsByObject: Readonly<
    Record<string, ReadonlyArray<{ type: string; [key: string]: unknown }>>
  >;
}

export interface EnginePort {
  initialize(): Promise<EngineInfo>;
  getFormatRegistry(): Promise<ReadonlyArray<Record<string, unknown>>>;
  loadCardDatabase(data: Uint8Array): Promise<number>;
  createGame(config: GameConfig): Promise<unknown>;
  submitAction(
    playerId: number,
    action: { type: string; [key: string]: unknown },
  ): Promise<unknown>;
  getLegalActions(playerId: number): Promise<LegalActions>;
  getPlayerView(playerId: number): Promise<Record<string, unknown>>;
  /** Trusted host state. Never send this result over guest transport. */
  serialize(): Promise<string>;
  restore(checkpoint: string): Promise<void>;
  dispose(): Promise<void>;
}

export type EngineCommand =
  | { type: "initialize" }
  | { type: "getFormatRegistry" }
  | { type: "loadCardDatabase"; data: Uint8Array }
  | { type: "createGame"; config: GameConfig }
  | {
      type: "submitAction";
      playerId: number;
      action: { type: string; [key: string]: unknown };
    }
  | { type: "getLegalActions"; playerId: number }
  | { type: "getPlayerView"; playerId: number }
  | { type: "serialize" }
  | { type: "restore"; checkpoint: string }
  | { type: "dispose" };

export interface EngineRequest {
  protocolVersion: typeof ENGINE_PROTOCOL_VERSION;
  id: number;
  command: EngineCommand;
}

export interface EngineReply {
  protocolVersion: typeof ENGINE_PROTOCOL_VERSION;
  id: number;
  ok: boolean;
  result?: unknown;
  error?: string;
}

export class EngineOutcomeUnknownError extends Error {
  constructor(readonly requestId: number) {
    super(`Engine mutation ${requestId} timed out; its outcome is unknown`);
    this.name = "EngineOutcomeUnknownError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertSeat(playerId: number): void {
  if (!Number.isInteger(playerId) || playerId < 0 || playerId > 3)
    throw new Error("Invalid player seat");
}

export class WorkerEngineClient implements EnginePort {
  private nextId = 0;
  private readonly pending = new Map<
    number,
    {
      resolve: (value: unknown) => void;
      reject: (reason: Error) => void;
      timer: ReturnType<typeof setTimeout>;
      mutating: boolean;
    }
  >();
  private disposed = false;
  private uncertainMutation = false;

  constructor(
    private readonly worker: Worker,
    private readonly timeoutMs = 30_000,
  ) {
    worker.addEventListener("message", (event: MessageEvent<unknown>) => {
      const reply = event.data;
      if (
        !isRecord(reply) ||
        reply["protocolVersion"] !== ENGINE_PROTOCOL_VERSION ||
        typeof reply["id"] !== "number" ||
        typeof reply["ok"] !== "boolean"
      )
        return;
      const task = this.pending.get(reply["id"]);
      if (!task) return;
      this.pending.delete(reply["id"]);
      clearTimeout(task.timer);
      if (reply["ok"]) task.resolve(reply["result"]);
      else
        task.reject(
          new Error(
            typeof reply["error"] === "string"
              ? reply["error"]
              : "Engine worker failed",
          ),
        );
    });
    worker.addEventListener("error", () =>
      this.failWorker(new Error("Engine worker stopped unexpectedly")),
    );
    worker.addEventListener("messageerror", () =>
      this.failWorker(new Error("Engine worker message could not be decoded")),
    );
  }

  private failWorker(error: Error): void {
    this.uncertainMutation ||= [...this.pending.values()].some(
      (task) => task.mutating,
    );
    this.rejectAll(error);
  }

  private rejectAll(error: Error): void {
    for (const task of this.pending.values()) {
      clearTimeout(task.timer);
      task.reject(error);
    }
    this.pending.clear();
  }

  private request(command: EngineCommand): Promise<unknown> {
    if (this.disposed)
      return Promise.reject(new Error("Engine client disposed"));
    const mutating = [
      "loadCardDatabase",
      "createGame",
      "submitAction",
      "restore",
    ].includes(command.type);
    if (mutating && this.uncertainMutation)
      return Promise.reject(
        new Error(
          "Engine mutation outcome unknown; end this diagnostic session",
        ),
      );
    if (mutating && [...this.pending.values()].some((task) => task.mutating))
      return Promise.reject(
        new Error("Another engine mutation is still pending"),
      );
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        if (mutating) {
          this.uncertainMutation = true;
          reject(new EngineOutcomeUnknownError(id));
        } else reject(new Error("Engine worker timeout"));
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer, mutating });
      try {
        this.worker.postMessage({
          protocolVersion: ENGINE_PROTOCOL_VERSION,
          id,
          command,
        } satisfies EngineRequest);
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(
          error instanceof Error
            ? error
            : new Error("Engine postMessage failed"),
        );
      }
    });
  }

  async initialize(): Promise<EngineInfo> {
    const value = await this.request({ type: "initialize" });
    if (
      !isRecord(value) ||
      typeof value["ping"] !== "string" ||
      typeof value["sourceRevision"] !== "string" ||
      typeof value["engineVersion"] !== "string"
    )
      throw new Error("Invalid engine initialization response");
    return {
      ping: value["ping"],
      sourceRevision: value["sourceRevision"],
      engineVersion: value["engineVersion"],
    };
  }

  async getFormatRegistry(): Promise<ReadonlyArray<Record<string, unknown>>> {
    const value = await this.request({ type: "getFormatRegistry" });
    if (!Array.isArray(value) || !value.every(isRecord))
      throw new Error("Invalid format registry response");
    return value;
  }

  createGame(config: GameConfig): Promise<unknown> {
    if (
      config.playerCount !== 4 ||
      !Number.isSafeInteger(config.seed) ||
      config.seed < 0 ||
      config.firstPlayer < 0 ||
      config.firstPlayer > 3 ||
      !isRecord(config.deckData) ||
      !isRecord(config.formatConfig)
    )
      return Promise.reject(new Error("Invalid game config"));
    return this.request({ type: "createGame", config });
  }

  async loadCardDatabase(data: Uint8Array): Promise<number> {
    if (!(data instanceof Uint8Array) || data.byteLength === 0)
      throw new Error("Invalid card database");
    const result = await this.request({ type: "loadCardDatabase", data });
    if (
      typeof result !== "number" ||
      !Number.isSafeInteger(result) ||
      result <= 0
    )
      throw new Error("Invalid card database response");
    return result;
  }

  submitAction(
    playerId: number,
    action: { type: string; [key: string]: unknown },
  ): Promise<unknown> {
    assertSeat(playerId);
    if (!isRecord(action) || typeof action.type !== "string")
      return Promise.reject(new Error("Invalid action"));
    return this.request({ type: "submitAction", playerId, action });
  }

  async getLegalActions(playerId: number): Promise<LegalActions> {
    assertSeat(playerId);
    const value = await this.request({ type: "getLegalActions", playerId });
    if (!isRecord(value) || !Array.isArray(value["actions"]))
      throw new Error("Invalid legal actions response");
    const byObject = value["legalActionsByObject"];
    if (
      !isRecord(byObject) ||
      !Object.values(byObject).every(
        (rows) =>
          Array.isArray(rows) &&
          rows.every((row) => isRecord(row) && typeof row["type"] === "string"),
      )
    )
      throw new Error("Invalid object actions response");
    return {
      actions: value["actions"] as LegalActions["actions"],
      legalActionsByObject: byObject as LegalActions["legalActionsByObject"],
    };
  }

  async getPlayerView(playerId: number): Promise<Record<string, unknown>> {
    assertSeat(playerId);
    const value = await this.request({ type: "getPlayerView", playerId });
    if (!isRecord(value)) throw new Error("Invalid player view response");
    return value;
  }

  async serialize(): Promise<string> {
    const value = await this.request({ type: "serialize" });
    if (typeof value !== "string")
      throw new Error("Invalid checkpoint response");
    return value;
  }

  async restore(checkpoint: string): Promise<void> {
    if (typeof checkpoint !== "string" || checkpoint.length === 0)
      throw new Error("Invalid checkpoint");
    await this.request({ type: "restore", checkpoint });
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    try {
      await this.request({ type: "dispose" });
    } finally {
      this.shutdown();
    }
  }

  shutdown(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.rejectAll(new Error("Engine client disposed"));
    this.worker.terminate();
  }
}
