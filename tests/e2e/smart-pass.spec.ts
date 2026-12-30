import { expect, test } from "@playwright/test";
import {
  decisionSeat,
  prioritySeat,
  solePriorityPass,
} from "../../apps/web/src/app/playground/smart-pass";

test("offers only a structurally exact priority pass", () => {
  expect(solePriorityPass([{ type: "PassPriority" }])).toEqual({
    type: "PassPriority",
  });
  expect(
    solePriorityPass([{ type: "PassPriority" }, { type: "PassPriority" }]),
  ).toEqual({ type: "PassPriority" });
  expect(
    solePriorityPass([{ type: "PassPriority" }, { type: "CastSpell" }]),
  ).toBeNull();
  expect(
    solePriorityPass([{ type: "PassPriority" }, { type: "Concede" }]),
  ).toBeNull();
  expect(solePriorityPass([{ type: "PassPriority", data: {} }])).toBeNull();
  expect(solePriorityPass([])).toBeNull();
});

test("never treats a pending mulligan or unknown prompt as priority", () => {
  expect(
    prioritySeat({ waiting_for: { type: "Priority", data: { player: 2 } } }),
  ).toBe(2);
  expect(
    prioritySeat({
      waiting_for: {
        type: "MulliganDecision",
        data: { pending: [{ player: 1 }] },
      },
    }),
  ).toBeNull();
  expect(
    decisionSeat({
      waiting_for: {
        type: "MulliganDecision",
        data: { pending: [{ player: 1 }] },
      },
    }),
  ).toBe(1);
  expect(prioritySeat({ waiting_for: { type: "GameOver" } })).toBeNull();
  expect(
    prioritySeat({ waiting_for: { type: "Priority", data: { player: 9 } } }),
  ).toBeNull();
});
