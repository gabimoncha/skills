---
name: prune
description: Prune a codebase, or a named area of it, of everything not pulling its weight, without changing behavior. Use to delete dead code, unused dependencies, finished feature flags, duplicate helpers, redundant logic or low-value tests.
metadata:
  internal: true
---

# Prune

Delete what is not pulling its weight and keep behavior identical. The result is a smaller codebase with proof that nothing else changed.

Restyling, renaming and rewriting live code are outside a prune. When asked only for an audit, stop after step 2 and report the candidates.

## 1. Record the baseline

Start from a clean tree. Before the first cut, run the tests, typecheck, lint and build. Save each result with the pass count and the names of any failures. Count files, lines, dependencies, flags and tests in the area.

- **Already red:** the saved failures become the baseline. Leave them unfixed and report them. After each cut the same checks may fail, for the same reason, and no others. Where a red check hides an area, treat that area as untested.
- **No tests:** capture what the area does from outside, such as command output, HTTP responses, rendered pages and the public exports of the build. Compare against that capture after each cut. Where you cannot capture it, cut only what the compiler or bundler proves unreachable and park the rest.

**Done when** you can tell a failure you caused from one that was already there.

## 2. Hunt every layer

Cover all of them. Each cut exposes more, so start where the cascade starts:

1. **Finished feature flags:** always on or always off in every environment. Keep the live branch and delete the check, the dead branch and the flag's definition.
2. **Dead code:** unreachable branches, unused exports, unused files, commented-out code.
3. **Redundant logic:** wrappers that only forward, abstractions with one implementation, options no caller sets, checks an earlier check already guarantees.
4. **Duplicate helpers:** keep one and move the callers. Compare edge cases first, such as empty input, rounding, time zones and errors. Helpers that differ there are not duplicates.
5. **Tests** that protect nothing. See [Tests](#tests).
6. **Dependencies and config:** unused packages, scripts, environment variables, build and CI settings.

**Done when** every layer has a candidate list or a note that it is clean.

## 3. Prove it before you cut it

Dead-code tools and searches give candidates. A candidate becomes a cut after you rule out the callers they miss:

- dynamic imports, reflection, and names built from strings
- framework conventions: file-based routes, decorators, dependency injection, lifecycle and migration files
- references from config, templates, CI, scripts, containers and docs
- **public surface:** package exports, HTTP routes, CLI flags, events and scheduled jobs, which callers in other repositories may use
- for a dependency: peer requirements, plugins loaded by name, command-line use and types
- for a flag: its value in every environment and in the remote flag service. A default in code proves nothing about production.

**Park** a candidate for the owner when the proof needs something you cannot see, or when its removal would touch stored data.

**Done when** each cut has its proof written down and everything else is parked.

## 4. Cut and verify

Make one kind of cut at a time, small enough to revert alone. Remove what belongs to it in the same cut: imports, types, fixtures, docs and config. Let the package manager update the lockfile.

After each cut, run the affected checks and compare them with the baseline. If behavior changed, revert the cut and park it with what you learned. The one exception is input the project does not support, such as an unknown environment name that used to crash: keep the cut and name the difference in the report. A failing test means a reverted cut unless that test covered only the deleted code.

Repeat steps 2 to 4 until a pass finds nothing new. Then run the full baseline again, including the build, and start the application if it runs.

**Done when** the final run matches the baseline, except for the tests you removed by name.

## Tests

Each removed test, or group of tests, needs one of these reasons in the report:

- It tests code this prune deleted.
- It duplicates another test of the same behavior. Name the one that stays.
- It cannot fail for a real bug: it asserts mock wiring, repeats the implementation or checks a constant.

Slow, flaky or ugly tests that guard real behavior stay. Report them.

## 5. Show the before and after

| | Before | After | Removed |
| --- | --- | --- | --- |
| Files, lines, dependencies, flags, tests | | | |

Give each its own row. Then report:

- the largest cuts with their proof
- each removed test or group with its reason
- the verification results next to the baseline
- cuts you reverted and why
- parked candidates: the risk, and the question that would settle each one
- follow-ups outside the repository, such as archiving a flag in its service
