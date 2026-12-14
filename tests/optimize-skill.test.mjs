import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/essentials/optimize-skill/scripts/repeats.mjs", import.meta.url));

for (const name of ["skill-trials", "codex-rollout-metrics"]) {
  test(name + " runs through a linked skill directory", () => {
    const cwd = mkdtempSync(join(tmpdir(), "optimizer-link-"));
    try {
      symlinkSync(dirname(dirname(script)), join(cwd, "installed"), "dir");
      const result = spawnSync("node", ["installed/scripts/" + name + ".mjs", "--help"], {
        cwd, encoding: "utf8",
      });
      expect(result.stdout + result.stderr).toContain("Usage:");
    } finally {
      rmSync(cwd, { force: true, recursive: true });
    }
  });
}

function report(...trials) {
  const cwd = mkdtempSync(join(tmpdir(), "repeats-test-"));
  try {
    const files = trials.map((events, index) => {
      const file = "sample-" + index + ".jsonl";
      writeFileSync(join(cwd, file), events.map(e => typeof e === "string" ? e : JSON.stringify(e)).join("\n"));
      return file;
    });
    return spawnSync(process.execPath, [script, ...files], { cwd, encoding: "utf8" });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

const call = (name, input) => ({ type: "assistant", message: { content: [{ type: "tool_use", name, input }] } });
const command = (command, type = "item.completed") => ({ type, item: { type: "command_execution", command } });

test("repeated work reports counts and evidence locations without transcript content", () => {
  const first = [
    call("Read", { file_path: "sample-notes", limit: 3 }),
    call("Read", { file_path: "sample-notes", limit: 4 }),
    call("Bash", { command: "sample-command", description: "first" }),
  ];
  const second = [
    call("Read", { limit: 3, file_path: "sample-notes" }),
    call("Bash", { command: "sample-command", description: "second" }),
    command("sample-other", "item.started"), command("sample-other"), command("sample-other"),
  ];
  const result = report(first, second);
  expect(result.status).toBe(0);
  expect(result.stdout + result.stderr).not.toContain("sample");
  expect(report(first, second).stdout).toBe(result.stdout);
  expect(JSON.parse(result.stdout)).toEqual({
    calls: 7, omitted: 0,
    repeats: [
      { tool: "Read", count: 2, examples: [[1, 1], [2, 1]] },
      { tool: "Bash", count: 2, examples: [[1, 3], [2, 2]] },
      { tool: "command_execution", count: 2, examples: [[2, 4], [2, 5]] },
    ],
  });
});

test("one-off work, unsupported records and long lists remain bounded", () => {
  const single = report([command("once"), call("Agent", { prompt: "one" }), call("Agent", { prompt: "one" })]);
  expect(JSON.parse(single.stdout)).toEqual({ calls: 1, repeats: [], omitted: 0 });
  const commands = Array.from({ length: 12 }, (_, i) => command("sample-" + i));
  const result = JSON.parse(report([...commands, ...commands, ...Array(4).fill(commands[11])]).stdout);
  expect(result.repeats).toHaveLength(10);
  expect(result.omitted).toBe(2);
  expect(result.repeats[0].count).toBe(6);
  expect(result.repeats[0].examples).toHaveLength(3);
});

test("failed inputs never produce partial counts or print raw data", () => {
  for (const result of [report(), report([command("sample"), command("sample"), "malformed sample"])]) {
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).not.toContain("sample");
  }
});
