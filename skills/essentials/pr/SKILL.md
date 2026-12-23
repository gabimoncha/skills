---
name: pr
description: Trigger this when drafting or editing a GitHub pull request description. Adds a before-and-after visual, uploaded UI screenshots, risks and rollout steps.
metadata:
  internal: true
---

# Pull request body

This skill owns what the body contains. Load `github-writing` before you write: it owns how the text reads and the check before publishing. Without it, name who does what in every sentence, even past a prompt's length limit, remove private details, and publish only with the user's permission.

From the repository root, set `summary` to this skill's absolute `scripts/summary.mjs` path. Use Node or Bun with verified local refs.

```sh
node "$summary" "$base" HEAD
```

This compares committed changes since the merge base, lists up to 20 paths and finds PR templates on the base. Check omitted paths and read relevant changes before claiming behavior. For an empty comparison verify the refs. Without local history use the host's PR diff.

## Sections

Use the repository's applicable template and instructions. Check the default branch if different from the base. For a repository with none, use [the default template](assets/pull_request_template.md). Always read the default template's prompts: they say when a PR needs a user story, recording, risk or rollout step. Fit what applies into the repository's own sections. Keep the chosen template's order, remove unused optional sections and replace every prompt.

Show one before-and-after visual with plain labels. For waits on users, services, devices or timers, use a Mermaid state diagram with any failures, timeouts, cancellation and retries. Otherwise choose the smallest [view](references/visuals.md). For UI changes, crop the screenshots and explain a missing before.

## Screenshots and recordings

Upload them with `gh attach`. A private repository is no reason to skip: it works there too, without a commit.

```sh
gh attach before.png after.png -R <owner>/<repo>
```

It prints one URL per file, in order. Put screenshots side by side in the body, and a recording's URL on its own line:

```markdown
| Before | After |
| --- | --- |
| <img src="<url>" alt="<what it shows>" width="400"> | <img src="<url>" alt="<what it shows>" width="400"> |
```

An upload is publishing, so it needs the same permission as the PR. Keep these files out of commits.

Only if `gh attach` is missing or fails, leave these files out of the body. In your reply give the user the local file paths to drag into the PR, and say why the upload failed.
