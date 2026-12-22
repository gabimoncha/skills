---
name: t3-pr-review-webhook
description: Trigger this when setting up T3 Code reviews for new and ready GitHub PRs, optionally filtered by author.
disable-model-invocation: true
metadata:
  internal: true
---

# T3 PR review webhook

Create one T3 task and one GitHub webhook per author scope. Each matching PR
starts its own review thread. The T3 host must stay running with working
`gh` access. Collect the signing secret only through `request_secret` cards.
Keep it out of the transcript and preparation script.

## Check the prerequisites

Stop at the first failure and explain the fix.

1. Check `gh auth status`, then `gh repo view <arg> --json nameWithOwner,viewerPermission,url`.
   Require `ADMIN` and keep the exact case of `nameWithOwner` for the filters.
2. Get `parentThreadId` from `orchestrator_capabilities`, then `projectId`
   from `t3_thread_read`. Check `t3_project_read` for `repositoryIdentity.displayName`
   (fallback `git -C <workspaceRoot> remote get-url origin`). Match repositories
   ignoring case. A `secretRef` belongs to this project. For a mismatch, direct
   the user to the correct project, or offer `t3_project_clone` and
   `t3_project_create` if missing.
3. Runs inherit this thread's model and modes. In `orchestrator_capabilities`
   require `interactionMode: default` and `runtimeMode: auto` or `full-access`
   so unattended runs can complete.
4. Call `list_scheduled_tasks` with `projectId`. Find webhook tasks with the
   title prefix `T3 PR review webhook: <nameWithOwner>` and an `equals`
   filter on `body.repository.full_name` for this repository. Read
   `body.pull_request.user.login` filters for scope (none means all,
   `in` includes, `notEquals` excludes). Fetch each match by
   `scheduledTaskId` for its prompt.

## Ask the user

List existing titles, scopes and each prompt's `Trusted settings` first.
Ask together for any unanswered choices.

1. Publish a GitHub `COMMENT` review (`github`) or keep it in T3 (`thread`).
2. Review all authors, only listed authors, or all except listed authors.
3. Check for pushes, merges and closes every 15 minutes, 1 hour, 4 hours
   or a custom interval of at least 1 minute. New pushes get reviewed on
   the next check.
4. Default to GPT Astra on Codex with `reasoningEffort: high`. Always use
   the latest enabled model version: take the newest Astra model id that
   `orchestrator_capabilities` lists for Codex. Offer alternatives from the
   same catalog. Search for the chosen model, verify its option IDs and
   values, and ask again if unavailable or the provider lists constraints.
5. For existing tasks, add alongside them, replace selected tasks or stop.
   On stop, report existing tasks and end here.

For named authors, confirm exact case-sensitive logins including `[bot]` against recent authors.
Self-hosted bots may use custom names.

```sh
gh api 'repos/<nameWithOwner>/pulls?state=all&per_page=100' --jq '[.[].user.login] | unique'
```

## Prepare locally

Resolve `scripts/prepare.mjs` relative to this skill. Pass only these fields
as JSON on stdin with Bun or Node. Use real IDs from the checks above.

```json
{
  "repo": "Example/Docs", "publish": "thread", "minutes": 15,
  "provider": "codex", "model": "<model-id>", "options": {"reasoningEffort": "high"},
  "authors": {"only": ["docs[bot]"]}, "existing": [], "replace": []
}
```

- `provider` is the chosen `providerInstanceId` and `model` the exact model
  id you verified in the catalog, never a name from memory. Other `authors`
  shapes are `"all"` and `{"except":["docs[bot]"]}` (12 exclusions max).
- Map every matching task to `{id: scheduledTaskId, filters: schedule.filters}`
  in `existing`. Put only user-selected replacement IDs in `replace`.
- Stop on errors. For overlapping scopes name each conflicting task and
  matching logins, ask the user to narrow the scope and rerun.
- Parse stdout as JSON in the tool layer. Keep the result there for the
  schedule call and show only a short summary. The script fills the
  [review prompt](references/run-prompt.md) and validates the filters.

## Create the T3 webhook task

1. Have the user generate a fresh random secret in a password manager or
   their terminal (`openssl rand -hex 32`). They paste the same value into
   two cards, first T3 and later GitHub.
