# Interactive views

For Git diffs and tracked paths use the direct commands in [SKILL.md](SKILL.md). For custom views write one JSON object in a temporary directory and run the same viewer without arguments.

```sh
bun "$viewer" < "$tmp/view.json" > "$tmp/show-me.html"
```

Choose one input shape. The output works offline. Follow the preview and delivery steps in [SKILL.md](SKILL.md). If neither runtime is available, use the Markdown fallback.

## Diff

Supply one unified patch per file, with real hunk headers and a leading space on context lines. Collect patches without ANSI colors. JSON-encode the text with a serializer. Scope the files to the question and use distinct labels, including the old name for a rename.

```json
{
  "view": "diff",
  "files": [
    {"name": "format.ts", "patch": "@@ -8,2 +8,2 @@\n-  return title\n+  return title.trim()\n }"},
    {"name": "format.test.ts", "patch": "@@ -0,0 +1 @@\n+expect(format(' Hi ')).toBe('Hi')"}
  ]
}
```

## Tree

Use nested children for files, components or calls. Set `open` to override the default of expanding the first level.

```json
{
  "view": "tree",
  "nodes": [
    {"label": "publish()", "children": [
      {"label": "format()", "note": "Trim the title"},
      {"label": "save()", "children": [{"label": "writeFile()"}]}
    ]}
  ]
}
```

## Topology

Use columns for peers that share one foundation. For other relationships draw the actual connections in custom HTML.

```json
{
  "view": "topology",
  "groups": [
    {"label": "Editor", "items": ["Draft", "Preview"]},
    {"label": "Reader", "items": ["Search", "Article"]}
  ],
  "shared": "Shared document store"
}
```
