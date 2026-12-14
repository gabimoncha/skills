import { execFileSync } from "node:child_process";

function git(...args) {
  try {
    return execFileSync("git", ["--literal-pathspecs", ...args], {
      encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, LC_ALL: "C" },
    });
  } catch (error) {
    if (error.code === "ENOBUFS") throw new Error("Too much output. Narrow the paths.");
    throw new Error("Git failed. Check the repository, revision and paths.");
  }
}

function tree(paths) {
  const names = git("ls-files", "--cached", "-z", "--", ...paths).split("\0").filter(Boolean);
  if (!names.length) throw new Error("No matching tracked files.");
  const root = new Map();
  for (const name of names.sort()) {
    let parent = root;
    for (const part of name.split("/")) {
      if (!parent.has(part)) parent.set(part, new Map());
      parent = parent.get(part);
    }
  }
  function nodes(parent) {
    return Array.from(parent, ([label, children]) => children.size
      ? { label: label + "/", children: nodes(children) }
      : { label });
  }
  return { view: "tree", nodes: nodes(root) };
}

function diff(args) {
  const separator = args.indexOf("--");
  const comparison = separator === -1 ? args : args.slice(0, separator);
  const paths = separator === -1 ? [] : args.slice(separator + 1);
  if (comparison.length > 1 || (comparison[0]?.startsWith("-") && comparison[0] !== "--staged")) {
    throw new Error("Usage: diff [--staged | revision | base...head] [-- paths...]");
  }
  // One snapshot. NUL-delimited raw records supply exact names even for
  // renames, binary changes and paths containing whitespace or quotes.
  const raw = git("diff", "--patch-with-raw", "-z", "--relative", "--no-color",
    "--no-ext-diff", "--no-textconv", "--find-renames", "--submodule=short",
    "--unified=3", "--diff-algorithm=myers", ...comparison, "--", ...paths);
  if (!raw) throw new Error("No matching changes. Check the comparison and paths.");
  const boundary = raw.indexOf("\0\0");
  if (boundary < 0) throw new Error("Expected Git raw records and patches.");
  const records = raw.slice(0, boundary).split("\0");
  const patches = raw.slice(boundary + 2).split(/(?=^diff --git )/m);
  const files = [];
  for (let i = 0; i < records.length;) {
    const header = records[i++];
    if (!/^:[^:]/.test(header) || / U$/.test(header)) {
      throw new Error("Unmerged files. Select resolved paths or compare commits.");
    }
    const from = records[i++];
    const name = / [RC]\d+$/.test(header) ? from + " → " + records[i++] : from;
    files.push({ name, patch: patches[files.length] });
  }
  if (files.length !== patches.length) throw new Error("Could not match Git paths to patches.");
  return { view: "diff", files };
}

export function gitView([mode, ...args]) {
  if (mode === "tree") return tree(args);
  if (mode === "diff") return diff(args);
  throw new Error("Expected diff or tree. See VIEWER.md");
}
