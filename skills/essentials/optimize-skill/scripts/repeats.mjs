import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

// Match known operations only. Never return arguments, hashes or log text.
function callsIn(event) {
  const item = event?.item;
  if (event?.type === "item.completed" && item?.type === "command_execution" &&
      typeof item.command === "string") {
    return [{ name: "command_execution", input: { command: item.command, cwd: item.cwd } }];
  }
  if (event?.type !== "assistant" || !Array.isArray(event.message?.content)) return [];
  return event.message.content.filter(block =>
    block?.type === "tool_use" && ["Bash", "Read", "Grep", "Glob"].includes(block.name) &&
    block.input && typeof block.input === "object");
}

function fingerprint(name, input) {
  const keys = Object.keys(input).filter(key => key !== "description").sort();
  const data = keys.map(key => [key, input[key]]);
  return createHash("sha256").update(JSON.stringify([name, data])).digest("hex");
}

async function summarize(files) {
  const groups = new Map();
  let calls = 0;
  for (const [fileIndex, file] of files.entries()) {
    const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
    let line = 0;
    for await (const text of lines) {
      line++;
      if (!text.trim()) continue;
      for (const { name, input } of callsIn(JSON.parse(text))) {
        calls++;
        const key = fingerprint(name, input);
        if (!groups.has(key)) groups.set(key, { tool: name, count: 0, examples: [] });
        const group = groups.get(key);
        group.count++;
        if (group.examples.length < 3) group.examples.push([fileIndex + 1, line]);
      }
    }
  }
  const repeated = [...groups.values()].filter(g => g.count > 1).sort((a, b) => b.count - a.count);
  return { calls, repeats: repeated.slice(0, 10), omitted: Math.max(0, repeated.length - 10) };
}

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: repeats.mjs <visible-transcript.jsonl> ...");
  process.exitCode = 1;
} else {
  try {
    console.log(JSON.stringify(await summarize(files)));
  } catch {
    console.error("Cannot read trial JSONL. Check the supplied files and their format.");
    process.exitCode = 1;
  }
}
