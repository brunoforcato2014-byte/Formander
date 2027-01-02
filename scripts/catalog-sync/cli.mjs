import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { resolve, join } from "node:path";
import { buildReports } from "../coverage/report.mjs";
import { snapshot, diff } from "./snapshot.mjs";
import { run, phaseBinary, withToolPath, tool } from "./process.mjs";

const root = resolve(import.meta.dirname, "../..");
const cache = join(root, "build/catalog");
const current = join(root, "data/coverage");
const phase = join(root, "vendor/phase");
const ua =
  "Formander catalog sync (https://github.com/brunoforcato2014-byte/Formander)";
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const sha = (file) =>
  new Promise((ok, fail) => {
    const hash = createHash("sha256");
    createReadStream(file)
      .on("data", (part) => hash.update(part))
      .on("error", fail)
      .on("end", () => ok(hash.digest("hex")));
  });
const write = (file, value) => {
  mkdirSync(resolve(file, ".."), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n");
  renameSync(tmp, file);
};
async function request(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": ua, Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}
async function download(url, file) {
  mkdirSync(resolve(file, ".."), { recursive: true });
  const tmp = `${file}.tmp`;
  const response = await request(url);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(tmp));
  renameSync(tmp, file);
}
const scryfallScript = join(
  root,
  "scripts/catalog-sync/phase-scryfall.sh",
).replaceAll("\\", "/");
async function remote() {
  const [meta, bulk] = await Promise.all([
    request("https://mtgjson.com/api/v5/Meta.json").then((r) => r.json()),
    request("https://api.scryfall.com/bulk-data").then((r) => r.json()),
  ]);
  const oracle = bulk.data?.find((entry) => entry.type === "oracle_cards");
  if (
    !meta.meta?.date ||
    !(oracle?.download_uri || oracle?.jsonl_download_uri) ||
    !oracle?.updated_at
  )
    throw new Error("Fonte sem versão ou URL bulk válida");
  const tree = run("git", ["ls-tree", "HEAD", "vendor/phase"], {
    cwd: root,
    capture: true,
  });
  if (!tree.trim()) throw new Error("Cannot identify pinned Phase submodule");
  return {
    mtgjsonDate: meta.meta.date,
    scryfallUpdatedAt: oracle.updated_at,
    scryfallUrl: oracle.download_uri || oracle.jsonl_download_uri,
    phaseRevision: tree.trim().split(/\s+/)[2],
  };
}
async function main() {
  const command = process.argv[2];
  if (command === "coverage" || command === "pending") {
    const file = join(
      current,
      command === "coverage" ? "coverage.json" : "backlog.json",
    );
    if (!existsSync(file))
      throw new Error(
        "Nenhum relatório validado. Execute pnpm catalog:sync em ambiente com Rust.",
      );
    const report = json(file);
    if (command === "coverage")
      console.log(JSON.stringify(report.summary, null, 2));
    else
      console.log(
        JSON.stringify(
          { items: report.items, unknown: report.unknown },
          null,
          2,
        ),
      );
    return;
  }
  if (!["check", "sync"].includes(command))
    throw new Error("Use check, sync, coverage ou pending");
  const source = await remote();
  const previous = existsSync(join(current, "sources.json"))
    ? json(join(current, "sources.json"))
    : null;
  const changed =
    !previous ||
    previous.mtgjsonDate !== source.mtgjsonDate ||
    previous.scryfallUpdatedAt !== source.scryfallUpdatedAt ||
    previous.phaseRevision !== source.phaseRevision;
  console.log(
    JSON.stringify({
      changed,
      mtgjsonDate: source.mtgjsonDate,
      scryfallUpdatedAt: source.scryfallUpdatedAt,
    }),
  );
  if (process.env.GITHUB_OUTPUT) {
    const fingerprint = createHash("sha256")
      .update(
        `${source.mtgjsonDate}:${source.scryfallUpdatedAt}:${source.phaseRevision}`,
      )
      .digest("hex")
      .slice(0, 16);
    writeFileSync(
      process.env.GITHUB_OUTPUT,
      `changed=${changed}\nfingerprint=${fingerprint}\n`,
      { flag: "a" },
    );
  }
  if (command === "check" || (!changed && !process.argv.includes("--force")))
    return;
  const toolEnv = withToolPath(["cargo", "bash", "jq", "git"]);
  for (const name of ["cargo", "bash", "jq", "git"])
    run(name, ["--version"], { env: toolEnv });
  if (process.platform === "win32") {
    for (const name of ["cl", "link"]) {
      try {
        tool(name, toolEnv);
      } catch {
        throw new Error(
          `${name}.exe is required by the pinned Windows MSVC Rust toolchain. Run from a Visual Studio C++ developer environment.`,
        );
      }
    }
  }
  run("bash", [scryfallScript, "check"], { cwd: phase, env: toolEnv });
  const input = join(cache, "input");
  for (const name of ["AtomicCards", "Meta", "SetList", "CardTypes"])
    await download(
      `https://mtgjson.com/api/v5/${name}.json`,
      join(input, "mtgjson", `${name}.json`),
    );
  const setList = json(join(input, "mtgjson/SetList.json"));
  const knownSets = new Set(setList.data.map((set) => set.code));
  const tokenCodes = [
    ...new Set(
      setList.data
        .filter((set) => set.tokenSetCode)
        .flatMap((set) =>
          [set.code, set.tokenSetCode].filter((code) => knownSets.has(code)),
        ),
    ),
  ].sort();
  const tokenSets = {};
  for (const code of tokenCodes) {
    const path = join(input, "mtgjson/sets", `${code}.json`);
    // Token contents can change within an existing set, so refresh with every source vintage.
    try {
      await download(`https://mtgjson.com/api/v5/${code}.json`, path);
      tokenSets[code] = json(path);
    } catch (error) {
      if (!String(error).includes("HTTP 404")) throw error;
    }
  }
  const currentSnapshot = snapshot(
    json(join(input, "mtgjson/AtomicCards.json")),
    setList,
    tokenSets,
  );
  const oldSnapshotFile = join(current, "snapshot.json");
  const changes = diff(
    existsSync(oldSnapshotFile) ? json(oldSnapshotFile) : null,
    currentSnapshot,
  );
  const oracleFile = join(cache, "oracle-cards.json");
  if (
    !existsSync(oracleFile) ||
    previous?.scryfallUpdatedAt !== source.scryfallUpdatedAt
  )
    run("bash", [scryfallScript, "fetch", oracleFile], {
      cwd: phase,
      env: toolEnv,
    });
  const cardData = join(cache, "card-data.json");
  const provenance = join(cache, "card-data.provenance.json");
  run(
    "cargo",
    [
      "build",
      "--locked",
      "--profile",
      "tool",
      "--features",
      "cli",
      "--bin",
      "oracle-gen",
      "--bin",
      "coverage-report",
      "--bin",
      "card-data-validate",
    ],
    { cwd: phase, env: toolEnv },
  );
  run(
    "oracle-gen",
    [input, "--output", cardData, "--provenance-out", provenance],
    { cwd: phase, command: phaseBinary(phase, "oracle-gen") },
  );
  run("card-data-validate", [cardData], {
    cwd: phase,
    command: phaseBinary(phase, "card-data-validate"),
  });
  const coverageFile = join(cache, "phase-coverage.json");
  const coverage = run("coverage-report", [cache], {
    cwd: phase,
    command: phaseBinary(phase, "coverage-report"),
    capture: true,
    maxBuffer: 256 * 1024 * 1024,
  });
  writeFileSync(coverageFile, coverage);
  const imageFile = join(cache, "scryfall-data.json");
  if (
    existsSync(imageFile) &&
    previous?.scryfallUpdatedAt !== source.scryfallUpdatedAt
  ) {
    // The Phase script skips an existing output; remove only our ignored build copy.
    const { unlinkSync } = await import("node:fs");
    unlinkSync(imageFile);
  }
  run("bash", [scryfallScript, "images", oracleFile, imageFile], {
    cwd: phase,
    env: toolEnv,
  });
  if (!existsSync(imageFile))
    throw new Error("Scryfall metadata was not generated");
  const hashes = {
    cardData: await sha(cardData),
    scryfall: await sha(imageFile),
  };
  const revision = run("git", ["rev-parse", "HEAD"], {
    cwd: phase,
    capture: true,
  }).trim();
  const manifest = {
    ...source,
    hashes,
    phaseRevision: revision,
    schemaVersion: 1,
  };
  buildReports(json(coverageFile), manifest, current);
  write(join(current, "changes.json"), changes);
  write(oldSnapshotFile, currentSnapshot);
  const version = `${source.mtgjsonDate}-${hashes.cardData.slice(0, 12)}`;
  const release = join(cache, "releases", version);
  mkdirSync(release, { recursive: true });
  copyFileSync(cardData, join(release, "card-data.json"));
  copyFileSync(provenance, join(release, "card-data.provenance.json"));
  copyFileSync(imageFile, join(release, "scryfall-data.json"));
  write(join(release, "manifest.json"), manifest);
  console.log(
    "Relatórios candidatos atualizados. Nenhum deploy foi realizado.",
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
