# Start a new project

1. Ask about layers the table doesn't cover. Ask before you create the GitHub
   repo. The first commit on the default branch needs no question.
2. Stage drafts outside the project. This command prints the temporary path.

   ```sh
   node "$setup" stage .worktreeinclude t3.json AGENTS.md CLAUDE.md
   ```

   Append applicable destinations from Templates. Review and adapt the drafts
   before copying into the project. Preserve existing files. Include the
   following files and settings.
   - `mise.toml` with pinned tools, `worktrunk` among them, and `setup` and
     `check` tasks
   - repo config that turns on the global store of the package manager in use,
     so a new worktree or a teammate's clone doesn't download every package
     again
   - hk hooks and CI
   - In `.worktreeinclude` list the gitignored `.env` files,
     `.claude/settings.local.json`, `mise.local.toml`, `plans/`, `.scratch/`,
     and any other local file the work needs. Leave out a file that must
     differ per worktree, such as an env file that points at one backend
     deployment. Write a folder as `plans/`. Worktrunk copies whole ignored
     folders, so `plans/*` copies nothing and a `!` line inside a listed
     folder has no effect.
   - The staged `t3.json` runs Worktrunk on worktree creation before mise setup.
     T3 needs this copy step. Claude Code and Codex read `.worktreeinclude` directly.
   - `.github/pull_request_template.md`, from the `pr` skill's template
   - `AGENTS.md`, and a `CLAUDE.md` that holds only `@AGENTS.md`
   - the other files in "Templates" that apply
3. Make one real path work end to end. No sample pages, demo data, or
   placeholder code.
4. Run `node "$setup" check` to catch missing core drafts, a changed T3 Setup
   command, folder globs and leftover template prompts. Check the facts and
   references yourself. Run `mise run setup` and `mise run check` on a
   fresh clone, and in a new worktree from `delegate_task` with
   `isolation: "worktree"`. That worktree holds the `.worktreeinclude` files.

For a project with a runnable app, also add a `dev` task and one E2E check.
It's done only when `mise run dev` serves the app and its ready check passes.
A library, a template, or a skills repo has no `dev` task and no E2E check.

## Templates

Stage `PRODUCT.md` for product intent, `DESIGN.md` for UI and `GLOSSARY.md`
at the first domain term. Under `docs/agents/`, include `git-workflow.md`,
`dev-runtime.md` or `verification.md` only with project facts. Start from
the skill's `assets/` folder when staging manually. Keep `AGENTS.md` short
with pointers to existing docs. Replace every `<…>` placeholder with a fact
or delete its line or section.
