---
name: catch-up
description: Trigger this when the user says "catch up", "catch me up", "global catch-up", or "global round". Gets this thread back into flow by default, or runs a cross-workspace triage only when asked for a global catch-up/round.
metadata:
  internal: true
---

# Catch Up

Pick Mode B by default. Use Mode A **only** when the user explicitly says "global catch-up" or "global round". Never close or comment on a teammate's PR, and never discard uncommitted user edits.

## Mode A — Global catch-up

Use **only** when explicitly asked for "global catch-up" or "global round" (never on plain "catch up" or "catch me up", even in a Coordinator or multi-repo root). Stay read-only until the user approves actions.

1. List active Coordinator threads and unsettled top-level threads (`t3_thread_list`, read recent messages via `t3_thread_read`).
2. Return one short numbered triage list with no filler:
   - **Waiting on you:** pending approvals or decisions, linking the Coordinator thread where to answer each one.
   - **Ready to settle / stale:** finished threads safe to settle, plus idle PR threads worth checking or dropping.
3. Act only on the numbers the user approves (settle with `t3_thread_organize`, or hand off a stale thread for Mode B).

## Mode B — Thread catch-up

Default for "catch up" or "catch me up" in **any** thread — stays strictly scoped to this thread and its own work.

- **In a Coordinator thread:** check only this thread's open items, pending approvals/merges, and active Orchestrators reporting to this thread (do not sweep other workspaces or other Coordinators). Return a short numbered list of what's open/waiting here and the recommended next action.
- **In a single coding or PR thread:** get back into flow in 15 seconds, or clear finished/obsolete work:

1. **Verify live state:** fetch `origin` and check the default branch plus live PR, CI, and review status:
   - Is the PR already merged or closed?
   - Does the problem still exist on the default branch, or did a newer change or teammate supersede it?
2. **Choose MERGED, DROP, or CONTINUE** (pick DROP only when evidence is clear):
   - **MERGED (auto-settle):** if and **only if** the PR is already **merged** and **no open decisions or pending items remain**: call `unwatch_pull_request` if watching, stop task-started processes by recorded handle, remove the thread's worktree if it exists and is clean (leave dirty worktrees untouched and report them), settle with `t3_thread_organize`, and post a short receipt.
   - **DROP (ask first):** for unmerged obsolete/closed/superseded work — or if any open decision or pending item remains — explain why in one line and wait for approval before closing PRs/issues, posting comments, deleting worktrees, or settling.
   - **CONTINUE (resync and ELI5):**
     1. Check base-branch changes since divergence for conceptual conflicts (changed APIs, moved paths, broken invariants), not just merge conflicts. If the implementation no longer fits, stop before rebasing and note the smallest credible rewrite below.
     2. Otherwise rebase/resync the branch locally onto freshly fetched `origin/<default>` (use a disposable worktree if the active checkout has uncommitted user edits). If conflicts occur, resolve them while preserving **both** `main`'s and the branch's changes — never silently drop either side. Verify with `git range-diff` and focused checks for the touched area. Wait for approval before force-pushing (`--force-with-lease`).
     3. Leave the thread unsettled and return a 15-second ELI5:
        - **What this is:** one sentence on the problem and why it still matters.
        - **Where it's at:** PR/issue link, what's built, rebase/conflict status, and live CI/review state.
        - **What's left:** 1–3 bullets on real blockers or remaining work.
        - **Next step:** one concrete action or decision, recommendation first.
