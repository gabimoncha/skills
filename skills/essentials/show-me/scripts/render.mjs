import { readFileSync } from "node:fs";

// Keep the payload inert until the viewer reads it as text. A literal '<'
// could end the script element even inside a JSON string.
const input = JSON.parse(readFileSync(0, "utf8"));
const text = value => typeof value === "string";
const list = (items, valid) => Array.isArray(items) && items.length > 0 && items.every(valid);
const node = item => text(item?.label) && (item.children == null ||
  (Array.isArray(item.children) && item.children.every(node)));
const valid =
  (input?.view === "diff" && list(input.files, file => text(file?.name) && text(file.patch))) ||
  (input?.view === "tree" && list(input.nodes, node)) ||
  (input?.view === "topology" && text(input.shared) &&
    list(input.groups, group => text(group?.label) && list(group.items, text)));
if (!valid) throw new Error("Expected a nonempty diff, tree or topology. See VIEWER.md");

const template = readFileSync(new URL("../assets/viewer.html", import.meta.url), "utf8");
const data = JSON.stringify(input).replaceAll("<", "\\u003c");
process.stdout.write(template.replace("<!--payload-->", () => data));
