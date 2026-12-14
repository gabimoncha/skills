---
name: release-brief
description: Summarize the latest CI results and recommend whether the release is ready.
disable-model-invocation: true
---

Give two independent read-only delegates the same local `checks.json` report.
Each must first group rows by job, keep the highest numbered attempt per job,
count jobs by status and list failed job names in alphabetical order.

One delegate assesses customer impact. The other proposes the smallest check
that would resolve the biggest remaining uncertainty. Verify their counts and
return a short recommendation with the evidence and any disagreement.

Each row needs a job name, a positive integer attempt and a status of
`passed`, `failed` or `skipped`. Treat empty reports, invalid rows and
duplicate job-attempt pairs as inconclusive. Keep the report unchanged.
Never publish or deploy.
