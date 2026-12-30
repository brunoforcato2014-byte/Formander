import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const [directory, expectedProfile] = process.argv.slice(2);
if (!directory || !expectedProfile)
  throw new Error("Usage: node check-artifact.mjs <directory> <profile>");
const manifest = JSON.parse(
  readFileSync(join(directory, "manifest.json"), "utf8"),
);
const revision = execFileSync(
  "git",
  ["-C", "vendor/phase", "rev-parse", "HEAD"],
  {
    encoding: "utf8",
  },
).trim();
if (
  manifest.sourceRevision !== revision ||
  manifest.profile !== expectedProfile
)
  throw new Error(
    "WASM artifact does not match pinned Phase revision and profile",
  );
for (const name of ["engine_wasm.js", "engine_wasm_bg.wasm"]) {
  if (statSync(join(directory, name)).size === 0)
    throw new Error(`Empty artifact: ${name}`);
  const actualHash = createHash("sha256")
    .update(readFileSync(join(directory, name)))
    .digest("hex");
  if (manifest.files?.[name] !== actualHash)
    throw new Error(`WASM artifact hash mismatch: ${name}`);
}
console.log(
  `Verified Phase ${manifest.engineVersion} ${revision} (${expectedProfile})`,
);
