---
name: project-setup
description: Trigger this when starting a project, adding a missing layer such as auth or hosting, or migrating one or more layers to the user's stack.
metadata:
  internal: true
---

# Project setup

Use this stack for the user's own projects. Limit work to requested layers.
Changes inside an existing tool are ordinary work.

Set `setup` to this skill's absolute `scripts/setup.mjs` path. Run from the
project root with Node 26 or perform the checks manually if unavailable.
For a new project follow [New project](NEW-PROJECT.md) for staging templates
and verifying the finished setup.

## The stack

| Layer | Choice | Replaces |
| --- | --- | --- |
| Packages and monorepo | Bun, `bun.lock`, workspace catalogs, mise tasks. Turborepo only for its cache or for runs in the changed packages | npm, yarn; Turborepo for plain task runs |
| Web app | TanStack Start, Vite, React, Tailwind 4, shadcn/ui | Next.js |
| Mobile app | Expo, Expo Router, dev client, EAS; Uniwind with `DESIGN.md` tokens | NativeWind, `StyleSheet` |
| API | Bun and Elysia for a long-running server; TanStack Start server routes for web app endpoints | Express, NestJS; Next.js API routes |
| Data and auth | Convex with Clerk; for SQL, Drizzle with Neon and Better Auth | Firebase, Supabase |
| Hosting | Cloudflare (Workers, Pages, R2) through Alchemy; Coolify for Docker | Vercel |
| Code checks | oxlint, oxfmt, tsrs (TypeScript 7), hk hooks, fallow, `react-doctor` | ESLint, Prettier, Biome; tsc, tsgo; lefthook, husky; knip |
| Formal verification | Spock (`github:leostera/spock`), for models of state machines and async flows | tla-ts |
| Tests | `bun test` in Bun projects; otherwise Vitest. Vitest where convex-test needs it. `e2e` with agent-device (iOS) and agent-browser (web) | Maestro, Playwright, Detox |
| CI and commits | GitHub Actions on Blacksmith runners, with `mise-action`; Conventional Commits; Renovate for dependency updates | GitHub-hosted runners |
| Env and secrets | Infisical for environment variables; Varlock for agent access | |
| Agent workspace | T3 Code, T3 worktrees, a `t3.json` per repo, and a `.worktreeinclude` | |

## Add or migrate a layer

Run `node "$setup" inspect` once. It reports known config filenames and
dependency names plus direct Bun test scripts in the root package and Git-visible workspaces.
Check the relevant source for actual use, alternatives and unconfirmed layers.
Missing package evidence alone cannot establish that a layer is absent.

For a missing layer, add only that layer in the task's own PR. For migrations,
follow these steps.

1. Compare the project with the stack table. List what to replace, and what
   the project lacks, such as formal verification, the global package store,
   or `.worktreeinclude`. Give the order, then wait for the user's pick. Skip
   the wait when the user already named the layers.
2. For a move into mise, load `mise-review` and stop at its plan. It is
   read-only. Do the move after the user approves the plan.
3. Move one layer per PR. Use the versions that the global `AGENTS.md` sets.
   Keep the behavior the same, and keep fixes and features out of it.
4. After each layer, run the app and the checks. Then remove the old tool
   completely: its config, scripts, and dependency. Remove the old lockfile
   only when the package manager changes.

## Domain language

Use `domain-modeling` for `GLOSSARY.md` and decision records. Create
`docs/adr/` with the first decision. In a migration, `GLOSSARY.md` and
`docs/adr/` replace `CONTEXT.md`.
