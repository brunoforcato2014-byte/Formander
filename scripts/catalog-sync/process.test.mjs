import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run, tool, withToolPath, phaseBinary } from "./process.mjs";

test("subprocess arguments survive spaces and shell metacharacters", () => {
  const dir = mkdtempSync(join(tmpdir(), "formander bash args "));
  try {
    const script = join(dir, "args.sh");
    writeFileSync(script, '#!/usr/bin/env bash\nprintf "%s\\n" "$1" "$2"\n');
    const output = run(
      "bash",
      [script.replaceAll("\\", "/"), "a b", "x;echo wrong"],
      {
        capture: true,
        env: withToolPath(["bash"]),
      },
    );
    assert.equal(output, "a b\nx;echo wrong\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("resolves native binaries without a shell", () => {
  assert.ok(tool("git"));
  assert.match(
    phaseBinary("phase", "oracle-gen"),
    process.platform === "win32" ? /oracle-gen\.exe$/ : /oracle-gen$/,
  );
});
