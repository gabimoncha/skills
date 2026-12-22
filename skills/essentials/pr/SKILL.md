---
name: pr
description: Trigger this when drafting or editing a GitHub pull request description. Adds a before-and-after visual, UI evidence, risks and rollout steps.
metadata:
  internal: true
---

# Pull request body

From the repository root, set `summary` to this skill's absolute `scripts/summary.mjs` path. Use Node or Bun with verified local refs.

```sh
node "$summary" "$base" HEAD
```

This compares committed changes since the merge base, lists up to 20 paths and finds PR templates on the base. Check omitted paths and read relevant changes before claiming behavior. For an empty comparison verify the refs. Without local history use the host's PR diff.

Follow the repository's selected template and instructions. Check the default branch if different from the base. Read just the applicable template. For a repository with none, use [the default template](assets/pull_request_template.md). Copy that asset when setting up a new project.

## Write for a reviewer new to the code

Skip the preamble. Use product language and the repository glossary. Keep the template's order, remove unused optional sections and replace every prompt.

- **Why** — explain the problem or goal in one or two sentences. Link the issue when available.
- **What changes** — tell each story in two or three sentences. What does the user do, what happened before and what happens now?
- Show one before-and-after visual with plain labels. For waits on users, services, devices or timers, use a Mermaid state diagram with failures, timeouts, cancellation and retries where relevant. Otherwise choose the smallest [view](references/visuals.md).
- **Technical notes** — put code names and edge cases here under a heading, up to five bullets. Drop it when redundant.
- **Before and after** — for UI changes, show cropped screenshots side by side. Explain a missing before capture. Include a short recording for flows or animations.
- **Risk** — only for irreversible changes or ones touching auth, data, secrets or production. Say what can break and for whom.
- **After merge** — list manual steps in order, if any.

Use `github-writing` when available for final checks. Otherwise verify template order, evidence and privacy manually. Drafting grants no permission to publish.
