import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = path => readFileSync(join(root, path), "utf8");
const scan = pattern => {
  const paths = [...new Bun.Glob(pattern).scanSync({ cwd: root })].sort();
  if (!paths.length) throw new Error(`No files match ${pattern}`);
  return paths;
};
const withoutCode = markdown => markdown.replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1/gm, "").replace(/`[^`\n]+`/g, "");
const load = pattern => scan(pattern).map(path => ({
  dir: dirname(path),
  meta: Bun.YAML.parse(read(path).match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "") ?? {},
}));
const skills = load("skills/*/*/SKILL.md");

test("every skill is named after its directory and its description starts with its trigger", () => {
  const broken = skills.filter(({ dir, meta }) => meta.name !== basename(dir) || !/^Trigger this when \S/.test(meta.description ?? ""));
  expect(broken).toEqual([]);
});

test("no Repository Skill shares a name with an authored skill", () => {
  const authored = new Set(skills.map(({ meta }) => meta.name));
  const names = load(".agents/skills/*/SKILL.md").flatMap(({ dir, meta }) => [basename(dir), meta.name]);
  const links = readdirSync(join(root, ".claude/skills"));
  expect([...names, ...links].filter(name => authored.has(name))).toEqual([]);
});

test("the Marketplace Manifest lists exactly the skills without the internal marker, each under its Collection", () => {
  const listed = JSON.parse(read(".claude-plugin/marketplace.json")).plugins
    .flatMap(({ name, skills }) => skills.map(path => `${name}: ${path}`));
  const unmarked = skills.filter(({ meta }) => meta.metadata?.internal !== true)
    .map(({ dir }) => `${dir.split("/")[1]}: ./${dir}`);
  expect(listed.sort()).toEqual(unmarked.sort());
});

test("relative links in skill instructions resolve", () => {
  const files = [...scan("skills/*/*/*.md"), ...scan("skills/*/*/references/**/*.md")];
  const broken = files.flatMap(path =>
    [...withoutCode(read(path)).matchAll(/\]\(([^)\s]+)(?:\s[^)]*)?\)/g)]
      .map(([, link]) => link.split("#")[0])
      .filter(link => link && !/^[a-z]+:/i.test(link) && !existsSync(join(root, dirname(path), link)))
      .map(link => `${path} -> ${link}`));
  expect(broken).toEqual([]);
});
