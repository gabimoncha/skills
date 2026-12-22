# SDKs, CLIs and compute

SDKs, libraries, CLIs, build pipelines and workers. Score by what the caller waits for: cold start for a CLI, p99 per call for a library, clean and incremental time for a build, and time per job plus peak memory for a worker.

## Contract lock

- **Golden output:** exact output bytes for a corpus of real inputs, including empty, huge, malformed and non-ASCII ones. Cover stdout, stderr, exit codes and written files.
- **Public API:** exported names, types and signatures, error types and messages, callback order, sync against async. Diff the emitted declarations.
- **Order and precision:** result order, floating-point values, and stable-sort ties. Parallel code changes these first.
- **Side effects:** inputs stay unmutated, and the same files, requests and logs come out.

## Benchmark

| Target | Tool | Watch for |
| --- | --- | --- |
| CLI or whole process | `hyperfine` | Use `--warmup` for a warm cache and `--prepare` to clear it. Read the maximum, not only the mean. Version 2 runs commands without a shell by default. |
| JS function | `mitata`, `tinybench`, `vitest bench` | Use the result, or the engine deletes the work. The bench API changed in Vitest 5. |
| Rust | `cargo bench`, usually with Criterion | Wrap inputs and results in `black_box`. |
| Go | `go test -bench` with `-benchmem` | Run with `-count=10` and compare with `benchstat`. |

Grow the input 10x and 100x. If the time grows faster than the input, the algorithm is the problem and tuning the inner loop will not help. A microbenchmark win counts only when the caller's real operation gets faster too.

## Find where the time goes

| Question | Tool |
| --- | --- |
| Node CPU or heap | `node --cpu-prof` and `--heap-prof`, or `0x` for a flamegraph |
| Bun CPU or heap | `bun --cpu-prof-md` and `--heap-prof-md` write profiles you can read as text |
| Native code | `samply` on macOS and Linux, `perf` on Linux. On macOS samply cannot profile system binaries. |
| Go | `-cpuprofile` and `-memprofile` with `pprof` |
| Slow startup | Time an empty command such as `--version`. Everything it loads is overhead. |
| Slow build | The build tool's own timing or trace output, first clean, then after a one-line change |
| High wall time, low CPU | It is waiting: disk, network, locks or child processes. Use a trace, because a CPU profile leaves it out. |
| Package size | The bundler's metafile, for a consumer that imports one function |

## Symptoms and fixes

| Symptom | Look for | Fix |
| --- | --- | --- |
| Slow startup | Eager import graph, config and network reads before parsing arguments | Import inside the command, bundle to one file, compile cache |
| Time grows with the square of the input | `find` or `includes` in a loop, repeated concat, spread in a reducer | Map or set, one pass, sort once |
| GC in the profile | Short-lived objects in the hot loop, copies between steps, string building | Reuse buffers, combine passes, typed arrays |
| Memory grows with file size | Whole-file reads | Stream with backpressure |
| Many small reads, writes or requests | One await per item | Batch, bounded concurrency |
| One core busy, the rest idle | Independent CPU work | Worker pool, sized to the cores. Transfer buffers, because copying to a worker can cost more than the work. |
| Same work on each run | No cache, or one keyed by timestamp | Incremental cache keyed by content, tool version, config and environment |
| Consumers ship the whole SDK | Barrel files, side effects at import, CommonJS only | ESM, separate entry points, `sideEffects` set correctly |

An incremental cache must give the same bytes as a clean run. Add that check to the contract lock. `sideEffects: false` on a module that has them breaks consumers silently, so test a bundled consumer.

## Usually needs approval

A native or WebAssembly rewrite, a different bundler or runtime, a higher minimum runtime version, a remote build cache, a sync API that becomes async.
