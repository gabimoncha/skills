---
name: show-me
description: Trigger this when the current topic needs explaining with a concise visual, interactive diff, tree or diagram.
disable-model-invocation: true
metadata:
  internal: true
---

Lead with one focused visual. Skip the preamble. Keep sensitive data local.

## Git changes and file trees

Run from the repo root. Set `viewer` to this skill's absolute `scripts/render.mjs` path. Use Bun or Node. Pick one command and scope it to relevant, shareable paths. Both modes use tracked files only.

```sh
bun "$viewer" diff HEAD -- src    # staged + unstaged vs HEAD
bun "$viewer" diff --staged       # staged only
bun "$viewer" diff -- src         # unstaged only
bun "$viewer" diff main...HEAD    # branch changes
bun "$viewer" tree src tests      # tracked paths in the index
```

Pass the printed path directly to the preview tools. Skip reading the patch, generated HTML and template into context. If empty, report the scope checked.

## Other views

- Use [viewer inputs](VIEWER.md) for proposed diffs, annotated call or component trees and shared layers. Nest parts inside owners and place peers side by side.
- Sketch logic in pseudocode. Show a complete block for a copyable result.
- Draw messages in sequence, decisions as flows and state transitions with labeled events. Use one meaning per color plus text or symbols. Match product styling for UI.

## Delivery

In T3, use HTML for diagrams, comparisons, diffs and expandable trees. Call `html_preview` first at desktop and phone widths in opposite appearances. Check images and console, fix issues and preview again. Call `html_render` with that file and the measured desktop height within tool limits. Keep custom HTML self-contained, fluid and transparent. Use T3 theme variables with fallbacks and render data as text.

Elsewhere use Markdown diffs, indented trees or Mermaid with labeled subgraphs and consistent `classDef` strokes. Use a text sketch if needed. For interactive HTML, link the temporary file. On a local desktop open its quoted path with `open` (macOS), `xdg-open` (Linux), `wslview` (WSL) or `Start-Process -FilePath` (PowerShell). On headless hosts or failure include the Markdown equivalent.
