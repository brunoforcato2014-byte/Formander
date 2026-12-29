import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

for (const command of [
  "git",
  "node",
  "pnpm",
  "rustup",
  "rustc",
  "cargo",
  "wasm-bindgen",
]) {
  try {
    const windowsPnpm = process.platform === "win32" && command === "pnpm";
    const binary = windowsPnpm ? "cmd.exe" : command;
    const args = windowsPnpm
      ? ["/d", "/s", "/c", "pnpm.cmd --version"]
      : ["--version"];
    const version = execFileSync(binary, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .trim()
      .split("\n")[0];
    process.stdout.write(`${command}: ${version}\n`);
  } catch {
    process.stdout.write(`${command}: MISSING\n`);
  }
}
process.stdout.write(
  `Phase Node: ${readFileSync("vendor/phase/.nvmrc", "utf8").trim()}\n`,
);
process.stdout.write(
  `Phase Rust: ${readFileSync("vendor/phase/rust-toolchain.toml", "utf8").match(/channel = "([^"]+)"/)?.[1] ?? "unknown"}\n`,
);
process.stdout.write(
  `Phase commit: ${execFileSync("git", ["-C", "vendor/phase", "rev-parse", "HEAD"], { encoding: "utf8" }).trim()}\n`,
);
