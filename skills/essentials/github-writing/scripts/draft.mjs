import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const issuePath = /^(?:(?:docs|\.github)\/)?issue_template\.md$|^\.github\/issue_template\/(?!config\.ya?ml$)[^/]+\.(?:md|ya?ml)$/i;
const prPath = /^(?:(?:docs|\.github)\/)?pull_request_template(?:\/[^/]+)?\.md$/i;

function git(...args) {
  const result = spawnSync("git", ["-c", "core.warnAmbiguousRefs=true", ...args], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, LC_ALL: "C" },
  });
  if (result.status !== 0 || result.stderr.includes("ambiguous")) {
    throw new Error("Cannot read the requested Git revision or template.");
  }
  return result.stdout;
}

function templates(ref, pattern) {
  if (!ref || ref.startsWith("-")) throw new Error("Expected an unambiguous Git revision.");
  const commit = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").trim();
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit)) throw new Error("Expected one commit.");
  const tree = git("ls-tree", "-rz", "--full-tree", commit);
  const files = new Map();
  for (const entry of tree.split("\0")) {
    const match = /^100(?:644|755) blob ([a-f0-9]+)\t(.+)$/s.exec(entry);
    if (match && pattern.test(match[2])) files.set(match[2], match[1]);
  }
  return files;
}

// Only real ATX headings count. Keep fenced examples as content.
function sections(markdown) {
  const lines = markdown.replace(/\r\n?/g, "\n")
    .replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const headings = [];
  let fence = "";
  for (const line of lines) {
    const marker = /^ {0,3}(\x60{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = "";
      continue;
    }
    const label = /^ {0,3}#{1,6}\s+(.+)/.exec(line)?.[1].replace(/\s+#+$/, "").trim();
    if (label) headings.push({ label, filled: false });
    else if (line.trim() && headings.length) headings.at(-1).filled = true;
    if (marker) fence = marker;
  }
  return headings;
}

function outline(ref, path, kind) {
  const pattern = kind === "issue" ? issuePath : kind === "pr" ? prPath : issuePath.test(path) ? issuePath : prPath;
  const blob = templates(ref, pattern).get(path);
  if (!blob) throw new Error("Select an existing regular template for this post.");
  const text = git("cat-file", "blob", blob);
  if (/\.md$/i.test(path)) return sections(text).map(({ label }) => ({ label, required: false }));
  let form;
  try {
    form = Bun.YAML.parse(text);
  } catch {
    throw new Error("Cannot parse the issue form with Bun.");
  }
  if (!Array.isArray(form?.body)) throw new Error("Expected an issue form body.");
  return form.body.filter(field => field?.type !== "markdown").map(field => {
    const label = field?.attributes?.label;
    if (typeof label !== "string" || !label.trim()) throw new Error("Missing form field label.");
    return { label: label.trim(), required: field.validations?.required === true };
  });
}

function defaults(kind) {
  if (kind === "post") return [];
  const labels = kind === "issue"
    ? ["Version", "Problem", "Steps to reproduce", "Expected", "Actual", "Workaround"]
    : ["Why", "What changes", "Technical notes", "Before and after", "Risk", "After merge"];
  return labels.map((label, index) => ({ label, required: kind === "issue" || index < 2 }));
}

// Return only categories and locations, even when the draft contains private text.
/** @type {Array<[string, RegExp]>} */
const patterns = [
  ["local path", /(?:^|[\s("'=<\x60])(?:file:\/\/|~\/|\/(?:Users|home|private|tmp|var\/folders)\/|[a-z]:[\\/]Users[\\/])/i],
  ["email", /[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i],
  // A GitHub attachment URL ends in an ID of the same shape. Skip only that whole URL.
  ["possible device ID", /\b(?!(?<=(?:^|[\s("'<\x60|])https:\/\/github\.com\/user-attachments\/assets\/)[0-9a-f-]{36}(?=[.,;:!?]?(?:$|[\s)"'<>\x60|\]])))[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/i],
  ["credential-like text", /\b(?:gh[pousr]_|github_pat_)[a-z0-9_]{12,}|\b(?:authorization|api[_-]?key|token|password)\s*[:=]\s*\S/i],
  ["unfinished prompt", /<(?:harness|model|login|One (?:or|short|diagram)|Up to five|UI changes only|Only when a revert|Manual steps in order)\b|["']<url>["']|\]\(<url>\)|<what it shows>/i],
];

function check(kind, args) {
  if (!["post", "pr", "issue"].includes(kind) || (args.length && (args.length !== 2 || kind === "post"))) {
    throw new Error("Expected check post | check pr|issue [ref path].");
  }
  const fields = args.length ? outline(args[0], args[1], kind) : defaults(kind);
  const draft = readFileSync(0, "utf8");
  const findings = [], omitted = [];
  if (!draft.trim()) findings.push({ reason: "empty draft" });
  draft.split(/\r\n?|\n/).forEach((line, index) => {
    for (const [reason, pattern] of patterns) {
      if (pattern.test(line)) findings.push({ line: index + 1, reason });
    }
  });
  const headings = sections(draft);
  let last = -1;
  fields.forEach(({ label, required }, i) => {
    const index = headings.findIndex(h => h.label === label);
    if (index < 0 && !required) {
      if (args.length) omitted.push(i + 1);
      return;
    }
    const reason = index < 0 ? "missing" : index <= last ? "out of order"
      : !headings[index].filled ? "empty" : headings.some((h, j) => j > index && h.label === label) ? "duplicate" : "";
    if (reason) findings.push({ field: i + 1, reason });
    last = Math.max(last, index);
  });
  if (args.length && fields.length && last < 0) findings.push({ reason: "no matching headings" });
  if (findings.length) process.exitCode = 1;
  return { findings, omitted };
}

try {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === "issues" && args.length === 1) console.log(JSON.stringify([...templates(args[0], issuePath).keys()].sort()));
  else if (mode === "outline" && args.length === 2) console.log(JSON.stringify(outline(args[0], args[1])));
  else if (mode === "check") console.log(JSON.stringify(check(args[0], args.slice(1))));
  else throw new Error("Expected issues <ref>, outline <ref> <path> or check <kind> [ref path].");
} catch (error) {
  console.error("github-writing:", error.message);
  process.exitCode = 1;
}
