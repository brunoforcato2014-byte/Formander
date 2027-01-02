import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildReports } from "./report.mjs";
import { snapshot, diff } from "../catalog-sync/snapshot.mjs";

test("groups Phase gaps, preserves workflow state, and does not promote static support to verified", () => {
  const dir = mkdtempSync(join(tmpdir(), "formander-cards-"));
  try {
    const source = {
      phaseRevision: "pinned",
      mtgjsonDate: "2027-01-01",
      hashes: { cardData: "abc" },
    };
    const phase = {
      total_cards: 3,
      supported_cards: 1,
      coverage_pct: 33.3,
      top_gaps: [{ handler: "Resolver:Example", single_gap_cards: 2 }],
      cards: [
        {
          card_name: "A",
          supported: true,
          parse_details: [{}],
        },
        {
          card_name: "B",
          supported: false,
          gap_details: [{ handler: "Resolver:Example", source_text: "text" }],
          parse_details: [{}],
        },
        {
          card_name: "C",
          supported: false,
          gap_details: [{ handler: "Resolver:Example" }],
          parse_details: [],
        },
      ],
    };
    const first = buildReports(phase, source, dir, join(dir, "docs"));
    assert.equal(first.coverage.summary.statuses.verified, 0);
    assert.equal(first.coverage.cards[0].status, "parsed");
    assert.equal(first.coverage.cards[1].status, "unsupported");
    assert.equal(first.backlog.items[0].affectedCards, 2);
    assert.equal(first.backlog.items[0].unlockedCards, 2);
    first.backlog.items[0].implementationStatus = "investigating";
    writeFileSync(join(dir, "backlog.json"), JSON.stringify(first.backlog));
    const second = buildReports(phase, source, dir, join(dir, "docs"));
    assert.equal(second.backlog.items[0].implementationStatus, "investigating");
    assert.equal(
      readFileSync(join(dir, "backlog.json"), "utf8").match(/Resolver:Example/g)
        ?.length,
      1,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("accepts Phase's omitted empty gap_details on supported cards", () => {
  const dir = mkdtempSync(join(tmpdir(), "formander-phase-schema-"));
  try {
    const result = buildReports(
      {
        total_cards: 1,
        supported_cards: 1,
        coverage_pct: 100,
        top_gaps: [],
        cards: [
          { card_name: "Card", set_code: "", supported: true, gap_count: 0 },
        ],
      },
      { phaseRevision: "pinned", hashes: { cardData: "abc" } },
      dir,
      join(dir, "docs"),
    );
    assert.equal(result.coverage.cards[0].status, "parsed");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("detects Oracle, legality, printing, set and token changes independently", () => {
  const base = {
    data: {
      Card: [
        {
          text: "old",
          type: "Creature",
          legalities: { commander: "Legal" },
          printings: ["AAA"],
          identifiers: { scryfallOracleId: "id" },
        },
      ],
    },
  };
  const sets = {
    data: [{ code: "AAA", name: "Set", releaseDate: "2027-01-01" }],
  };
  const before = snapshot(base, sets, { AAA: { data: { tokens: [] } } });
  const changed = snapshot(
    {
      data: {
        Card: [
          {
            ...base.data.Card[0],
            text: "new",
            legalities: { commander: "Banned" },
            printings: ["AAA", "BBB"],
          },
        ],
      },
    },
    { data: [...sets.data, { code: "BBB", name: "New" }] },
    { AAA: { data: { tokens: [{ name: "Token" }] } } },
  );
  const result = diff(before, changed);
  assert.deepEqual(result.oracleChanged, ["Card"]);
  assert.deepEqual(result.legalityChanged, ["Card"]);
  assert.deepEqual(result.printingsChanged, ["Card"]);
  assert.deepEqual(result.setsChanged, ["BBB"]);
  assert.deepEqual(result.tokensChanged, ["AAA"]);
});
