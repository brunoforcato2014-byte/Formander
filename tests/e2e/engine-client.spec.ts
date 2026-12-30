import { expect, test } from "@playwright/test";
import {
  EngineOutcomeUnknownError,
  WorkerEngineClient,
} from "../../packages/engine-adapter/src/index";

class WorkerStub extends EventTarget {
  readonly sent: unknown[] = [];
  terminated = false;
  failPost = false;

  postMessage(message: unknown): void {
    if (this.failPost) throw new Error("postMessage failed");
    this.sent.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  reply(id: number, result: unknown): void {
    this.dispatchEvent(
      new MessageEvent("message", {
        data: { protocolVersion: 1, id, ok: true, result },
      }),
    );
  }
}

test("a timed-out mutation blocks later mutations even after its late reply", async () => {
  const worker = new WorkerStub();
  const client = new WorkerEngineClient(worker as unknown as Worker, 10);
  const action = { type: "PassPriority" };
  await expect(client.submitAction(0, action)).rejects.toBeInstanceOf(
    EngineOutcomeUnknownError,
  );
  worker.reply(1, { status: "accepted" });
  await expect(client.submitAction(0, action)).rejects.toThrow(
    "outcome unknown",
  );
  expect(worker.sent).toHaveLength(1);
  client.shutdown();
  expect(worker.terminated).toBe(true);
});

test("a second mutation cannot queue behind an unresolved mutation", async () => {
  const worker = new WorkerStub();
  const client = new WorkerEngineClient(worker as unknown as Worker, 1_000);
  const first = client.submitAction(0, { type: "PassPriority" });
  await expect(
    client.submitAction(1, { type: "PassPriority" }),
  ).rejects.toThrow("still pending");
  worker.reply(1, { status: "accepted" });
  await expect(first).resolves.toEqual({ status: "accepted" });
  client.shutdown();
});

test("postMessage failure clears the pending request", async () => {
  const worker = new WorkerStub();
  const client = new WorkerEngineClient(worker as unknown as Worker, 1_000);
  worker.failPost = true;
  await expect(
    client.submitAction(0, { type: "PassPriority" }),
  ).rejects.toThrow("postMessage failed");
  worker.failPost = false;
  const next = client.submitAction(0, { type: "PassPriority" });
  worker.reply(2, { status: "accepted" });
  await expect(next).resolves.toEqual({ status: "accepted" });
  client.shutdown();
});

test("request IDs keep out-of-order replies attached to their readers", async () => {
  const worker = new WorkerStub();
  const client = new WorkerEngineClient(worker as unknown as Worker, 1_000);
  const first = client.getPlayerView(0);
  const second = client.getPlayerView(1);
  worker.reply(2, { seat: 1 });
  worker.reply(2, { seat: 99 });
  worker.reply(1, { seat: 0 });
  await expect(first).resolves.toEqual({ seat: 0 });
  await expect(second).resolves.toEqual({ seat: 1 });
  client.shutdown();
});
