import { readFileSync } from "node:fs";

const login = "body.pull_request.user.login";
const repository = "body.repository.full_name";
const unique = items => [...new Set(items)].sort();
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const id = value => typeof value === "string" && /^[\w.:/+~-]+$/.test(value);

function check(ok, message) {
  if (!ok) throw new Error(message);
}

// All authors is the complement of an empty exclusion list.
function scope(authors) {
  if (authors === "all") return { only: false, names: [], label: "all authors" };
  check(object(authors) && Object.keys(authors).length === 1, "Use all, only or except.");
  const [[kind, values]] = Object.entries(authors);
  check(["only", "except"].includes(kind) && Array.isArray(values) && values.length &&
    values.every(v => typeof v === "string" && /^[\w-]+(?:\[bot\])?$/.test(v)), "Invalid author list.");
  const names = unique(values);
  const only = kind === "only";
  return { only, names, label: (only ? "only " : "all except ") + names.join(", ") };
}

function storedScope(filters, repo) {
  check(Array.isArray(filters) && filters.every(f => object(f) && typeof f.path === "string") &&
    filters.some(f => f.path === repository && f.op === "equals" && f.value === repo),
    "Expected existing filters for this repository.");
  const matches = filters.filter(f => f.path === login);
  if (!matches.length) return scope("all");
  if (matches.length === 1 && matches[0].op === "in") return scope({ only: matches[0].value });
  check(matches.every(f => f.op === "notEquals"), "Unsupported author filters.");
  return scope({ except: matches.map(f => f.value) });
}

function intersection(a, b) {
  if (!a.only && !b.only) {
    const names = unique([...a.names, ...b.names]);
    return names.length ? "all except " + names.join(", ") : "all authors";
  }
  if (!a.only) return intersection(b, a);
  return a.names.filter(name => b.names.includes(name) === b.only).join(", ");
}

function prepare(input) {
  const keys = ["repo", "publish", "minutes", "provider", "model", "options", "authors", "existing", "replace"];
  check(object(input) && Object.keys(input).every(k => keys.includes(k)), "Unexpected input fields.");
  const { repo, publish, minutes, provider, model, options, authors, existing, replace } = input;
  check(typeof repo === "string" && /^[\w-]+\/[\w.-]+$/.test(repo), "Expected owner/repo.");
  check(["github", "thread"].includes(publish), "Choose github or thread.");
  check(typeof minutes === "number" && minutes >= 1 && Number.isSafeInteger(minutes * 60000),
    "Expected at least one minute in whole milliseconds.");
  check(id(provider) && id(model) && object(options) && Object.entries(options).every(([key, value]) =>
    id(key) && (typeof value === "boolean" || id(value))), "Invalid review provider, model or options.");
  const requested = scope(authors);
  check(Array.isArray(existing) && existing.every(t => object(t) && id(t.id) &&
    Object.keys(t).length === 2 && Array.isArray(t.filters)), "Expected existing task IDs and filters.");
  const ids = new Set(existing.map(t => t.id));
  check(ids.size === existing.length && Array.isArray(replace) && replace.every(key => ids.has(key)),
    "Check existing task IDs and replace list.");
  const conflicts = [];
  for (const task of existing) {
    const current = storedScope(task.filters, repo);
    if (replace.includes(task.id)) continue;
    const match = intersection(requested, current);
    if (match) conflicts.push(task.id + ": " + match);
  }
  check(!conflicts.length, "Overlapping authors on " + conflicts.join(", "));

  const filters = [
    { path: "headers.x-github-event", op: "equals", value: "pull_request" },
    { path: "body.action", op: "in", value: ["opened", "reopened", "ready_for_review"] },
    { path: "body.pull_request.draft", op: "equals", value: "false" },
    { path: repository, op: "equals", value: repo },
  ];
  if (requested.only) filters.push({ path: login, op: "in", value: requested.names });
  else for (const value of requested.names) filters.push({ path: login, op: "notEquals", value });
  check(filters.length <= 16, "T3 permits 16 filters, including at most 12 exclusions.");

  const template = readFileSync(new URL("../references/run-prompt.md", import.meta.url), "utf8")
    .split(/^--- template ---\r?\n/m);
  check(template.length === 2, "Missing or duplicate template marker.");
  const fields = {
    REPO: repo, PUBLISH: publish, PROVIDER: provider, MODEL: model,
    CHECK_MS: minutes * 60000, CHECK_TEXT: minutes + (minutes === 1 ? " minute" : " minutes"),
    OPTIONS: JSON.stringify(options, Object.keys(options).sort()),
  };
  const prompt = template[1].replace(/__([A-Z_]+)__/g, (_, key) => {
    check(Object.hasOwn(fields, key), "Unknown prompt placeholder.");
    return fields[key];
  });
  check(prompt.split("{{").length === 2 && prompt.includes("{{body.number}}"), "Unexpected T3 placeholder.");
  return {
    title: "T3 PR review webhook: " + repo + " (" + requested.label + ")",
    filters, prompt,
    dedupe: {
      replayKey: "{{headers.x-github-delivery}}",
      coalesceKey: "{{body.repository.full_name}}#{{body.number}}",
      coalesceWindowSeconds: 60,
    },
  };
}

try {
  console.log(JSON.stringify(prepare(JSON.parse(readFileSync(0, "utf8")))));
} catch (error) {
  console.error("prepare:", error instanceof SyntaxError ? "Invalid JSON." : error.message);
  process.exitCode = 1;
}
