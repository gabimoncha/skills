import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const names = ["audit-website-copy", "council", "github-writing", "optimize-skill", "pr",
  "project-setup", "show-me", "t3-pr-review-webhook"];

function fixture(run) {
  const home = mkdtempSync(join(tmpdir(), "link-skills-"));
  const agent = join(home, ".agents/skills");
  const claude = join(home, ".claude/skills");
  const shared = join(home, "dotfiles/skills");
  const link = (...args) => spawnSync(process.execPath, ["scripts/link.mjs", ...args], {
    cwd: root, env: { ...process.env, HOME: home }, encoding: "utf8",
  });
  try {
    run({ agent, claude, shared, link });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

test("a fresh home gets only the selected skills, and reruns do nothing", () => fixture(({ agent, claude, link }) => {
  expect(link("--dry-run").status).toBe(0);
  expect(() => readdirSync(agent)).toThrow();
  expect(link().status).toBe(0);
  for (const dir of [agent, claude]) {
    expect(readdirSync(dir).sort()).toEqual(names);
    for (const name of names) {
      const collection = name === "audit-website-copy" ? "frontend-essentials" : "essentials";
      expect(realpathSync(join(dir, name))).toBe(join(root, "skills", collection, name));
    }
  }
  expect(link().stdout).toContain("0 links");
}));

test("preserves dotfiles, including Claude aliases left by an earlier install", () => fixture(({ agent, claude, shared, link }) => {
  mkdirSync(join(shared, "third-party"), { recursive: true });
  mkdirSync(join(agent, ".."), { recursive: true });
  mkdirSync(claude, { recursive: true });
  symlinkSync(shared, agent);
  symlinkSync(join(shared, "show-me"), join(claude, "show-me"));
  symlinkSync("../../.agents/skills/project-setup", join(claude, "project-setup"));
  expect(link().status).toBe(0);
  expect(readdirSync(shared).sort()).toEqual([...names, "third-party"]);
  for (const name of ["show-me", "project-setup"]) {
    expect(realpathSync(join(claude, name))).toBe(join(root, "skills/essentials", name));
  }
  expect(link().stdout).toContain("0 links");
}));

test("preflights all links before writing and keeps conflicting installs intact", () => fixture(({ agent, claude, link }) => {
  mkdirSync(join(agent, "show-me"), { recursive: true });
  writeFileSync(join(agent, "show-me/SKILL.md"), "existing");
  mkdirSync(claude, { recursive: true });
  symlinkSync("absent", join(claude, "pr"));
  const result = link();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("show-me");
  expect(result.stderr).toContain("pr");
  expect(readFileSync(join(agent, "show-me/SKILL.md"), "utf8")).toBe("existing");
  expect(readdirSync(agent)).toEqual(["show-me"]);
  expect(readdirSync(claude)).toEqual(["pr"]);
}));
