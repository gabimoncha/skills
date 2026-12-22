---
name: github-writing
description: Trigger this when writing GitHub PRs, issues, comments, reviews or discussions for the user. Applies repository templates, issue forms, disclosure and privacy checks.
metadata:
  internal: true
---

# GitHub writing

Apply `clarity`'s reply rules, technical writing and `unslop` when installed. Prove causes and fixes. Explain unfamiliar terms. Ask nothing of the reader.

Keep repository sections in order. Set `draft` to this skill's absolute `scripts/draft.mjs` path. Use Bun at the Git root with a verified default branch ref. Otherwise check manually on GitHub.

- For PRs use `pr` when installed. Otherwise check repository templates manually.
- For issues, run `bun "$draft" issues "$ref"`. Pick the applicable template. Use `bun "$draft" outline "$ref" "$template"` for ordered fields. Read it for instructions, choices and required checkboxes.

## Issues

Without a template use Version, Problem, Steps to reproduce, Expected, Actual and Workaround in order. Lead the explanation with the effect. Include versions and a short relevant log excerpt.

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
