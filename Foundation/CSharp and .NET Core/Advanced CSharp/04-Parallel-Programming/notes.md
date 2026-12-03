# ⚡ Topic 04: Parallel Programming (Quick Revision)

> Ek line: **CPU-bound kaam ko cores pe baanto (Parallel/PLINQ), I/O-bound kaam mein wait mat karo (async).** Parallelism free nahi hai: overhead, contention aur serial part speedup kha jaate hain.

## 1. Teen shabd, teen matlab

| Term | Matlab | Analogy | .NET |
|---|---|---|---|
| Concurrency | Kai kaam ek time period mein progress (interleave, 1 core bhi chalega) | 1 cook, 3 dishes baari-baari | Threads, Tasks, locks, Channels |
| Parallelism | Kai kaam literally ek saath alag cores pe | 4 cooks, 4 dishes | `Parallel.*`, PLINQ, Dataflow |
| Asynchrony | Wait ke dauraan thread block nahi | Cooker on karke salad kaato | `async/await`, `Task.WhenAll` |

- "Concurrency = dealing with many things, Parallelism = doing many things, Async = not waiting."
- CPU-bound → Parallel / PLINQ. I/O-bound → async + WhenAll / `Parallel.ForEachAsync`.

## 2. TPL APIs

| API | Use | Note |
|---|---|---|
| `Parallel.For(from, toExclusive, body)` | Range pe CPU kaam | Blocking, `ParallelLoopResult` |
| `Parallel.ForEach(source, body)` | Collection pe CPU kaam | Blocking, partitioning |
| `Parallel.Invoke(a, b, c)` | Alag-alag independent kaam | Task parallelism, AggregateException |
| `Parallel.ForEachAsync` (.NET 6) | Async I/O with limit | Default DOP = `ProcessorCount`, awaitable |
| `Parallel.ForAsync` (.NET 8) | Integer range, async body | |
| PLINQ `AsParallel()` | LINQ to Objects parallel | Order default nahi |

## 3. ParallelOptions
- `MaxDegreeOfParallelism`: default **-1** (no limit) for Parallel.For/ForEach; upper limit hai, guarantee nahi.
- `CancellationToken`: naye iterations rukte hain, `OperationCanceledException` (wrap nahi hota). Chalti iteration mein khud token check karo.
- Partitioning: range/chunks; `IEnumerable` pe chunk partitioning (chunk size badhti hai). Tiny body → `Partitioner.Create(0, n, rangeSize)`.

## 4. Break vs Stop

| | `Break()` | `Stop()` |
|---|---|---|
| Chhote index | Sab complete (guarantee) | Adhoore reh sakte hain |
| `LowestBreakIteration` | Set | `null` |
| Use | Ordered prefix | Any-match search |

Dono ek loop mein = `InvalidOperationException`. Lambe body mein `state.ShouldExitCurrentIteration` check karo.

## 5. Aggregation (localInit / localFinally)
```csharp
long total = 0;
Parallel.For(0, n, () => 0L,
    (i, s, sub) => sub + data[i],
    sub => Interlocked.Add(ref total, sub));
```
- localInit / localFinally **har worker pe ek baar**, har iteration pe nahi.
- Ladder: `lock` (slow) → `Interlocked` (better) → local aggregation / PLINQ `Sum` (best).

## 6. Thread-safety cheat sheet

| Need | Use |
|---|---|
| Counter | `Interlocked.Increment` / local aggregation |
| Collect (no order) | `ConcurrentBag` / `ConcurrentQueue` |
| Collect (by index) | Pre-sized array `results[i] = ...` |
| Key-value | `ConcurrentDictionary` |
| Multi-field update | Chhota `lock` |

- `count++` = read → +1 → write = lost updates.
- `List<T>.Add` parallel mein: missing items, default values, ya `IndexOutOfRangeException`.
- `DbContext` thread-safe nahi; parallel mein share mat karo.

## 7. PLINQ
- `AsParallel()`, `WithDegreeOfParallelism(n)` (max 512), `AsOrdered()`, `WithCancellation(ct)`, `WithMergeOptions(NotBuffered/AutoBuffered/FullyBuffered)`, `WithExecutionMode(ForceParallelism)`, `ForAll`, `AsSequential()`.
- Slow kab: halka body, chhota data, AsOrdered + Take/OrderBy, shared lock, non-indexed source.
- Sirf in-memory. EF Core query pe lagaya to data memory mein aa jaayega.

