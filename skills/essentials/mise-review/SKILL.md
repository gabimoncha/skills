---
name: mise-review
description: Trigger this when planning a migration to mise, identifying setup code mise could replace, or reviewing an upgrade for version and configuration blockers.
metadata:
  internal: true
---

# Mise review

Deliver a read-only migration plan in chat. Write files in the repository only on request. With subagents, share the inventory and divide steps 2–5 by area. Otherwise work sequentially.

## 1. Establish versions and blockers

Read the repository rules and decisions. From its Git root, set `review` to this skill's absolute `scripts/review.mjs` path. Use Node or Bun.

```sh
node "$review" scan
```

The summary separates possible pins from minimums, reports `exec` locations and points to a temporary JSONL inventory. Inspect those lines in the installer, package manifests and CI to confirm what a fresh install gets. Report conflicting pins or no pin.

- Resolve the installed binary with Bash `type -P mise` or zsh `whence -p mise`, following links.
- Get the latest stable tag with `gh release view --repo jdx/mise --json tagName --jq .tagName`. Resolve its commit with `gh api "repos/jdx/mise/commits/$tag" -q .sha`.
- Download the platform asset for the pinned release to a fresh temporary directory. Verify SHA-256 against its `digest` from `gh release view "$pin" --repo jdx/mise --json assets`. Stop on mismatch.
- Review each config and its includes for execution, sensitive values and side effects first. Use only trusted inputs. For each verified binary run:

```sh
node "$review" check "$binary" mise.toml
```

Supply one or more explicit config paths. This reports the binary version and runs `settings ls --json` per config from `/` with temporary state, hooks and auto-install/update disabled. It suppresses values. Investigate every warning or skipped file separately. Record each diagnostic without secrets. Parse errors block migration even on exit zero. Check the real profile combination separately. Record all three versions, sources, tag commit and gaps.

## 2. Complete the inventory

Filter the JSONL by area. The scan counts common tracked setup files and lists top-level mise sections. Check omissions including untracked files, symlinks, skipped paths, custom entry points and referenced data. Without Git, inventory manually.

For each setup script, function and input record its consumer, line count, purpose and guarantees. Cover backups, merges, prerequisites, ordering, failure isolation, dry runs, reruns, sudo and interactive steps. Trace settings, tasks, hooks, locks and HOME links. Keep live configs compatible with installed mise. Isolate newer settings behind a separate file with its own `min_version`.

## 3. Find documentation at the latest tag

Use [the docs index](https://mise.jdx.dev/llms.txt) and `docs/glossary.md` for orientation. Filter the tree once, choosing topics from the inventory.

```sh
gh api "repos/jdx/mise/git/trees/$sha?recursive=1" | node "$review" docs bootstrap dotfiles tasks hooks mise-lock self-update configuration
```

Fetch only relevant pages with `gh api -H 'Accept: application/vnd.github.raw' "repos/jdx/mise/contents/$path?ref=$sha"` or `https://raw.githubusercontent.com/jdx/mise/$sha/$path`. Verify option names and formats in the tagged docs, root `settings.toml` or source. Find the first supporting release in `CHANGELOG.md`. Link each component to evidence or record no equivalent.

## 4. Test each recommendation

Choose **replace**, **partial** or **keep**. Keep scripts where mise lacks an equivalent or would lose a required guarantee. Name the guarantee. For every replacement or partial replacement give short TOML, gains, losses, minimum version, effort, risk and a reproducible check with the real binary.

Run additional checks from `/` with fresh temporary `MISE_STATE_DIR`, `MISE_CACHE_DIR` and `MISE_DATA_DIR`, `MISE_SELF_UPDATE_AUTO=0`, `MISE_AUTO_INSTALL=0` and an explicit `MISE_GLOBAL_CONFIG_FILE`. Inspect templates for `exec(` before status, plan or dry runs. Skip unsafe checks. Consult the tagged CLI page's Effect. Commands that modify state require isolated state and `--dry-run`, including bootstrap. Never install, self-update, apply or sync dotfiles, run `defaults write` or use `launchctl`.

## 5. Try to refute each verdict

Give each replace or partial verdict to a separate reviewer with the tag commit, docs and repository paths. Without subagents use a separate pass. Check against tagged source and repository behavior. Record the result. Downgrade unsupported claims to partial or keep with a reason.

## 6. Present the plan

Estimate replaceable lines out of total setup lines and files, avoiding double counting. Order steps by prerequisites, then low-risk wins, then larger changes. Include each step's config, minimum version and check. Close with scripts to keep and why, owner decisions and unverified checks. Cite changelog entries only where they affect the recommendation.
