import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = "vendor/phase/crates/engine/tests/fixtures/integration_cards";
const output = "build/playground";
const browserOutput = "apps/web/public/playground-fixture";
const seats = [
  {
    commander: "Adamaro, First to Desire",
    land: "Mountain",
    spells: ["Lightning Bolt", "Shock", "Abrade", "Goblin Guide"],
    color: "Red",
  },
  {
    commander: "Alhammarret, High Arbiter",
    land: "Island",
    spells: ["Counterspell", "Unsummon", "Opt", "Merfolk Looter"],
    color: "Blue",
  },
  {
    commander: "Ashaya, Soul of the Wild",
    land: "Forest",
    spells: ["Giant Growth", "Llanowar Elves", "Elvish Mystic", "Naturalize"],
    color: "Green",
  },
  {
    commander: "Ascendant Evincar",
    land: "Swamp",
    spells: ["Doom Blade", "Dark Ritual", "Duress", "Gravedigger"],
    color: "Black",
  },
];
const wanted = new Set(
  seats.flatMap(({ commander, land, spells }) => [commander, land, ...spells]),
);
const cards = {};
for (const shard of readdirSync(source)
  .filter((name) => name.endsWith(".jsonl"))
  .sort()) {
  for (const line of readFileSync(join(source, shard), "utf8").split(/\r?\n/)) {
    if (!line) continue;
    const { key, card } = JSON.parse(line);
    if (wanted.has(card.name)) {
      if (cards[key]) throw new Error(`Duplicate card ${key}`);
      cards[key] = card;
    }
  }
}
const byName = new Map(Object.values(cards).map((card) => [card.name, card]));
for (const { commander, land, spells, color } of seats) {
  for (const name of [commander, land, ...spells]) {
    const card = byName.get(name);
    if (!card) throw new Error(`Missing source card: ${name}`);
    if (
      card.legalities?.commander !== "legal" ||
      card.color_identity?.some((value) => value !== color)
    )
      throw new Error(`Not Commander legal in ${color}: ${name}`);
  }
  if (byName.get(commander).is_commander !== true)
    throw new Error(`Not a commander: ${commander}`);
  if (!byName.get(land).card_type?.supertypes?.includes("Basic"))
    throw new Error(`Not basic: ${land}`);
}
const decks = seats.map(({ commander, land, spells }) => ({
  main_deck: [...Array(95).fill(land), ...spells],
  commander: [commander],
}));
if (decks.some((deck) => deck.main_deck.length + deck.commander.length !== 100))
  throw new Error("Expected 100 cards per seat");
const deckList = {
  player: decks[0],
  opponent: decks[1],
  ai_decks: decks.slice(2),
};
const cardJson = JSON.stringify(cards);
const deckJson = JSON.stringify(deckList, null, 2);
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const revision = execFileSync(
  "git",
  ["-C", "vendor/phase", "rev-parse", "HEAD"],
  { encoding: "utf8" },
).trim();
mkdirSync(output, { recursive: true });
writeFileSync(join(output, "cards.json"), cardJson);
writeFileSync(join(output, "decks.json"), deckJson);
writeFileSync(
  join(output, "manifest.json"),
  JSON.stringify(
    {
      source,
      phaseRevision: revision,
      cards: Object.keys(cards).length,
      cardSha256: sha256(cardJson),
      deckSha256: sha256(deckJson),
      seats: seats.map(({ commander, color }) => ({ commander, color })),
    },
    null,
    2,
  ),
);
console.log(
  `Prepared ${Object.keys(cards).length} Phase fixture cards and four 100-card decks in ${output}`,
);
mkdirSync(browserOutput, { recursive: true });
for (const name of ["cards.json", "decks.json", "manifest.json"])
  writeFileSync(join(browserOutput, name), readFileSync(join(output, name)));
