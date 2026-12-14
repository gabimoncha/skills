import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/frontend-essentials/audit-website-copy/scripts/evidence.mjs", import.meta.url));

function fixture(files, check) {
  const cwd = mkdtempSync(join(tmpdir(), "audit-copy-test-"));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, TMPDIR: cwd, TEMP: cwd, TMP: cwd },
  });
  function read(...args) {
    const { status, stderr, stdout } = run(...args);
    expect(stderr).toBe("");
    expect(status).toBe(0);
    const path = stdout.trim();
    expect(statSync(path).mode & 0o077).toBe(0);
    return readFileSync(path, "utf8").trimEnd().split("\n").map(line => JSON.parse(line));
  }
  try {
    for (const [file, text] of Object.entries(files)) writeFileSync(join(cwd, file), text);
    check({ run, read, cwd });
    for (const [file, text] of Object.entries(files)) expect(readFileSync(join(cwd, file), "utf8")).toBe(text);
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

test("nested JSON strings keep exact source lines and escaped pointers", () => fixture({
  "copy.json": '{\r\n "0": "Hello",\r\n "a~/b": [null, 2, {"title":\r\n "Hello"}, "See \\"this\\". Try it!"]\r\n}',
}, ({ read }) => {
  const [header, ...rows] = read("en=copy.json");
  expect(header.sources[0].strings).toBe(3);
  expect(rows.map(row => [row.line, row.key, row.text])).toEqual([
    [2, "/0", "Hello"], [4, "/a~0~1b/2/title", "Hello"], [4, "/a~0~1b/3", 'See "this". Try it!'],
  ]);
  expect(rows[2].words).toEqual([2, 2]);
}));

test("JSON coverage uses nonblank string keys in each group and excludes raw text", () => fixture({
  "en.json": '{"title":"Start","cta":"Try"}',
  "fr.json": '{"title":"Début","cta":"   ","more":"Encore"}',
  "faq.json": '{"faq":"Help"}',
  "hero.txt": "\nTwo words.\n\nRead on!\n",
}, ({ read }) => {
  const args = ["en=en.json", "fr=fr.json", "en:faq=faq.json", "en=hero.txt"];
  const evidence = read(...args);
  expect(read(...args)).toEqual(evidence);
  expect(evidence[0].sources.map(item => item.missing)).toEqual([["/more"], ["/cta"], [], undefined]);
  expect(evidence.slice(-2).map(row => [row.line, row.words])).toEqual([[2, [2]], [4, [2]]]);
}));

test("a source change alters the digest even for excluded content", () => fixture({
  "copy.json": '{"title":"Hello","n":1}',
}, ({ read, cwd }) => {
  const first = read("en=copy.json");
  writeFileSync(join(cwd, "copy.json"), '{"title":"Hello","n":2}');
  const next = read("en=copy.json");
  expect(next[0].sources[0].sha256).not.toBe(first[0].sources[0].sha256);
  expect(next.slice(1)).toEqual(first.slice(1));
  writeFileSync(join(cwd, "copy.json"), '{"title":"Hello","n":1}');
}));

test("invalid inputs fail without exposing copy or writing evidence", () => fixture({
  "bad.json": '{"title": malformed}',
  "double.json": '{"a":"x","a":"y"}',
  "ok.json": "{}",
  "other.js": "throw new Error()",
}, ({ run, cwd }) => {
  const before = readdirSync(cwd);
  for (const args of [[], ["en=bad.json"], ["en=double.json"], ["en=other.js"], ["en=ok.json", "en=ok.json"]]) {
    const { status, stderr, stdout } = run(...args);
    expect(status).not.toBe(0);
    expect(stderr).not.toContain("malformed");
    expect(stdout).toBe("");
  }
  expect(readdirSync(cwd)).toEqual(before);
}));
