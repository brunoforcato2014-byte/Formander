import { createHash } from "node:crypto";

const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function snapshot(atomic, setList, tokenSets = {}) {
  if (!atomic?.data || !Array.isArray(setList?.data))
    throw new Error("Invalid MTGJSON source schema");
  const cards = {};
  for (const [name, faces] of Object.entries(atomic.data)) {
    if (!Array.isArray(faces)) throw new Error(`Invalid faces for ${name}`);
    cards[name] = {
      oracle: digest(
        faces.map((face) => [
          face.text,
          face.type,
          face.layout,
          face.keywords,
          face.manaCost,
        ]),
      ),
      legalities: digest(faces.map((face) => face.legalities)),
      printings: digest(faces.map((face) => face.printings)),
      oracleIds: [
        ...new Set(
          faces
            .map((face) => face.identifiers?.scryfallOracleId)
            .filter(Boolean),
        ),
      ],
    };
  }
  const sets = Object.fromEntries(
    setList.data.map((set) => [
      set.code,
      digest([set.name, set.releaseDate, set.tokenSetCode]),
    ]),
  );
  const tokens = Object.fromEntries(
    Object.entries(tokenSets).map(([code, file]) => [
      code,
      digest(file.data?.tokens ?? []),
    ]),
  );
  return { cards, sets, tokens };
}
export function diff(before, after) {
  const changed = (key, field) =>
    Object.keys(after[key]).filter(
      (id) =>
        !before?.[key]?.[id] ||
        before[key][id][field] !== after[key][id][field],
    );
  const keysChanged = (key) =>
    Object.keys(after[key]).filter(
      (id) => before?.[key]?.[id] !== after[key][id],
    );
  return {
    newCards: Object.keys(after.cards).filter((id) => !before?.cards?.[id]),
    oracleChanged: changed("cards", "oracle").filter(
      (id) => before?.cards?.[id],
    ),
    legalityChanged: changed("cards", "legalities").filter(
      (id) => before?.cards?.[id],
    ),
    printingsChanged: changed("cards", "printings").filter(
      (id) => before?.cards?.[id],
    ),
    setsChanged: keysChanged("sets"),
    tokensChanged: keysChanged("tokens"),
    removedCards: Object.keys(before?.cards ?? {}).filter(
      (id) => !after.cards[id],
    ),
  };
}
