import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const skill = new URL("../skills/essentials/show-me/", import.meta.url);

function render(input) {
  return spawnSync(process.execPath, [fileURLToPath(new URL("scripts/render.mjs", skill))], {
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
