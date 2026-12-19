import { lstatSync, mkdirSync, readlinkSync, realpathSync, statSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const selected = [
  "essentials/catch-up",
  "essentials/council",
  "essentials/github-writing",
  "essentials/optimize-skill",
  "essentials/pr",
  "essentials/project-setup",
  "essentials/show-me",
  "essentials/t3-pr-review-webhook",
  "frontend-essentials/audit-website-copy",
];

const { values } = parseArgs({
  options: {
    "dry-run": { type: "boolean" },
    include: { type: "string", multiple: true, default: [] },
  },
});
const sources = selected.map((skill) => resolve(import.meta.dirname, "../skills", skill));
for (const dir of values.include) sources.push(resolve(dir));
const names = new Set();
const agents = join(homedir(), ".agents/skills");
const claude = join(homedir(), ".claude/skills");
const pending = [];
const conflicts = [];

// Resolve the folder only. Claude may already point at the link we are
// about to create in the shared skills folder.
function location(file) {
  const dir = dirname(file);
  return join(statSync(dir, { throwIfNoEntry: false }) ? realpathSync(dir) : dir, basename(file));
}

for (const source of sources) {
  const name = basename(source);
  if (names.has(name)) {
    conflicts.push(`Duplicate skill: ${name}`);
    continue;
  }
  names.add(name);
  if (!statSync(join(source, "SKILL.md"), { throwIfNoEntry: false })?.isFile()) {
    conflicts.push(`Missing skill: ${source}`);
    continue;
  }
  for (const root of [agents, claude]) {
    const target = join(root, name);
    const entry = lstatSync(target, { throwIfNoEntry: false });
    if (!entry) {
      pending.push({ source, target });
      continue;
    }
    if (entry.isSymbolicLink()) {
      const current = resolve(realpathSync(root), readlinkSync(target));
      if (current === source) continue;
      if (root === claude && location(current) === location(join(agents, name))) continue;
    }
    conflicts.push(`Already installed: ${target}`);
  }
}

if (conflicts.length) {
  console.error(conflicts.join("\n"), "\nResolve these conflicts first. No links changed.");
  process.exit(1);
}
for (const { source, target } of pending) {
  console.log(`${target} -> ${source}`);
  if (values["dry-run"]) continue;
  mkdirSync(dirname(target), { recursive: true });
  symlinkSync(source, target, "dir");
}
console.log(`${pending.length} links ${values["dry-run"] ? "planned" : "created"}.`);
