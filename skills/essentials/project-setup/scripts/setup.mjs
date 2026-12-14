import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, matchesGlob } from "node:path";

const templates = new Map([
  [".worktreeinclude", "worktreeinclude"], ["t3.json", "t3.json"],
  ["AGENTS.md", "AGENTS.template.md"], ["CLAUDE.md", null],
]);
for (const file of ["DESIGN.md", "PRODUCT.md", "GLOSSARY.md", "docs/agents/dev-runtime.md",
  "docs/agents/git-workflow.md", "docs/agents/verification.md"]) templates.set(file, file);

function template(file) {
  const asset = templates.get(file);
  return asset ? readFileSync(new URL("../assets/" + asset, import.meta.url), "utf8") : "@AGENTS.md\n";
}

function stage(files) {
  if (!files.length || files.some(file => !templates.has(file))) {
    throw new Error("Specify template destinations from " + [...templates.keys()].join(", "));
  }
  const dir = mkdtempSync(join(tmpdir(), "project-setup-"));
  for (const file of new Set(files)) {
    const destination = join(dir, file);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, template(file), { flag: "wx" });
  }
  console.log(dir);
}

// Inspect regular files only, including each ancestor of workspace manifests.
function regular(file) {
  return file.split("/").every((part, i, parts) => {
    const stat = lstatSync(parts.slice(0, i + 1).join("/"), { throwIfNoEntry: false });
    return i === parts.length - 1 ? stat?.isFile() : stat?.isDirectory();
  });
}

const signals = {
  web: ["@tanstack/react-start", "next", "react-dom", "vite", "tailwindcss"],
  mobile: ["expo", "expo-router", "expo-dev-client", "nativewind", "uniwind", "react-native"],
  api: ["elysia", "express", "@nestjs/core"],
  data: ["convex", "drizzle-orm", "@neondatabase/serverless", "firebase", "@supabase/supabase-js"],
  auth: ["better-auth", "@clerk/react", "@clerk/nextjs", "@clerk/expo", "@clerk/tanstack-react-start"],
  hosting: ["alchemy", "wrangler", "vercel"],
  checks: ["oxlint", "oxfmt", "tsrs", "fallow", "react-doctor", "eslint", "prettier", "@biomejs/biome", "husky", "knip"],
  tests: ["bun test", "vitest", "convex-test", "@playwright/test", "detox", "agent-browser", "agent-device"],
  env: ["varlock", "@infisical/sdk"],
};

function manifest(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new Error("Cannot parse " + file);
  }
}

function inspect() {
  const files = ["bun.lock", "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bunfig.toml",
    "mise.toml", ".mise.toml", "hk.pkl", "turbo.json", "eas.json", "vercel.json",
    ".github/pull_request_template.md", ...templates.keys()].filter(regular);
  const manifests = {};
  const known = new Set(Object.values(signals).flat());
  function record(file, json) {
    const names = Object.keys({ ...json.dependencies, ...json.devDependencies, ...json.peerDependencies });
    if (Object.values(json.scripts ?? {}).some(command => /^\s*bun\s+test(?:\s|$)/.test(command))) {
      names.push("bun test");
    }
    manifests[file] = names.filter(name => known.has(name)).sort();
  }
  if (regular("package.json")) {
    const root = manifest("package.json");
    record("package.json", root);
    const patterns = root.workspaces?.packages ?? root.workspaces ?? [];
    if (patterns.length) {
      const paths = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard",
        "--", "*/package.json"], { encoding: "utf8", stdio: "pipe" });
      for (const path of paths.split("\0").filter(Boolean).sort()) {
        const matches = pattern => matchesGlob(dirname(path), pattern.replace(/\/$/, ""));
        if (patterns.some(p => !p.startsWith("!") && matches(p)) &&
            !patterns.some(p => p.startsWith("!") && matches(p.slice(1))) && regular(path)) {
          record(path, manifest(path));
        }
      }
    }
  }
  const found = new Set(Object.values(manifests).flat());
  const unconfirmed = Object.keys(signals).filter(layer => !signals[layer].some(name => found.has(name)));
  console.log(JSON.stringify({ files, manifests, unconfirmed }));
}

function check() {
  const errors = [];
  for (const file of templates.keys()) {
    if (!regular(file)) {
      if (["AGENTS.md", "CLAUDE.md", "t3.json", ".worktreeinclude"].includes(file)) errors.push(file + " missing or linked");
      continue;
    }
    const content = readFileSync(file, "utf8").trim();
    if (!content) errors.push(file + " empty");
    if (file === "CLAUDE.md" && content !== "@AGENTS.md") errors.push(file + " should only reference AGENTS.md");
    if (file === "t3.json") {
      const required = JSON.parse(template(file)).scripts[0];
      if (!manifest(file).scripts?.some(s => s.name === required.name && s.runOnWorktreeCreate === true &&
        s.command === required.command)) errors.push(file + " missing the worktree Setup command");
    }
    if (file === ".worktreeinclude" && /^(?!\s*#).*\/\*+\s*$/m.test(content)) errors.push(file + " use folder/ instead of folder/*");
    if (file.endsWith(".md")) {
      const slots = template(file).match(/<(?![!])[^<>]+>/g) ?? [];
      if (slots.some(slot => content.includes(slot))) errors.push(file + " contains template placeholders");
    }
  }
  console.log(JSON.stringify({ errors }));
  if (errors.length) process.exitCode = 1;
}

const [mode = "inspect", ...files] = process.argv.slice(2);
try {
  if (mode === "stage") stage(files);
  else if (mode === "check" && !files.length) check();
  else if (mode === "inspect" && !files.length) inspect();
  else throw new Error("Use inspect, stage <destinations...> or check");
} catch (error) {
  console.error("project-setup:", error.message);
  process.exitCode = 1;
}
