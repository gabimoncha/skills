import { spawnSync } from "node:child_process";

function git(...args) {
  const result = spawnSync("git", ["-c", "core.warnAmbiguousRefs=true", ...args], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, LC_ALL: "C" },
  });
  if (result.error && "code" in result.error && result.error.code === "ENOBUFS") {
    throw new Error("Git output exceeds 32 MiB.");
  }
  if (result.status !== 0 || result.stderr.includes("ambiguous")) {
    throw new Error("Cannot run git " + args[0] + ". Check the repository, history and unambiguous refs.");
  }
  return result.stdout;
}

function commit(ref) {
  const hash = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").trim();
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(hash)) throw new Error("Expected one commit per ref.");
  return hash;
}

function templates(base) {
  const tree = git("ls-tree", "-rz", "--full-tree", "--format=%(objectmode)%x09%(path)", base);
  const template = /^(?:(?:docs|\.github)\/)?pull_request_template(?:\/[^/]+)?\.md$/i;
  return tree.split("\0").filter(entry => /^100(?:644|755)\t/.test(entry))
    .map(entry => entry.slice(7)).filter(path => template.test(path)).sort();
}

function summarize(base, head) {
  const start = git("merge-base", "--all", base, head).trim();
  if (start.includes("\n")) throw new Error("Multiple merge bases. Verify the comparison with the host.");
  const stats = git("diff", "--numstat", "-z", "--no-ext-diff", "--no-textconv",
    "--find-renames", "--no-relative", start, head, "--").split("\0");
  let additions = 0, deletions = 0, binary = 0, renames = 0;
  const paths = [];
  for (let i = 0; i < stats.length - 1;) {
    const [, added, removed, path] = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(stats[i++]);
    if (added === "-") binary++;
    else {
      additions += Number(added);
      deletions += Number(removed);
    }
    // With -z a rename has an empty name followed by two NUL-delimited paths.
    if (path) paths.push(path);
    else {
      renames++;
      paths.push(stats[i++] + " → " + stats[i++]);
    }
  }
  const preview = paths.sort().slice(0, 20);
  return {
    files: paths.length, additions, deletions, binary, renames,
    paths: preview, omitted: paths.length - preview.length, templates: templates(base),
  };
}

try {
  const refs = process.argv.slice(2);
  if (!refs.length || refs.length > 2 || refs.some(ref => !ref || ref.startsWith("-"))) {
    throw new Error("Usage: summary.mjs <base> [head=HEAD]");
  }
  console.log(JSON.stringify(summarize(commit(refs[0]), commit(refs[1] ?? "HEAD"))));
} catch (error) {
  console.error("pr:", error.message);
  process.exitCode = 1;
}
