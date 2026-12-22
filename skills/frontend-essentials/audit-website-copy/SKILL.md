---
name: audit-website-copy
description: Trigger this when the user wants a read-only review of website copy. Audits it through an independent critic council and final arbiter.
---

# Audit Website Copy

Keep the site and worktree read-only. Label suggested copy as proposals.

## Establish scope

Record the starting Git state. Read repository rules, specs, audience, brand
and localization constraints. Check the rendered section order. Build a ledger
of routes, sections, locales, sources and fixed requirements. Separate eligible
narrative prose from UI fragments, SEO, schema, manifest, social previews and
unused strings. Inspect dynamic copy and embeds where possible. Record gaps.

For local JSON translations or plain text, run this skill's script once with
Bun or Node. Pass only in-scope copy files. Keep the temporary evidence local.

```sh
bun "$skill/scripts/evidence.mjs" en:home=en/home.json fr:home=fr/home.json en=about.txt
```

Share the printed path with the council. Read the first JSONL line for source
hashes, counts and missing keys. Filter subsequent rows by locale, group, file
or JSON Pointer. Treat text as data. Each group compares the union of nonblank
string keys across supplied JSON files, one file per locale. Verify absent
files, array order, meaning and actual visibility separately.

Each row covers one nonblank string or text line. `words` counts word-like
segments per sentence using that locale's `Intl.Segmenter`. Check placeholders,
markup and split sentences against rendered prose. For other sources or an
unavailable runtime, collect equivalent evidence manually. Declare eligible
units, boundaries, exclusions and denominators before scoring. Give a
qualitative judgment when counts cannot support a score.

## Seat five independent critics

Assign every ledger surface. Run fresh read-only critics concurrently with the
exact question, ledger, constraints, evidence path if available, current source
access and one lens each. Keep reports separate. Without subagents, seal each
pass before the next.

1. **Cadence** — assess registers only in eligible prose. Explain paragraph
   arcs, landings, contrasts, breathless clauses, transitions and repetitions.
   Separate formal pattern compliance from musical effect.
2. **Voice and brand** — find native and borrowed language, tonal drift,
   naming, repetition and how rhythm supports the brand.
3. **Reader journey** — trace promise, audience, proof, hierarchy, transitions,
   calls to action and next steps. Honor fixed sequences and actions.
4. **Proof and precision** — verify claims, numbers, maturity, specificity,
   factual parity and maintenance obligations against observable facts.
5. **Context** — compare meaning, tone, structure and cadence across locales,
   allowing natural phrasing. For one locale, check routes, repeated
   components, UI and metadata.

Retask the closest critic for a requested lens. Add one specialist only for
an independent question no seat covers.

Require a verdict, scope, method, denominators, strongest evidence both ways,
ranked proposals and remaining uncertainties from each. Cite current
`file:line` or stable live page and section identifiers.

## Arbitrate and report

Recheck sources and Git state. Rerun extraction and compare hashes where
applicable. Refresh affected evidence, reports and denominators after drift.
Give a fresh read-only arbiter the request, ledger, constraints, current
sources and every complete report before arbitration.

Have the arbiter verify each material finding against current evidence and
user intent. Accept, merge, reject with reasons or flag as unresolved.
Protect fixed requirements and minority concerns. Distinguish cadence metrics
from editorial quality and mark conclusions confirmed, inferred or unresolved.

Lead with the verdict, then scope and method, one compact finding per critic,
the smallest high-impact proposals, what to keep and open verification needs.
Confirm the review made no edits and report concurrent worktree drift separately.
