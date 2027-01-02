import { expect, test } from "@playwright/test";
import {
  attackPairs,
  blockPairs,
  combatTargets,
  matchingCombatAction,
} from "../../apps/web/src/app/playground/combat-actions";

test("matches only an exact player attack declaration returned by Phase", () => {
  const actions = [
    { type: "DeclareAttackers", data: { attacks: [], bands: [] } },
    {
      type: "DeclareAttackers",
      data: { attacks: [[397, { type: "Player", data: 1 }]], bands: [] },
    },
    {
      type: "DeclareAttackers",
      data: { attacks: [[397, { type: "Player", data: 2 }]], bands: [] },
    },
  ];
  expect(combatTargets(actions, 397, "attack")).toEqual([1, 2]);
  expect(attackPairs(actions[1])).toEqual([[397, 1]]);
  expect(matchingCombatAction(actions, new Map([[397, 2]]), "attack")).toBe(
    actions[2],
  );
  expect(
    matchingCombatAction(actions, new Map([[397, 3]]), "attack"),
  ).toBeNull();
  expect(matchingCombatAction(actions, new Map(), "attack")).toBe(actions[0]);
});

test("matches blocker to attacker using an exact Phase assignment", () => {
  const actions = [
    { type: "DeclareBlockers", data: { assignments: [] } },
    { type: "DeclareBlockers", data: { assignments: [[259, 397]] } },
  ];
  expect(blockPairs(actions[1])).toEqual([[259, 397]]);
  expect(combatTargets(actions, 259, "block")).toEqual([397]);
  expect(matchingCombatAction(actions, new Map([[259, 397]]), "block")).toBe(
    actions[1],
  );
  expect(
    matchingCombatAction(actions, new Map([[259, 399]]), "block"),
  ).toBeNull();
});
