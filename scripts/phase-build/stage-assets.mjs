import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const source = "build/phase/release";
const target = "apps/web/public/phase";
const wasm = readFileSync(join(source, "engine_wasm_bg.wasm"));
const manifest = JSON.parse(
  readFileSync(join(source, "manifest.json"), "utf8"),
);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
if (
  manifest.profile !== "release" ||
  manifest.files?.["engine_wasm_bg.wasm"] !== sha256(wasm)
)
  throw new Error("Release WASM does not match its manifest");
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
copyFileSync(join(source, "engine_wasm.js"), join(target, "engine_wasm.js"));
const size = 20 * 1024 * 1024;
manifest.parts = [];
for (let offset = 0, index = 0; offset < wasm.length; offset += size, index++) {
  const bytes = wasm.subarray(offset, Math.min(offset + size, wasm.length));
  const name = `engine_wasm_bg.wasm.part${index}`;
  writeFileSync(join(target, name), bytes);
  manifest.parts.push({ name, size: bytes.length, sha256: sha256(bytes) });
}
writeFileSync(join(target, "manifest.json"), JSON.stringify(manifest, null, 2));
const fixtureTarget = "apps/web/public/playground-fixture";
mkdirSync(fixtureTarget, { recursive: true });
for (const name of ["cards.json", "decks.json", "manifest.json"])
  copyFileSync(join("build/playground", name), join(fixtureTarget, name));
console.log(`Staged ${manifest.parts.length} verified WASM parts`);
