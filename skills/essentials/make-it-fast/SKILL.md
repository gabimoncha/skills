---
name: make-it-fast
description: Trigger this when the user wants an API, web app, mobile app, SDK, CLI or job much faster without changing its results. Covers explicit speed, latency, startup or frame-rate goals, and "a cracked engineering friend says there's a 10x speedup in here". A sudden slowdown with an unknown cause is a diagnosis instead.
metadata:
  internal: true
---

# Make it fast

Hunt for the 10x structural or algorithmic win before any micro-tweak. A faster result that is different, even for one user, is a failure.

A 10x claim is ambition, not evidence. Search as if it exists, and let the trace decide. If the trace shows no such win, say so, show the trace and deliver the largest win there is.

A sudden slowdown with an unknown cause is a regression: find the cause with `diagnose` when installed. This skill makes something faster than it has been.

## Inputs

Take these from the request. Infer what is missing and state it.

- **Target** and the command or URL that starts it.
- **Hot paths**, or find them from traces, usage data and the main user journey.
- **Target number**, or none.
- **Pre-approved structural changes**, or none.

## Rules for every measurement

- Score by the tail: p99 and p95, dropped frames, time to interactive, cold start. Never averages. With too few samples for a percentile, use the worst run.
- Measure a production build with varied, realistic inputs, so a cache cannot win by repetition.
- Keep benchmarks away from production and from anything that writes, charges or emails.
- Every number you report comes from a run you made. Label predictions as predictions.
- Use the tools the repository and machine already have. When the right one is missing, install a standard lightweight CLI or dev dependency within the user's rules. Ask before heavy SDKs or apps. If you still lack the tool, name the measurement you could not make.

## Workflow

### 1. Load the surface

Read the reference for each surface in play, and no others:

- HTTP APIs, backends and databases: [api-backend.md](references/api-backend.md)
- Browser pages and web apps: [web.md](references/web.md)
- React Native, Expo, iOS and Android: [mobile.md](references/mobile.md)
- SDKs, libraries, CLIs, build pipelines and workers: [sdk-cli-compute.md](references/sdk-cli-compute.md)

### 2. Lock the contract

Before any change, record what the target returns on every hot path, including error cases and a second user where users exist. The reference says what to record. Mask values that differ between two runs of the original code, such as timestamps and generated ids, and nothing else.

Record it once and never re-record. If the lock fails, your change is wrong.

### 3. Measure the baseline

Build the benchmark and run it twice. The gap between the runs is the **noise floor**. If the noise floor is larger than the win you hope for, make the benchmark steadier first.

### 4. Learn and trace

Read the official performance docs for the exact versions in the stack. Then trace each hot path and write down where its tail time goes, until the listed items explain nearly all of it.

An item's share caps its gain: removing 20% of the time gives at most 1.25x. Use the caps to see whether a 10x exists.

### 5. Rank the structural changes

List them with the predicted gain of each. Do the pre-approved ones first, biggest first, each through the loop below.

Everything else on the list needs the user's approval, and so does any migration, new timeout or retry. Run the loop fixes that need no approval first. Then ask once for all the rest, with the gain you now expect from each.

### 6. Loop

1. Take the worst path and the biggest item in its trace. **Slow p50 means too much work. Fine p50 with bad p99 means waiting:** pools, locks, garbage collection.
2. Write down the fix and the number you predict.
3. Apply that one fix. Run the tests and the contract lock, also under load where the target serves concurrent callers.
4. Measure again. Keep the fix only if the gain is over 5% **and** above the noise floor, and nothing else got worse by more than the noise floor. Otherwise revert it.
5. If the prediction was far off, go back to the trace.

Choose fixes in this **order of attack**:

1. **Don't do it.** Remove the work.
2. **Do it cheaper.** Better algorithm, index, format or data structure.
3. **Do it together.** Batch it or run it in parallel.
4. **Do it once.** Cache it, keyed by everything that changes the answer, including the user.
5. **Stop waiting.** Pools, warm-up, contention.

Stop when the target is hit, when no item left in the trace can clear the 5% and noise-floor bar, or when everything left needs the user's decision.

### 7. Finish

- Where practical, add the benchmark and the contract lock to CI so a pull request fails when the tail regresses beyond the noise floor. If CI is too noisy, gate on a stable proxy such as query count or bundle size, and say so.
- Write `PERF.md`: before and after for each path, how to rerun the benchmark, each kept fix with predicted and actual gain, what failed, and the structural changes that wait for approval with their expected gains.
- List the changes you recommend but did not make because they alter behavior.
- Lead your reply with the before and after of the worst path, and whether the 10x was there.
