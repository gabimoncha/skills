import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../skills/essentials/github-writing/scripts/draft.mjs", import.meta.url));
const run = (args, input = "", cwd = process.cwd()) =>
  spawnSync(process.execPath, [script, ...args], { cwd, input, encoding: "utf8" });

const form = ".github/ISSUE_TEMPLATE/report.yml";
const markdown = ".github/ISSUE_TEMPLATE/question.md";
const pr = "docs/PULL_REQUEST_TEMPLATE/fix.md";
function repository(check) {
  const cwd = mkdtempSync(join(tmpdir(), "writing-test-"));
  const git = (...args) => execFileSync("git", args, { cwd, stdio: "pipe" });
  const write = (file, body) => writeFileSync(join(cwd, file), body);
  try {
    git("init", "-q");
    mkdirSync(join(cwd, ".github/ISSUE_TEMPLATE"), { recursive: true });
    mkdirSync(join(cwd, "docs/PULL_REQUEST_TEMPLATE"), { recursive: true });
    write(form, [
      "name: Report", "description: Report a bug", "body:",
      "  - type: markdown", "    attributes: {value: Intro}",
      "  - type: input", "    attributes: {label: 'Version: app'}", "    validations: {required: true}",
      "  - type: textarea", "    attributes: {label: Details}",
    ].join("\n"));
    write(markdown, "---\nname: Question\n---\n## Question\n<!--\n## Hidden\n-->\n## Filed by\n");
    write(".github/ISSUE_TEMPLATE/config.yml", "blank_issues_enabled: false");
    symlinkSync("report.yml", join(cwd, ".github/ISSUE_TEMPLATE/link.yml"));
    write(pr, "## Change\n## Proof\n");
    git("add", ".");
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false",
      "commit", "-qm", "base");
    write(markdown, "## Uncommitted\n");
    check((args, input) => run(args, input, cwd));
    expect(git("diff", "--name-only").toString().trim()).toBe(markdown);
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

test("issue discovery uses the selected revision and excludes chooser config and links", () => repository(exec => {
  const list = exec(["issues", "HEAD"]);
  expect(list.status).toBe(0);
  expect(JSON.parse(list.stdout)).toEqual([markdown, form]);
  const outline = exec(["outline", "HEAD", markdown]);
  expect(JSON.parse(outline.stdout).map(f => f.label)).toEqual(["Question", "Filed by"]);
  for (const args of [["issues", "--help"], ["outline", "HEAD", ".github/ISSUE_TEMPLATE/link.yml"],
    ["outline", "HEAD", "../private"], ["issues", "unknown"]]) {
    expect(exec(args).status).toBe(1);
  }
}));

test("YAML forms skip static help, keep order and require answers", () => repository(exec => {
  expect(JSON.parse(exec(["outline", "HEAD", form]).stdout)).toEqual([
    { label: "Version: app", required: true }, { label: "Details", required: false },
  ]);
  const args = ["check", "issue", "HEAD", form];
  const partial = exec(args, "### Version: app\n1.0\n");
  expect(partial.status).toBe(0);
  expect(JSON.parse(partial.stdout).omitted).toEqual([2]);
  expect(exec(args, "### Details\nNotes").status).toBe(1);
  expect(exec(args, "### Version: app\n\n### Details\nNotes").status).toBe(1);
  expect(exec(args, "### Details\nNotes\n### Version: app\n1").status).toBe(1);
}));

test("repository PR sections override defaults and ignore code and comments", () => repository(exec => {
  const args = ["check", "pr", "HEAD", pr];
  expect(exec(args, "## Change\nSaved\n~~~md\n## Proof\n~~~\n## Proof\nPassed").status).toBe(0);
  expect(exec(args, "## Proof\nPassed\n## Change\nSaved").status).toBe(1);
  expect(exec(args, "## Change\nSaved\n## Proof\n<!-- pending -->").status).toBe(1);
}));

test("default PR and issue checks preserve the writing contracts", () => {
  const prBody = "## Why\nFewer retries\n## What changes\nStop after success";
  expect(run(["check", "pr"], prBody).status).toBe(0);
  expect(run(["check", "pr"], "## Why\nOnly a reason").status).toBe(1);
  const template = readFileSync(new URL("../skills/essentials/pr/assets/pull_request_template.md", import.meta.url), "utf8");
  expect(run(["check", "pr"], template).status).toBe(1);
  const completed = template.replace(/<[^<>]+>/g, "Complete");
  expect(run(["check", "pr"], completed).status).toBe(0);
  const issue = ["Version", "Problem", "Steps to reproduce", "Expected", "Actual", "Workaround"]
    .map(label => "## " + label + "\nDetails").join("\n");
  expect(run(["check", "issue"], issue).status).toBe(0);
  expect(run(["check", "issue"], issue.replace("## Expected", "## Actual")).status).toBe(1);
});

test("post checks report locations and categories without echoing private text", () => {
  const draft = "Visit https://example.org/home/page\n" + "/Users/" + "sample/Documents/file\nwriter@example.invalid";
  const result = run(["check", "post"], draft);
  expect(result.status).toBe(1);
  expect(result.stdout).toContain("2");
  expect(result.stdout).toContain("3");
  expect(result.stdout + result.stderr).not.toContain("sample");
  expect(result.stdout + result.stderr).not.toContain("writer");
  expect(run(["check", "post"], "Visit https://example.org/home/page").status).toBe(0);
  expect(run(["check", "post"], "Device 00000000-0000-0000-0000-000000000000").status).toBe(1);
  expect(run(["check", "post"], "  ").status).toBe(1);
});

test("GitHub attachment URLs pass while other device IDs are still flagged", () => {
  const id = "00000000-0000-0000-0000-000000000000";
  const url = "https://github.com/user-attachments/assets/" + id;
  const cell = `<img src="${url}" alt="Home page" width="400">`;
  const body = "## Why\nFewer retries\n## What changes\nStop after success\n## Before and after\n";
  const lines = [url, `![after.png](${url})`, `| ${cell} | ${cell} |`, `<${url}>`, `See ${url}.`, `Is this ${url}?`];
  for (const line of lines) {
    expect(run(["check", "pr"], body + line)).toMatchObject({ status: 0, stderr: "" });
    for (const leak of [`${line} on ${id}`, `${id} ${line}`]) {
      const result = run(["check", "pr"], body + leak);
      expect(result.status).toBe(1);
      expect(JSON.parse(result.stdout).findings).toEqual([{ line: 6, reason: "possible device ID" }]);
    }
  }
  for (const other of [`https://example.org/user-attachments/assets/${id}`, `${url}?device=${id}`,
    `https://example.org/?u=${url}`, `${url}/more`, `${url}.png`,
    '<img src="<url>" alt="Home page">', '<img alt="<what it shows>">', "![After](<url>)"]) {
    expect(run(["check", "post"], other).status).toBe(1);
  }
});
