# APIs and backends

Score each endpoint by p99 and p95.

## Contract lock

Snapshot the status, key headers and body of every path. For each path also record the same request:

- as a second user
- without auth
- with bad input

Key headers include content type, cache headers, cookies and pagination links.

## Load test

Use `k6` with a fixed arrival rate, a production build and realistic data volumes. Use many different paths per endpoint. Report p50, p95, p99 and errors per endpoint, first each endpoint alone, then all of them together.

- Use an arrival-rate executor such as `constant-arrival-rate`. Tools that wait for each response before the next request slow down with the server and hide the queue.
- `dropped_iterations` above zero means k6 did not reach the rate. Add VUs or lower the rate, then run again.
- The default summary leaves out p99. Add `p(99)` to `summaryTrendStats`, and tag requests by endpoint.
- A failed threshold exits non-zero, which gives you the CI gate.

A hot endpoint that writes, charges or emails stays out of the load test. Trace single requests against a disposable copy with outbound calls stubbed, and report it as not load-tested.

## Find where the milliseconds go

| Question | Tool |
| --- | --- |
| Which span owns the p99? | The repository's tracing (OpenTelemetry or APM). Otherwise add temporary timing around queries, calls and serialization. |
| Which queries run, and how often per request? | Query log, `pg_stat_statements` |
| Why is this query slow? | `EXPLAIN (ANALYZE, BUFFERS)` with the slow request's real parameters. It runs the statement, so wrap a write in a transaction and roll back. |
| Where does Node spend CPU? | `node --cpu-prof`, or `0x` for a flamegraph. Clinic.js is unmaintained and can be wrong on current Node versions. |
| Where does Python spend CPU? | `py-spy record`, or `py-spy dump` for a stuck process. macOS needs root. |
| Where does Go spend CPU, or block? | `pprof`: CPU, heap, block and mutex profiles |
| Fine p50, bad p99? | Pool wait time, lock waits, GC pauses, event-loop delay, cold connections |

In a query plan look for estimated rows far from actual rows, large "Rows Removed by Filter", sorts that spill to disk, and a high `loops` count.

## Structural changes to rank

Write the p99 you expect from each:

- Edge caching, a shared cache, read replicas, precomputed tables, background jobs.
- Running closer to users: API and database in one region, edge or multi-region with regional replicas.
- HTTP/2 or HTTP/3, and TLS 1.3 with session resumption at the edge.
- Load shedding, hedged requests to slow dependencies, a runtime upgrade, spare capacity for spikes.

Replicas, caches and background jobs can return stale data. State the staleness with the prediction. It is a contract change unless the user approved it.

## Order of attack

| Step | Fixes |
| --- | --- |
| Don't do it | N+1 queries, unused columns, repeated auth lookups (cache signing keys and token checks), blocking logging on the request path |
| Do it cheaper | Covering and partial indexes, fresh table statistics, keyset seeks in place of deep `OFFSET`, plain SQL on hot reads where the ORM is the cost, a schema-based serializer, prepared statements, keep-alive, compression |
| Do it together | Independent queries and calls in parallel, several queries in one round trip |
| Do it once | Caches keyed per user, invalidated on write |
| Stop waiting | Pool sizing, and warm connections and caches before a new deploy takes traffic |

- A new index is a migration, so it needs approval.
- A cached token check must still honor expiry and revocation.
- Parallel queries take more connections per request. Check pool waits under load.
- A schema-based serializer can drop fields missing from the schema. The contract lock must cover optional fields.

## Recommend, but do not make

These change responses: batch or expand endpoints, field selection, smaller default pages, streaming.
