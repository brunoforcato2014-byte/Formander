import { existsSync } from "node:fs";
import { delimiter, join, dirname } from "node:path";
import { spawnSync } from "node:child_process";

const windows = process.platform === "win32";
const exe = (name) => (windows ? `${name}.exe` : name);

export function tool(name, env = process.env) {
  const directories = (env.PATH ?? env.Path ?? "").split(delimiter);
  if (windows) {
    if (name === "bash")
      directories.push(
        join(env.ProgramFiles ?? "C:\\Program Files", "Git", "bin"),
      );
    if (name === "cargo")
      directories.push(join(env.USERPROFILE ?? "", ".cargo", "bin"));
    if (name === "jq")
      directories.push(
        join(
          env.LOCALAPPDATA ?? "",
          "Microsoft",
          "WinGet",
          "Packages",
          "jqlang.jq_Microsoft.Winget.Source_8wekyb3d8bbwe",
        ),
      );
    directories.push(join(process.cwd(), "build", "catalog", "tools"));
  }
  for (const directory of directories) {
    const candidate = join(directory, exe(name));
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`${name} is required for the full catalog sync`);
}

export function withToolPath(names, env = process.env) {
  const paths = names.map((name) => dirname(tool(name, env)));
  return {
    ...env,
    PATH: [...new Set(paths), env.PATH ?? env.Path ?? ""].join(delimiter),
  };
}

export function run(name, args, options = {}) {
  const command = options.command ?? tool(name, options.env);
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    encoding: options.capture ? "utf8" : undefined,
    maxBuffer: options.maxBuffer,
    stdio: options.capture ? "pipe" : "inherit",
    shell: false,
  });
  if (result.error) throw result.error;
  if (result.signal) throw new Error(`${name} terminated by ${result.signal}`);
  if (result.status !== 0)
    throw new Error(
      `${name} exited ${result.status}${options.capture ? `: ${result.stderr}` : ""}`,
    );
  return result.stdout;
}

export function phaseBinary(phase, name) {
  return join(phase, "target", "tool", exe(name));
}
