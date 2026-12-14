import { execFileSync, spawnSync } from "node:child_process";
import { lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

const config = /(?:^|\/)(?:\.?mise(?:\.[^/]+)?|\.?miserc|\.?mise\/(?:config\/)?config(?:\.[^/]+)?)\.toml$/;
const setup = /(?:^|\/)(?:(?:bin|scripts|mise-tasks|\.github\/workflows)\/|(?:.*\.)?(?:sh|zsh|bash|Brewfile|Makefile|mise\.lock)$|(?:package\.json|Dockerfile|install|setup|\.tool-versions)$)/;
const excluded = /(?:^|\/)(?:\.env(?:[./]|$)|(?:node_modules|vendor|dist|skills)\/|(?:secrets?|credentials?)(?:[./]|$)|[^/]*\.(?:key|pem)$)/i;
const hasExec = /\bexec\s*\(/;

function scan() {
  const paths = execFileSync("git", ["ls-files", "-z", "--cached"], {
    encoding: "utf8", maxBuffer: 32 * 1024 * 1024,
  }).split("\0").filter(Boolean);
  const rows = [], pins = [], minimums = [], exec = [], skipped = [];
  for (const path of new Set(paths.sort())) {
    if (excluded.test(path) || !(config.test(path) || setup.test(path))) continue;
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size > 1024 * 1024 || realpathSync(path) !== resolve(path)) {
      skipped.push(path);
      continue;
    }
    const source = readFileSync(path, "utf8");
    if (source.includes("\0")) {
      skipped.push(path);
      continue;
    }
    const lines = source.split(/\r?\n/);
    if (lines.at(-1) === "") lines.pop();
    const row = { path, lines: lines.length };
    const sections = new Set();
    lines.forEach((line, i) => {
      if (/^\s*#/.test(line)) return;
      const pin = path.endsWith(".tool-versions")
        ? line.match(/^\s*mise\s+v?(\d+\.\d+\.\d+)\b/)
        : line.match(/^\s*(?:export\s+)?["']?(?:(?:pinned_)?mise_version|mise)["']?\s*[:=]\s*["']?v?(\d+\.\d+\.\d+)\b/i);
      if (pin) pins.push([path, i + 1, pin[1]]);
      if (!config.test(path)) return;
      const min = line.match(/^\s*min_version\s*=\s*(?:\{\s*(?:soft|hard)\s*=\s*)?["']v?(\d+\.\d+\.\d+)/);
      if (min) minimums.push([path, i + 1, min[1]]);
      if (hasExec.test(line)) exec.push([path, i + 1]);
      const section = line.match(/^\s*\[+\s*([\w-]+)/);
      if (section) sections.add(section[1]);
    });
    if (sections.size) row.sections = [...sections].sort();
    rows.push(row);
  }
  const inventory = join(mkdtempSync(join(tmpdir(), "mise-review-")), "inventory.jsonl");
  writeFileSync(inventory, rows.map(row => JSON.stringify(row) + "\n").join(""), { mode: 0o600 });
  console.log(JSON.stringify({ inventory, candidates: rows.length, pins, minimums, exec, skipped }));
}

// Run only explicit, already verified binaries. Never forward the caller's
// environment or emit the settings or raw diagnostics from the config.
function check(binary, ...files) {
  if (!binary || !isAbsolute(binary) || !files.length) throw new Error("check requires an absolute binary path and configs");
  const home = mkdtempSync(join(tmpdir(), "mise-check-"));
  function run(file, ...args) {
    return spawnSync(binary, args, {
      cwd: "/", timeout: 15000, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
      env: {
        HOME: home, PATH: "/usr/bin:/bin", LC_ALL: "C",
        MISE_STATE_DIR: join(home, "state"), MISE_CACHE_DIR: join(home, "cache"),
        MISE_DATA_DIR: join(home, "data"), MISE_SELF_UPDATE_AUTO: "0", MISE_AUTO_INSTALL: "0",
        MISE_NO_HOOKS: "1", MISE_NO_ENV: "1", MISE_GLOBAL_CONFIG_FILE: file,
      },
    });
  }
  try {
    const info = run(join(home, "empty.toml"), "--version");
    const version = info.stdout?.match(/^v?(\d+\.\d+\.\d+)\b/)?.[1];
    if (info.status !== 0 || !version) throw new Error("Unable to confirm mise version");
    const results = files.map(file => {
      if (hasExec.test(readFileSync(file, "utf8"))) return { file, status: "skipped-exec" };
      const result = run(realpathSync(file), "settings", "ls", "--json");
      const diagnostics = result.stderr?.trim() || "";
      const blocked = result.status !== 0 || /parse error|error (?:loading|parsing)|failed to parse/i.test(diagnostics);
      let settings;
      try {
        settings = JSON.parse(result.stdout);
      } catch {
        // A successful exit alone cannot confirm settings were loaded.
      }
      const valid = settings && typeof settings === "object" && !Array.isArray(settings);
      const status = blocked ? "blocked" : diagnostics || !valid ? "review" : "ok";
      const location = diagnostics.match(/line \d+, column \d+/)?.[0];
      return { file, status, location };
    });
    console.log(JSON.stringify({ binary, version, results }));
    if (results.some(r => r.status !== "ok")) process.exitCode = 1;
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

function docs(...topics) {
  const { tree, truncated } = JSON.parse(readFileSync(0, "utf8"));
  if (truncated !== false || !Array.isArray(tree)) throw new Error("Incomplete tree. Query the docs subtree separately.");
  const paths = tree.filter(item => item.type === "blob").map(item => item.path)
    .filter(path => /^(docs\/.*\.md|settings\.toml|CHANGELOG\.md)$/.test(path))
    .filter(path => topics.some(topic => path.toLowerCase().includes(topic.toLowerCase())));
  if (!paths.length) throw new Error("No matching documentation paths");
  console.log(paths.sort().join("\n"));
}

try {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === "scan") scan();
  else if (mode === "check") check(...args);
  else if (mode === "docs") docs(...args);
  else throw new Error("Expected scan, check or docs");
} catch (error) {
  console.error("mise-review:", error instanceof SyntaxError ? "Invalid tree JSON" : error.message);
  process.exitCode = 1;
}
