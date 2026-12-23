---
name: github-writing
description: Trigger this when writing GitHub PRs, issues, comments, reviews or discussions for the user. Applies prose rules, issue templates, attribution and a privacy check.
metadata:
  internal: true
---

# GitHub writing

This skill owns how GitHub text reads, issue templates and attribution, and the check before publishing. `pr` owns what a PR body contains, so load it for PRs. Without it, fill the repository's PR template in order, or use Why and What changes when the repository has none.

Set `draft` to this skill's absolute `scripts/draft.mjs` path. Use Bun at the Git root with a verified default branch ref. Otherwise check manually on GitHub.

## Prose

- Lead with the effect on the user, with no preamble or closing offer. Use product language and the repository glossary. Explain unfamiliar terms.
- Name who does what. Repeat the subject when `it`, `this` or `they` could mean two things, and use a verb that says the action: sends, stores, deletes, shows.
  - Before: "The video's play event waited in memory and was lost with the tab. Now it leaves at once."
  - After: "The player kept the play event in memory, and closing the tab deleted the event. Now the player sends the event to the server at once."
- Clear beats short, even where a template asks for one sentence.
- State only causes and fixes you proved.

## Issues

Run `bun "$draft" issues "$ref"` and pick the applicable template. Use `bun "$draft" outline "$ref" "$template"` for ordered fields. Read the template for instructions, choices and required checkboxes. Without a template use Version, Problem, Steps to reproduce, Expected, Actual and Workaround in order. Include versions and a short relevant log excerpt.

Follow attribution rules in the template, form, contributing or triage guide exactly once. Otherwise end with this note using the actual harness, model and account login from `gh api user --jq .login`. Ask the user if the login is unavailable.

```markdown
> [!NOTE]
> This issue was reported by <harness> <model> with @<login>'s permission.
```

## Before publishing

```sh
bun "$draft" check issue "$ref" "$template" < "$body"
```

Use `pr` or `issue`, omitting ref and path for default sections. Use `check post` for titles and free text. Inspect findings and omitted fields by number. Check attachments and quotes too. Remove local paths, simulator IDs, emails and tokens. Pattern checks can miss private details. Publish only with authorization.
