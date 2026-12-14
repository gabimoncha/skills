import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/essentials/pr/scripts/summary.mjs", import.meta.url));

function inRepo(check) {
  const cwd = mkdtempSync(join(tmpdir(), "pr-summary-"));
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" });
  function write(name, data) {
    mkdirSync(dirname(join(cwd, name)), { recursive: true });
    writeFileSync(join(cwd, name), data);
  }
  function commit() {
    git("add", "-A");
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false",
      "commit", "-qm", "unpublished subject");
  }
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" });
  function summary(...args) {
    const result = run(...args);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    return JSON.parse(result.stdout);
  }
  try {
    git("init", "-q", "-b", "main");
    write("old path", "one\n");
    write("keep", "original\n");
    commit();
    check({ cwd, git, write, commit, run, summary });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("PR summary uses the merge base for changes and the target tip for templates", () => inRepo(
  ({ cwd, git, write, commit, summary }) => {
    git("branch", "topic");
    write(".github/PULL_REQUEST_TEMPLATE/Fix.md", "old template");
    write("docs/Pull_Request_Template.md", "another template");
    write("pull_request_template.md", "root template");
    write("nested/pull_request_template.md", "unrelated");
    symlinkSync("../../keep", join(cwd, ".github/PULL_REQUEST_TEMPLATE/link.md"));
    commit();
    git("switch", "-q", "topic");
    renameSync(join(cwd, "old path"), join(cwd, "moved\tfile"));
    write("image", Buffer.from([0, 1, 2]));
    write("keep", "unpublished body\nsecond\n");
    commit();
    write("extra", "local\n");
    git("add", "extra");
    write("keep", "unstaged\n");
    const before = git("status", "--porcelain");
    const result = summary("main");
    expect(result).toEqual({
      files: 3, additions: 2, deletions: 1, binary: 1, renames: 1,
      paths: ["image", "keep", "old path → moved\tfile"], omitted: 0,
      templates: [".github/PULL_REQUEST_TEMPLATE/Fix.md", "docs/Pull_Request_Template.md", "pull_request_template.md"],
    });
    expect(summary("refs/heads/main", "topic")).toEqual(result);
    expect(git("status", "--porcelain")).toBe(before);
  },
));

test("empty comparisons are explicit and long lists keep exact totals", () => inRepo(({ write, commit, summary }) => {
  expect(summary("HEAD")).toEqual({
    files: 0, additions: 0, deletions: 0, binary: 0, renames: 0, paths: [], omitted: 0, templates: [],
  });
  for (let i = 0; i < 24; i++) write("src/" + i, "added\n");
  commit();
  const result = summary("HEAD~1");
  expect(result.files).toBe(24);
  expect(result.additions).toBe(24);
  expect(result.paths).toHaveLength(20);
  expect(result.omitted).toBe(4);
  expect(result.paths).toEqual([...result.paths].sort());
}));

test("missing, ambiguous and option-like arguments fail without a partial summary", () => inRepo(({ git, run }) => {
  git("tag", "main");
  for (const args of [[], ["main"], ["missing"], ["--output=other"], ["HEAD", "HEAD", "HEAD"]]) {
    const result = run(...args);
    expect(result.status).toBe(1);
    expect(result.stderr).toStartWith("pr:");
    expect(result.stdout).toBe("");
  }
}));