## 8. Amdahl's law
`Speedup(N) = 1 / (s + (1 - s)/N)`, max = `1/s`

| Serial % | 8 cores | 64 cores | Max |
|---|---|---|---|
| 5% | 5.9x | 15.4x | 20x |
| 10% | 4.7x | 8.8x | 10x |
| 20% | 3.3x | 4.7x | 5x |

Pehle serial part chhota karo. Gustafson: problem size badhne pe parallel part badhta hai.

## 9. Kab parallel MAT karo
- Chhota/halka kaam (overhead > fayda).
- I/O-bound (`.Result` in Parallel.For = ThreadPool starvation).
- Shared state contention.
- **ASP.NET Core request ke andar** (request threads chheen leta hai). Heavy CPU → `BackgroundService` + bounded `Channel`, client ko 202 Accepted.
- Thread-affine cheezein (UI, `HttpContext`, `DbContext`).

## 10. Exceptions
- `Parallel.For/ForEach/Invoke`, PLINQ → `AggregateException` (`Flatten()`, `Handle()`).
- `await Parallel.ForEachAsync` → pehla exception throw (baaki `task.Exception` mein).
- Ek item fail hone se baaki na rukein → iteration ke andar try/catch + `ConcurrentQueue` of errors.

## 11. Deep dive points
- **Data vs task parallelism**: same kaam alag data vs alag kaam. Work-stealing queues load balance karte hain.
- **False sharing**: adjacent slots same 64-byte cache line → cores ek dusre ki cache invalidate karte hain. Fix: local variable, ya padding.
- **TPL Dataflow**: `BufferBlock`, `TransformBlock`, `TransformManyBlock`, `ActionBlock`, `BatchBlock`; `ExecutionDataflowBlockOptions { MaxDegreeOfParallelism, BoundedCapacity }`; `LinkTo(..., new DataflowLinkOptions { PropagateCompletion = true })`; `SendAsync`, `Complete()`, `await last.Completion`.
- **Channels**: `Channel.CreateBounded<T>(new BoundedChannelOptions(n) { FullMode = Wait })`, `WriteAsync`, `ReadAllAsync`, `Writer.Complete()`. Simple producer-consumer ke liye best.
- **SIMD**: `Vector<T>`, `Vector.IsHardwareAccelerated`, .NET 8 `Vector128/256/512`, `TensorPrimitives`. BCL already vectorized (Span.IndexOf, LINQ Sum/Min/Max on arrays).
- **Measure**: Release build + warm-up + `Stopwatch`; proper → BenchmarkDotNet (`[Benchmark(Baseline = true)]`, `[Params]`, `[MemoryDiagnoser]`); prod → `dotnet-counters`, `dotnet-trace`.

## 12. Real example (yaad rakho)
Upload → API `WriteAsync` to bounded Channel → 202 Accepted. `ThumbnailWorker : BackgroundService` → `ReadAllAsync` → `Parallel.ForEachAsync` (DOP = cores - 1) → async read, CPU resize, async save → Stopwatch + log. CSV report: `AsParallel().GroupBy(...).Select(...).OrderBy(...)`, file write ek thread se.

## 13. Puzzle takeaways
1. `Parallel.For(..., i => count++)` → 100000 se kam, unpredictable.
2. `List.Add` in `Parallel.ForEach` → count kam / garbage / exception.
3. Break at 500 → `False 500`; Stop at 500 → `False null`.
4. PLINQ `Select` bina `AsOrdered` → order random; `AsOrdered` → sorted.
5. `Parallel.ForEach(items, async ...)` → async void, "Done: 0", crash risk. Fix: `ForEachAsync`.
6. `Parallel.Invoke` with 2 throwing actions → hamesha `AggregateException` with 2 inner.

## 14. Interview framing
- Har jawab: **definition → kab use → trade-off/edge case**.
- Keywords: partitioning, work-stealing, DOP, contention, backpressure, Amdahl, measure first.
- Production story format: symptom → hypothesis → reproduce → fix → prevent.
