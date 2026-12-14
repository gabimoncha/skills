import { createHash } from "node:crypto";
import { lstatSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

// Validate with the native parser, then walk tokens in source order. A lookup
// by value alone misattributes lines when several keys share the same copy.
function extractJSON(source, emit) {
  JSON.parse(source);
  const tokens = source.matchAll(/"(?:\\.|[^"\\])*"|[{}[\]]|[^,:\s{}[\]"]+/g);
  let token = tokens.next().value;
  let offset = 0, line = 1;
  function take() {
    const current = token;
    token = tokens.next().value;
    line += source.slice(offset, current.index).match(/\r\n?|\n/g)?.length ?? 0;
    offset = current.index;
    return current[0];
  }
  function visit(key) {
    const value = take();
    if (value === "{") {
      const seen = new Set();
      while (token[0] !== "}") {
        const name = JSON.parse(take());
        if (seen.has(name)) throw new Error("Duplicate JSON key at line " + line);
        seen.add(name);
        visit(key + "/" + name.replaceAll("~", "~0").replaceAll("/", "~1"));
      }
      take();
    } else if (value === "[") {
      let index = 0;
      while (token[0] !== "]") visit(key + "/" + index++);
      take();
    } else if (value.startsWith('"')) emit(key, line, JSON.parse(value));
  }
  visit("");
}

function collect(args) {
  if (!args.length) throw new Error("Expected locale[:group]=path arguments");
  const groups = new Map(), summaries = [], rows = [];
  for (const arg of args) {
    const match = /^([^:=]+)(?::([^=]+))?=(.+)$/.exec(arg);
    if (!match) throw new Error("Expected locale[:group]=path arguments");
    const [, tag, group = "", file] = match;
    const [locale] = Intl.Segmenter.supportedLocalesOf([tag]);
    if (!locale) throw new Error("Unsupported locale");
    const json = extname(file) === ".json";
    if ((!json && extname(file) !== ".txt") || !lstatSync(file).isFile()) {
      throw new Error("Use regular .json or .txt files");
    }
    const bytes = readFileSync(file);
    const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const sentence = new Intl.Segmenter(locale, { granularity: "sentence" });
    const word = new Intl.Segmenter(locale, { granularity: "word" });
    const summary = { locale, group, file, sha256: createHash("sha256").update(bytes).digest("hex"), strings: 0 };
    const keys = new Set();
    function emit(key, line, text) {
      if (!text.trim()) return;
      if (json) keys.add(key);
      summary.strings++;
      const words = Array.from(sentence.segment(text), ({ segment }) =>
        Array.from(word.segment(segment)).filter(part => part.isWordLike).length);
      rows.push({ locale, group, file, line, key, words, text });
    }
    if (json) {
      extractJSON(source, emit);
      if (!groups.has(group)) groups.set(group, new Map());
      const locales = groups.get(group);
      if (locales.has(locale)) throw new Error("Use distinct groups for JSON files in the same locale");
      locales.set(locale, { summary, keys });
    } else {
      source.split(/\r\n?|\n/).forEach((text, index) => emit(null, index + 1, text));
    }
    summaries.push(summary);
  }
  for (const locales of groups.values()) {
    const union = new Set();
    for (const { keys } of locales.values()) for (const key of keys) union.add(key);
    for (const { summary, keys } of locales.values()) {
      summary.missing = [...union].filter(key => !keys.has(key)).sort();
    }
  }
  return [{ sources: summaries }, ...rows].map(row => JSON.stringify(row)).join("\n") + "\n";
}

try {
  const evidence = collect(process.argv.slice(2));
  const path = join(mkdtempSync(join(tmpdir(), "audit-copy-")), "evidence.jsonl");
  writeFileSync(path, evidence, { mode: 0o600 });
  console.log(path);
} catch (error) {
  console.error("audit-website-copy:", error instanceof SyntaxError ? "Invalid JSON" : error.message);
  process.exitCode = 1;
}
