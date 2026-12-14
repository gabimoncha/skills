import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/essentials/mise-review/scripts/review.mjs", import.meta.url));

function fixture(check) {
  const dir = mkdtempSync(join(tmpdir(), "mise-review-test-"));
  const write = (name, body) => writeFileSync(join(dir, name), body, { mode: 0o700 });
  const run = (args, input = "") => spawnSync(process.execPath, [script, ...args], {
    cwd: dir, input, encoding: "utf8", env: { ...process.env, TMPDIR: dir, TEST_MARK: "inherited" },
  });
  try {
    check({ dir, write, run });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("scan keeps counts, pins, minimums and exec locations separate without running configs", () => fixture(({ dir, write, run }) => {
  mkdirSync(join(dir, "bin"));
  write("bin/setup", "pinned_mise_version=2026.1.2\n# mise_version=2025.9.9\nexit 1");
  write(".tool-versions", "mise 2026.1.3\n");
  write("mise.toml", 'min_version = { soft = "2026.1.0" }\n[tasks.test]\nrun = "{{ exec (command) }}"\n');
  write("bin/.env", "mise_version=2020.1.1");
  symlinkSync("setup", join(dir, "bin/link"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  execFileSync("git", ["add", "."], { cwd: dir });
  const result = run(["scan"]);
  expect(result.status).toBe(0);
  const summary = JSON.parse(result.stdout);
  expect(summary.pins).toEqual([[".tool-versions", 1, "2026.1.3"], ["bin/setup", 1, "2026.1.2"]]);
  expect(summary.minimums).toEqual([["mise.toml", 1, "2026.1.0"]]);
  expect(summary.exec).toEqual([["mise.toml", 3]]);
  const rows = readFileSync(summary.inventory, "utf8").trim().split("\n").map(line => JSON.parse(line));
  expect(rows).toEqual([{ path: ".tool-versions", lines: 1 }, { path: "bin/setup", lines: 3 },
    { path: "mise.toml", lines: 3, sections: ["tasks"] }]);
  expect(execFileSync("git", ["diff"], { cwd: dir, encoding: "utf8" })).toBe("");
}));

test("check isolates a verified binary, redacts output and catches parse warnings on exit zero", () => fixture(({ dir, write, run }) => {
  write("fixture", [
    "#!/bin/sh",
    'test "$PWD" = / && test -z "$TEST_MARK" && test "$MISE_AUTO_INSTALL" = 0 || exit 9',
    'if test "$1" = --version; then echo "2026.1.2 test"; exit; fi',
    'test "$*" = "settings ls --json" || exit 8',
    'case "$MISE_GLOBAL_CONFIG_FILE" in */empty.toml) exit 0;; esac',
    'echo \'{"setting":"hidden-value"}\'',
    'case "$MISE_GLOBAL_CONFIG_FILE" in',
    '  */bad.toml) echo "WARN TOML parse error at line 2, column 3: hidden-value" >&2;;',
    '  */warn.toml) echo "WARN hidden-value" >&2;;',
    '  */exit.toml) exit 2;;',
    "esac",
  ].join("\n"));
  const configs = ["good.toml", "bad.toml", "warn.toml", "exit.toml", "exec.toml", "empty.toml"];
  for (const file of configs) write(file, file === "exec.toml" ? "exec  (anything)" : "");
  const result = run(["check", join(dir, "fixture"), ...configs]);
  expect(result.status).toBe(1);
  expect(result.stdout + result.stderr).not.toContain("hidden-value");
  const report = JSON.parse(result.stdout);
  expect(report.version).toBe("2026.1.2");
  expect(report.results.map(r => r.status)).toEqual(["ok", "blocked", "review", "blocked", "skipped-exec", "review"]);
  expect(report.results[1].location).toBe("line 2, column 3");
  expect(run(["check", join(dir, "fixture"), "good.toml"]).status).toBe(0);
}));

test("docs filters the pinned tree without silently accepting incomplete data", () => fixture(({ run }) => {
  const tree = ["src/bootstrap.rs", "docs/bootstrap/files.md", "docs/tasks.md", "docs/bootstrap.md"]
    .map(path => ({ type: "blob", path }));
  const result = run(["docs", "bootstrap"], JSON.stringify({ tree, truncated: false }));
  expect(result.stdout).toBe("docs/bootstrap.md\ndocs/bootstrap/files.md\n");
  expect(run(["docs", "bootstrap"], JSON.stringify({ tree, truncated: true })).status).toBe(1);
}));
