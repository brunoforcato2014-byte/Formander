import { readFileSync, statSync } from "node:fs";

const [wasmPath, jsPath] = process.argv.slice(2);
if (!wasmPath || !jsPath)
  throw new Error("Usage: node inspect-wasm.mjs <wasm> <js>");
const bytes = readFileSync(wasmPath);
if (bytes.toString("hex", 0, 4) !== "0061736d")
  throw new Error("Invalid WASM magic");

function leb(offset) {
  let value = 0;
  let shift = 0;
  let byte;
  do {
    byte = bytes[offset++];
    if (byte === undefined) throw new Error("Truncated WASM section");
    value += (byte & 0x7f) * 2 ** shift;
    shift += 7;
  } while (byte & 0x80);
  return [value, offset];
}

let offset = 8;
let memoryPages;
while (offset < bytes.length) {
  const section = bytes[offset++];
  const [length, afterLength] = leb(offset);
  offset = afterLength;
  const end = offset + length;
  if (end > bytes.length) throw new Error("Truncated WASM section");
  if (section === 5) {
    const [count, afterCount] = leb(offset);
    if (count !== 1) throw new Error(`Expected one WASM memory, got ${count}`);
    const [, afterFlags] = leb(afterCount);
    [memoryPages] = leb(afterFlags);
    break;
  }
  offset = end;
}
if (memoryPages === undefined || memoryPages < 200)
  throw new Error(
    `WASM shadow stack guard failed: ${memoryPages ?? "missing"} pages`,
  );

for (const path of [wasmPath, jsPath]) {
  const size = statSync(path).size;
  console.log(
    `${path}: ${size} bytes (${(size / 1024 / 1024).toFixed(2)} MiB)`,
  );
}
console.log(`WASM initial memory: ${memoryPages} pages`);
