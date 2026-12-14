import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gitView } from "./git.mjs";

const text = value => typeof value === "string";
const list = (items, valid) => Array.isArray(items) && items.length > 0 && items.every(valid);
const node = item => text(item?.label) && (item.children == null ||
  (Array.isArray(item.children) && item.children.every(node)));
const valid = input =>
  (input?.view === "diff" && list(input.files, file => text(file?.name) && text(file.patch))) ||
  (input?.view === "tree" && list(input.nodes, node)) ||
  (input?.view === "topology" && text(input.shared) &&
    list(input.groups, group => text(group?.label) && list(group.items, text)));

try {
  const args = process.argv.slice(2);
  const input = args.length ? gitView(args) : JSON.parse(readFileSync(0, "utf8"));
  if (!valid(input)) throw new Error("Expected a nonempty diff, tree or topology. See VIEWER.md");
  const template = readFileSync(new URL("../assets/viewer.html", import.meta.url), "utf8");
  // A literal '<' could end the script element even inside a JSON string.
  const data = JSON.stringify(input).replaceAll("<", "\\u003c");
  const html = template.replace("<!--payload-->", () => data);
  if (args.length) {
    const path = join(mkdtempSync(join(tmpdir(), "show-me-")), "index.html");
    writeFileSync(path, html, { mode: 0o600 });
    console.log(path);
  } else process.stdout.write(html);
} catch (error) {
  console.error("show-me:", error instanceof SyntaxError ? "Invalid JSON. See VIEWER.md" : error.message);
  process.exitCode = 1;
}
