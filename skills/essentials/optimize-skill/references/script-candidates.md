# Script candidates

## Find the boundary

Trace a representative run. Mark where a model repeatedly translates data
between tools, reads a whole file to extract a few fields, counts, sorts,
applies a template or checks a fixed rule. For example, a PR skill can ask Git
for a bounded change summary. The model still explains the user impact.

With visible pilot or baseline transcripts, use the optional local helper
from this skill's directory.

```sh
node scripts/repeats.mjs "$first/transcript.jsonl" "$second/transcript.jsonl"
```

It groups Claude Code reads, searches and shell calls and Codex CLI completed
commands by tool and arguments, ignoring descriptions. It shows the ten most
repeated groups and up to three `[file, line]` examples each, numbered from
one in argument order. Inspect the cited events locally. The same call can be
necessary in each run, and equivalent work with different arguments can go
undetected. Never pass withheld evidence or private histories.

## Build one candidate

1. Reuse an existing command when it already provides the result. Add a
   helper under the candidate's `scripts/` only when it saves repeated work
   or prevents observable mistakes. Keep a simple one-off instruction in prose.
2. Specify accepted inputs, stable ordering, output schema, failure behavior,
   runtime and permitted effects. Keep approval and publication outside the
   helper. Prefer built-ins. Resolve bundled assets relative to the script.
3. Read data directly from scoped files or stdin. Return only useful fields,
   counts or a temporary artifact path. Handle malformed input explicitly.
   Keep private data out of diagnostics. Preserve the target's permissions.
4. Replace the manual steps with one invocation, when to use it, how to
   interpret its result and the fallback if unavailable. Avoid making the
   model copy inputs into JSON or read back an entire generated file.

## Prove the change

Freeze representative, empty, malformed and boundary fixtures. Test normal
outputs against an independent answer key, repeat with identical input, check
exit codes and inspect file changes. Test the fallback and run from outside
the skill's directory with only installed files available. Keep these tests
separate from the grader. An implementation cannot certify its own answer.

Compare complete workflows on matched cases, including preparation,
tool output seen by the model, failures, retries and final answers. Count
manual steps or bytes as diagnostics. Measure actual tokens or elapsed time
before claiming either saving. Reject changes that lose evidence or introduce
unauthorized effects, even if they shorten the prompt.
