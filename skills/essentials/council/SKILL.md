---
name: council
description: Trigger this when the user mentions "council" or "delegates council". Compare independent answers to the same question and report consensus and differences.
---

# Council

Use for a requested panel on one decision. Questions about the skill itself,
single reviews and parallel searches for different facts need no council.
When asked only to reconcile existing reports, go straight to verification.

## Default delegates

Honor the user's model, provider, effort and count choices first. Otherwise
run three delegates, one per provider. Use the high-impact row whenever
both rows apply.

| Work | Claude | Codex | Antigravity |
| --- | --- | --- | --- |
| Implementation, copywriting, design review and everyday work | Opus high | GPT Astra medium | Gemini Neon medium |
| Hard problems, prompts, agent rules and other high-impact decisions | Fable high | GPT Astra high | Gemini Neon high |

In T3, resolve the models and effort settings from the provider catalog.
Always use the latest enabled model version.
Claude uses `effort`, Codex uses `reasoningEffort` and Antigravity uses
`thought_level`. Report unavailable choices and use only permitted fallbacks.
With fewer than two delegates, report an incomplete council.

## Run the council

1. **Set the brief.** Give everyone the same question, original intent,
   constraints, sources, current snapshot and expected deliverable. Include
   the user's exact instructions and any requested rubric. Keep the work
   read-only. Only the lead may act on separately authorized changes.
2. **Run independently.** Start fresh contexts in parallel within available
   capacity. Each delegate answers the whole question with a recommendation,
   supporting evidence, strongest objection and uncertainties. Keep first
   answers private from one another until every delegate reports or is blocked.
   For a requested debate, share the disputed points after that first pass.
3. **Verify and reconcile.** Check decisive claims against the sources and
   account for missing reports. A majority can be wrong. Preserve supported
   minority concerns and distinguish agreement on facts from preferences.
4. **Report.** Lead with your recommendation. Name who participated, what
   everyone agrees on, where they differ and why, and which choices remain
   for the user. Call partial agreement partial. Deliver any requested plan,
   draft or comparison alongside it.

Use scores or further rounds only when requested. Respect the user's stopping
rule and budget. Keep results in the conversation unless publishing was authorized.
