---
name: show-me
description: Explain the current topic with a concise visual, interactive diff, tree or diagram.
disable-model-invocation: true
metadata:
  internal: true
---

Lead with the smallest visual that answers the current question. Keep only the labels, boundaries and decisions that matter. Put any explanation beside the part it explains. Skip the preamble.

## Choose the shape

- **Logic** — sketch the decision in pseudocode. Show the complete block when the user needs to copy it or most of it is new.
- **Changes** — show a focused diff of code, file layout, component structure, calls or state transitions. Preserve enough context to see ownership and order.
- **Hierarchy** — draw calls in execution order, components with relevant state and module boundaries, or files with a short responsibility beside each. Collapse secondary branches.
- **Topology** — nest parts inside their owner, put peers side by side and draw a shared resource once underneath. Use arrows only for actual direction.
- **Flow** — use a sequence for messages, a state diagram for transitions or a flowchart for decisions. Label paths with events or conditions.
- **UI or comparison** — show one focused HTML view using the product's typography, spacing and labels.

Give each color one meaning across views, such as owner or state. Pair it with a label, symbol or line style. Use theme colors for both appearances.

## Show it

1. In T3 with `html_preview` and `html_render`, use inline HTML for diagrams, comparisons, diffs and expandable trees. For diffs, trees and shared layers, use the [bundled viewer](VIEWER.md). For other shapes, write a self-contained HTML document with inline CSS and scripts. Keep the page transparent and fluid, without an outer frame, side padding or viewport heights. Use T3's `--foreground`, `--border`, `--chart-1` through `--chart-6` and font variables with standalone fallbacks. Use text nodes for data and escape any data embedded in HTML.
2. Call `html_preview` first. Inspect the image, console and content height. Check a narrow phone width and the opposite appearance. Fix clipping, contrast or errors and preview again. Pass the same finished document and measured desktop height within the tool's limits to `html_render`. Let the visual speak for itself.
3. Without inline HTML, use Markdown for simple views. Use fenced `diff`, pseudocode, indented trees or Mermaid with labeled subgraphs and consistent `classDef` strokes. If diagrams cannot render, use a text sketch.
4. When interaction or layout matters outside T3, save a standalone HTML file in a temporary directory and link it. On a local desktop, open the quoted path using macOS `open`, Linux `xdg-open`, WSL `wslview` or Windows PowerShell `Start-Process -FilePath`. On remote or headless hosts or if opening fails, provide the file and a short Markdown equivalent.

Keep sensitive content local. Use synthetic data for reusable examples and tests.
