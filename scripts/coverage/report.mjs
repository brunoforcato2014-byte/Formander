import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const id = (value) =>
  createHash("sha256").update(value).digest("hex").slice(0, 16);
const save = (path, value) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
const escape = (value) =>
  String(value).replaceAll("|", "\\|").replaceAll("\n", " ");

export function buildReports(
  phase,
  source,
  directory,
  docs = join(import.meta.dirname, "../../docs/cards"),
) {
  if (
    !Array.isArray(phase.cards) ||
    !Number.isInteger(phase.total_cards) ||
    !Array.isArray(phase.top_gaps)
  )
    throw new Error("Phase coverage schema is incomplete");
  if (!source.hashes?.cardData || !source.phaseRevision)
    throw new Error("Missing provenance");
  mkdirSync(directory, { recursive: true });
  const previousFile = join(directory, "backlog.json");
  let previous = { items: [] };
  try {
    previous = JSON.parse(readFileSync(previousFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const prior = new Map(previous.items.map((item) => [item.id, item]));
  const groups = new Map();
  const unknown = [];
  const cardStatuses = [];
  const counts = {
    known: 0,
    parsed: 0,
    verified: 0,
    partial: 0,
    unsupported: 0,
    unavailable: null,
  };
  for (const card of phase.cards) {
    // Phase omits an empty `gap_details` array during serialization.
    const gaps = card.gap_details ?? [];
    if (
      typeof card.card_name !== "string" ||
      typeof card.supported !== "boolean" ||
      !Array.isArray(gaps) ||
      (!card.supported && card.gap_details === undefined)
    )
      throw new Error("Invalid Phase card coverage entry");
    // Phase's supported flag is static analysis, not a runtime verification record.
    const status = card.supported
      ? "parsed"
      : gaps.length === 0
        ? "known"
        : card.parse_details?.some((item) => item.supported)
          ? "partial"
          : "unsupported";
    counts[status]++;
    cardStatuses.push({
      card: card.card_name,
      setCode: card.set_code,
      status,
      gapHandlers: gaps.map((gap) => gap.handler).filter(Boolean),
    });
    if (!card.supported && gaps.length === 0)
      unknown.push({
        card: card.card_name,
        reason: "Phase reports unsupported without a classified gap",
      });
    for (const gap of gaps) {
      if (!gap.handler) {
        unknown.push({
          card: card.card_name,
          reason: gap.source_text || "Gap without handler",
        });
        continue;
      }
      const key = gap.handler;
      if (!groups.has(key))
        groups.set(key, { handler: key, cards: new Set(), errors: new Set() });
      const group = groups.get(key);
      group.cards.add(card.card_name);
      if (gap.source_text) group.errors.add(gap.source_text);
    }
  }
  const ranked = new Map(phase.top_gaps.map((gap) => [gap.handler, gap]));
  const items = [...groups.values()]
    .map((group) => {
      const key = id(group.handler);
      const old = prior.get(key);
      const measure = ranked.get(group.handler);
      const unlockedCards = measure?.single_gap_cards ?? 0;
      return {
        id: key,
        cause: group.handler,
        cards: [...group.cards].sort(),
        errors: [...group.errors].sort(),
        affectedCards: group.cards.size,
        unlockedCards,
        priority:
          unlockedCards >= 100
            ? "high"
            : unlockedCards >= 10
              ? "medium"
              : "low",
        implementationStatus: old?.implementationStatus ?? "open",
      };
    })
    .sort(
      (a, b) =>
        b.unlockedCards - a.unlockedCards ||
        b.affectedCards - a.affectedCards ||
        a.cause.localeCompare(b.cause),
    );
  const coverage = {
    schemaVersion: 1,
    source,
    summary: {
      phaseTotalCards: phase.total_cards,
      phaseSupportedByStaticAnalysis: phase.supported_cards,
      phaseCoveragePercent: phase.coverage_pct,
      classifiedFaceRows: Object.values(counts).reduce(
        (a, b) => a + (b ?? 0),
        0,
      ),
      statuses: counts,
      note: "Statuses cover Phase face rows only. unavailable needs source-to-engine identity reconciliation; parsed is static analysis, and verified requires runtime evidence.",
    },
    gaps: phase.top_gaps,
    parserWarningPatterns: phase.parse_warning_patterns ?? [],
    cards: cardStatuses,
  };
  const backlog = { schemaVersion: 1, source, items, unknown };
  save(join(directory, "coverage.json"), coverage);
  save(previousFile, backlog);
  save(join(directory, "sources.json"), source);
  mkdirSync(docs, { recursive: true });
  writeFileSync(
    join(docs, "coverage.md"),
    `# Cobertura de cartas\n\nPhase ${source.phaseRevision}; MTGJSON ${source.mtgjsonDate}.\n\n` +
      `- Faces avaliadas: ${phase.total_cards}\n- Suportadas pela análise estática do Phase: ${phase.supported_cards} (${phase.coverage_pct}%)\n` +
      `- Execução verificada pelo Formander: ${counts.verified}\n- Pendências classificadas: ${items.length}; desconhecidas: ${unknown.length}\n\n` +
      `A análise estática não comprova execução correta. Veja coverage.json para a distribuição dos estados.\n`,
  );
  writeFileSync(
    join(docs, "backlog.md"),
    "# Pendências de cartas\n\n| Causa | Cartas afetadas | Desbloqueadas isoladamente | Prioridade | Estado |\n|---|---:|---:|---|---|\n" +
      items
        .map(
          (item) =>
            `| ${escape(item.cause)} | ${item.affectedCards} | ${item.unlockedCards} | ${item.priority} | ${item.implementationStatus} |`,
        )
        .join("\n") +
      `\n\nPendências sem causa classificada: ${unknown.length}. Consulte backlog.json.\n`,
  );
  return { coverage, backlog };
}
