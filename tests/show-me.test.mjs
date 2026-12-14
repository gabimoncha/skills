import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const skill = new URL("../skills/essentials/show-me/", import.meta.url);
const script = fileURLToPath(new URL("scripts/render.mjs", skill));

function render(input) {
  return spawnSync(process.execPath, [script], {
    input: JSON.stringify(input),
    encoding: "utf8",
  });
}

const guide = readFileSync(new URL("VIEWER.md", skill), "utf8");
const examples = [...guide.matchAll(/```json\n([\s\S]*?)\n```/g)].map(match => JSON.parse(match[1]));

test("the three documented views generate standalone HTML", () => {
  expect(examples.map(input => input.view)).toEqual(["diff", "tree", "topology"]);
  for (const input of examples) {
    const { status, stdout } = render(input);
    expect(status).toBe(0);
    expect(stdout).toStartWith("<!doctype html>");
    expect(stdout).toContain(JSON.stringify(input));
  }
});

test("data stays literal even with HTML closing tags and replacement patterns", () => {
  const name = "</script><b>$&</b>";
  const input = { view: "diff", files: [{ name, patch: "@@ -0,0 +1 @@\n+" + name }] };
  const { stdout } = render(input);
  const payload = stdout.match(/id="data">([\s\S]*?)<\/script>/)[1];
  expect(payload).not.toContain("<");
  expect(JSON.parse(payload)).toEqual(input);
});

test("empty input fails before emitting an unusable viewer", () => {
  const result = render({ view: "diff", files: [] });
  expect(result.status).not.toBe(0);
  expect(result.stdout).toBe("");
});

function inRepo(check) {
  const cwd = mkdtempSync(join(tmpdir(), "show-me-test-"));
  const git = (...args) => execFileSync("git", args, { cwd, stdio: "pipe" });
  const write = (name, value) => writeFileSync(join(cwd, name), value);
  const run = (...args) => spawnSync(process.execPath, [script, ...args], {
    cwd, encoding: "utf8", input: "", env: { ...process.env, TMPDIR: cwd, TEMP: cwd, TMP: cwd },
  });
  function view(...args) {
    const result = run(...args);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    const html = readFileSync(result.stdout.trim(), "utf8");
    const data = JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]);
    return { html, data };
  }
  try {
    git("init", "-q");
    mkdirSync(join(cwd, "src"));
    write("src/a file.ts", "old\n");
    write("src/é.ts", "second\n");
    write("notes", "outside\n");
    git("add", ".");
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false",
      "commit", "-qm", "base");
    check({ git, write, view, run, cwd });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("diff reads the requested Git comparison and emits only a path", () => inRepo(({ git, write, view }) => {
  write("src/a file.ts", "staged\n");
  git("add", "src/a file.ts");
  write("src/é.ts", "</script>\n");
  write("notes", "unrelated\n");
  expect(view("diff", "--staged").data.files.map(f => f.name)).toEqual(["src/a file.ts"]);
  expect(view("diff", "--", "src").data.files.map(f => f.name)).toEqual(["src/é.ts"]);
  const { html, data } = view("diff", "HEAD", "--", "src");
  expect(data.files.map(f => f.name)).toEqual(["src/a file.ts", "src/é.ts"]);
  expect(data.files[0].patch).toContain("-old\n+staged");
  expect(data.files[1].patch).toContain("+</script>");
  expect(html).toBe(view("diff", "HEAD", "--", "src").html);
}));

test("diff pairs renames and binary files with the right labels", () => inRepo(({ cwd, git, write, view }) => {
  renameSync(join(cwd, "notes"), join(cwd, "new name"));
  write("image", Buffer.from([0, 1, 2]));
  git("add", "-A");
  const { files } = view("diff", "--staged").data;
  expect(files.map(f => f.name)).toEqual(["image", "notes → new name"]);
  expect(files[0].patch).toContain("Binary files");
  expect(files[1].patch).toContain("rename from notes");
}));

test("tree lists only scoped tracked paths in stable order", () => inRepo(({ write, view }) => {
  write("src/untracked", "skip");
  const { html, data } = view("tree", "src");
  expect(data.nodes).toEqual([{ label: "src/", children: [{ label: "a file.ts" }, { label: "é.ts" }] }]);
  expect(view("tree", "src").html).toBe(html);
}));

test("empty or invalid comparisons never emit a viewer", () => inRepo(({ run }) => {
  for (const args of [["tree", "absent"], ["diff"], ["diff", "--output=other"]]) {
    const result = run(...args);
    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe("");
    expect(result.stderr).toStartWith("show-me:");
  }
}));
