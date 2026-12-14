import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/essentials/project-setup/scripts/setup.mjs", import.meta.url));

function fixture(check) {
  const tmp = mkdtempSync(join(tmpdir(), "project-setup-test-"));
  const cwd = join(tmp, "repo");
  mkdirSync(cwd);
  const run = (...args) => spawnSync("node", [script, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp },
  });
  try {
    check({ cwd, run, write: (path, data) => writeFileSync(join(cwd, path), data) });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

test("inventory limits evidence to known package names and declared workspaces", () => fixture(({ cwd, run, write }) => {
  execFileSync("git", ["init", "-q"], { cwd });
  write("package.json", JSON.stringify({ workspaces: ["apps/*"], devDependencies: { vitest: "omitted" } }));
  mkdirSync(join(cwd, "apps/web"), { recursive: true });
  write("apps/web/package.json", JSON.stringify({ dependencies: { next: "omitted", "unknown-package": "*" } }));
  mkdirSync(join(cwd, "fixture"));
  write("fixture/package.json", JSON.stringify({ dependencies: { expo: "*" } }));
  write("bun.lock", "");
  const before = readdirSync(cwd);
  const result = run();
  expect(result.status).toBe(0);
  const report = JSON.parse(result.stdout);
  expect(report.manifests).toEqual({ "package.json": ["vitest"], "apps/web/package.json": ["next"] });
  expect(report.files).toContain("bun.lock");
  expect(report.unconfirmed).toContain("mobile");
  expect(report.unconfirmed).not.toContain("web");
  expect(result.stdout).not.toContain("omitted");
  expect(run().stdout).toBe(result.stdout);
  expect(readdirSync(cwd)).toEqual(before);
}));

test("built-in Bun tests count as evidence without printing or running commands", () => fixture(({ run, write }) => {
  write("package.json", JSON.stringify({ scripts: { test: "bun test --bail", dev: "unrelated" } }));
  const result = run("inspect");
  expect(result.status).toBe(0);
  const report = JSON.parse(result.stdout);
  expect(report.manifests["package.json"]).toEqual(["bun test"]);
  expect(report.unconfirmed).not.toContain("tests");
  expect(result.stdout).not.toContain("unrelated");
  expect(result.stdout).not.toContain("--bail");
}));

test("stage writes only selected templates in temp and validates unresolved drafts", () => fixture(({ cwd, run, write }) => {
  const result = run("stage", "AGENTS.md", "CLAUDE.md", "t3.json", ".worktreeinclude");
  expect(result.status).toBe(0);
  const draft = result.stdout.trim();
  expect(readdirSync(cwd)).toEqual([]);
  expect(readFileSync(join(draft, "CLAUDE.md"), "utf8")).toBe("@AGENTS.md\n");
  cpSync(draft, cwd, { recursive: true });
  const unfinished = run("check");
  expect(unfinished.status).toBe(1);
  expect(unfinished.stdout).toContain("AGENTS.md");
  write("AGENTS.md", "# Rules\n");
  expect(run("check").status).toBe(0);
  write("t3.json", '{"scripts":[]}');
  write(".worktreeinclude", "plans/*\n");
  write("CLAUDE.md", "wrong");
  const broken = run("check");
  expect(broken.status).toBe(1);
  for (const file of ["t3.json", ".worktreeinclude", "CLAUDE.md"]) expect(broken.stdout).toContain(file);
}));

test("invalid inputs, symlinks and path traversal fail safely", () => fixture(({ cwd, run, write }) => {
  write("package.json", "invalid private data");
  expect(run().status).toBe(1);
  expect(run().stderr).not.toContain("private data");
  expect(run("stage", "../outside").status).toBe(1);
  expect(run("check").status).toBe(1);
  symlinkSync("package.json", join(cwd, "t3.json"));
  expect(run("check").stdout).toContain("t3.json");
}));