2. Call `request_secret` with
   `label: "Webhook secret for <title> (card 1 of 2)"` and
   `reason: "T3 checks the GitHub webhook signature with this secret."`.
3. Call `schedule_task` with the prepared `title` and full `prompt`,
   `projectId`, `bindToCurrentThread: false`, and
   `clientRequestId: "t3-pr-review-webhook:<nameWithOwner>:<UTC timestamp>"`.
   Set `schedule.type` to `webhook`, copy the prepared `filters` and `dedupe`
   into `schedule`, and always add `schedule.signature` with
   `header: "x-hub-signature-256"`, `encoding: "hex"`, `prefix: "sha256="`
   and the card's `secretRef`. Reuse the same request ID on retries.
   The save spends the reference. If no task was saved, ask for a new card 1.
4. If creation returns no `webhookUrl`, delete the new task with
   `delete_scheduled_task` and stop. Tell the user to check run permission
   and **Settings → Connections → T3 Connect** (or `t3 connect`) before retrying.

## Register the GitHub webhook

This step changes the repository on GitHub. Show the user this summary and
wait for a yes:

- repository: `<nameWithOwner>`
- payload URL: the `webhookUrl`
- events: `pull_request` only
- content type: `application/json`
- signing secret supplied privately through card 2 (omit its value)

If the user says no, ask whether to delete the T3 task or keep it for manual
setup in the repository's webhook settings.

1. Call `request_secret` with `delivery: "file"`,
   `label: "Webhook secret for <title> (card 2 of 2, same value as card 1)"`,
   and `reason: "GitHub signs each webhook delivery with this secret."`.
2. Create the hook. `-F` with `@` reads the value from the file, so the
   secret stays out of the command and its output:

   ```sh
   gh api repos/<nameWithOwner>/hooks \
     -f name=web -F active=true -f 'events[]=pull_request' \
     -f 'config[url]=<webhookUrl>' -f 'config[content_type]=json' \
     -f 'config[insecure_ssl]=0' -F 'config[secret]=@<file>' \
     --jq '{id, active, events}'
   rm -f <file>
   ```

   Run `rm -f <file>` also when `gh api` fails.
3. Check the ping. GitHub sends a `ping` event when it creates the hook. A
   correct signature makes T3 answer `202`, and the filters skip the run.

   ```sh
   gh api repos/<nameWithOwner>/hooks/<id>/deliveries \
     --jq '[.[] | select(.event == "ping")][0] | {status_code, delivered_at}'
   ```

   - `202`: delivery and the signature work. The first review runs on the
     next matching PR event.
   - `401`: the two secrets differ. Ask for card 2 again, with the same value
     the user entered in card 1. Send it with
     `gh api -X PATCH repos/<nameWithOwner>/hooks/<id>/config -F 'secret=@<file>'`,
     and remove the file. Send a new ping with
     `gh api -X POST repos/<nameWithOwner>/hooks/<id>/pings`, then check
     again.
   - No delivery yet: wait a few seconds, then check again.
   - Any other code: report it, with the T3 task's **Deliveries** view as the
     next place to look.

## Remove a review task

Do this for each task the user chose to replace, after the new task's ping
returns `202`. Show each task to delete, with its GitHub hook, and wait for
a yes. The same steps remove any review task:

1. Find its hook:
   `gh api repos/<nameWithOwner>/hooks --paginate --jq '.[] | select(.config.url == "<webhookUrl>") | .id'`.
2. Delete the hook: `gh api -X DELETE repos/<nameWithOwner>/hooks/<id>`.
3. Delete the task with `delete_scheduled_task`.

Open review threads of a removed task keep running until their PR is
merged or closed. To stop one, delete its task with the title
`PR review check: <nameWithOwner>#<N>`, and call `unwatch_pull_request` with
that thread's `threadId` and the PR `url`.

## Report

Give the user:

- the T3 task id, its title, and the `webhookUrl`;
- the GitHub hook id and the ping result;
- the publish mode, author scope, push check interval, and review model;
- the model and modes that run threads inherit from this thread;
- the other review tasks of the repository, if any;
- the steps in "Remove a review task".
