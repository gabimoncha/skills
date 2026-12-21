import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const skill = new URL("../skills/essentials/t3-pr-review-webhook/", import.meta.url);
const script = fileURLToPath(new URL("scripts/prepare.mjs", skill));
const base = {
  repo: "Example/Docs", publish: "thread", minutes: 15,
  provider: "local", model: "review", options: { fast: true, effort: "high" },
  authors: "all", existing: [], replace: [],
};
const login = "body.pull_request.user.login";
const bot = "docs[bot]";

function run(input) {
  return spawnSync(process.execPath, [script], { input: JSON.stringify({ ...base, ...input }), encoding: "utf8" });
}

function build(input) {
  const result = run(input);
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  return JSON.parse(result.stdout);
}

function reject(input, message) {
  const result = run(input);
  expect(result.status).not.toBe(0);
  expect(result.stdout).toBe("");
  expect(result.stderr).toContain(message);
}

test("dry preparation preserves the T3 event filters, dedupe and single runtime placeholder", () => {
  const task = build({});
  expect(Object.keys(task).sort()).toEqual(["dedupe", "filters", "prompt", "title"]);
  expect(task.title).toBe("T3 PR review webhook: Example/Docs (all authors)");
  expect(task.filters).toEqual([
    { path: "headers.x-github-event", op: "equals", value: "pull_request" },
    { path: "body.action", op: "in", value: ["opened", "reopened", "ready_for_review"] },
    { path: "body.pull_request.draft", op: "equals", value: "false" },
    { path: "body.repository.full_name", op: "equals", value: base.repo },
  ]);
  expect(task.dedupe).toEqual({
    replayKey: "{{headers.x-github-delivery}}", coalesceKey: "{{body.repository.full_name}}#{{body.number}}",
    coalesceWindowSeconds: 60,
  });
  expect(task.prompt).toStartWith("# Webhook PR review for Example/Docs");
  expect(task.prompt.match(/{{.*?}}/g)).toEqual(["{{body.number}}"]);
  expect(task.prompt).not.toMatch(/__[A-Z_]+__/);
  expect(task.prompt).toContain("everyMs: 900000");
  expect(task.prompt).toContain('options: {"effort":"high","fast":true}');
  expect(task).toEqual(build({ options: { effort: "high", fast: true } }));
});

test("the documented input prepares the original run template", () => {
  const guide = readFileSync(new URL("SKILL.md", skill), "utf8");
  const input = JSON.parse(guide.match(/```json\n([\s\S]*?)\n```/)[1]);
  expect(Object.keys(input).sort()).toEqual(Object.keys(base).sort());
  // The guide names no model version; the agent fills in the catalog's latest id.
  expect(input.model).toBe("<model-id>");
  reject(input, "Invalid review provider, model or options.");
  input.model = "catalog-model";
  const task = build(input);
  expect(task.prompt).toContain(input.model);
  expect(task.prompt).toContain("## Wake rules");
  expect(task.title).toEndWith("(only docs[bot])");
});

test("only and except scopes preserve exact case, sort and deduplicate", () => {
  const only = build({ authors: { only: [bot, "Amy", bot] } });
  expect(only.filters.slice(4)).toEqual([{ path: login, op: "in", value: ["Amy", bot] }]);
  expect(only.title).toEndWith("(only Amy, docs[bot])");
  const existing = [{ id: "first", filters: only.filters }];
  const except = build({ existing, authors: { except: [bot, "Amy"] }, publish: "github", minutes: 1 });
  expect(except.filters.slice(4)).toEqual(["Amy", bot].map(value => ({ path: login, op: "notEquals", value })));
  expect(except.prompt).toContain("publish mode `github`, push check every `1 minute`");
  expect(build({ existing, authors: { only: ["amy"] } }).title).toEndWith("(only amy)");
  reject({ existing, authors: { except: [bot] } }, "first: Amy");
  reject({ existing, authors: { only: [bot] } }, "first: docs[bot]");
  reject({ existing }, "first: Amy, docs[bot]");
  expect(build({ existing, replace: ["first"] }).filters.length).toBe(4);
});

test("overlap checks work in both directions and fail closed for unknown scopes", () => {
  const existing = [{ id: "first", filters: build({ authors: { except: [bot] } }).filters }];
  expect(build({ existing, authors: { only: [bot] } }).filters.length).toBe(5);
  reject({ existing, authors: { only: ["Amy"] } }, "first: Amy");
  reject({ existing, authors: { except: ["Amy"] } }, "first: all except Amy, docs[bot]");
  reject({ existing, replace: ["missing"] }, "replace");
  reject({ existing, replace: ["first"], repo: "Other/Project" }, "repository");
  existing[0].filters.push({ path: login, op: "exists" });
  reject({ existing }, "filters");
});

test("invalid inputs and excess exclusions cannot produce a task", () => {
  const users = Array.from({ length: 13 }, (_, i) => "user" + i);
  expect(build({ authors: { except: users.slice(1) } }).filters.length).toBe(16);
  reject({ authors: { except: users } }, "16");
  for (const input of [
    { minutes: 0 }, { repo: "missing-owner" }, { publish: "comment" }, { model: "{{body.action}}" },
    { options: { effort: {} } }, { authors: { only: [] } }, { authors: { only: ["a"], except: ["b"] } },
    { unexpected: "extra" }, { existing: null },
  ]) reject(input, "prepare:");
});
