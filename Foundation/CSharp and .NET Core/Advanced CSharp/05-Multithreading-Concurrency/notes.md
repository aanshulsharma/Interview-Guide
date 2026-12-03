# 🚦 Topic 05: Multithreading & Concurrency (Quick Revision)

> Locking primitives (lock, Monitor, SemaphoreSlim, Interlocked, ReaderWriterLockSlim) ki detail **Topic 06** mein hai. Yahan problems + strategies.

## 1. Basics
| Cheez | Ek line |
|---|---|
| Process | Isolated virtual address space wala chalta program |
| Thread | Process ke andar OS execution unit; heap share, apna stack (~1 MB reserve) |
| Task | Kaam ka promise; pool thread pe chalta hai ya I/O pe koi thread nahi |

| Term | Sawaal | .NET |
|---|---|---|
| Concurrency | Kai kaam overlap (dealing) | async I/O, threads, Channels |
| Parallelism | Same instant, kai cores (doing) | Parallel.For, PLINQ |
| Multithreading | Kitne threads (mechanism) | Thread, ThreadPool |
| Asynchrony | Wait pe thread block nahi | async/await |

- ThreadState: `Unstarted → Running ↔ WaitSleepJoin → (StopRequested) → Stopped`. Dobara `Start()` = `ThreadStateException`. `Background` ek flag hai.
- `Thread.Abort/Suspend/Resume` .NET 5+ mein unsupported → **CancellationToken** (cooperative).
- Scheduler: preemptive time slices. Context switch = registers save/load + cache thanda. CPU-bound threads ≈ `Environment.ProcessorCount`.

## 2. Shared memory problems
- **Race condition**: result timing pe depend. `x++` = read + modify + write. Check-then-act (`ContainsKey` + `Add`) bhi race.
- **Atomic**: int/bool/reference reads-writes. **Non-atomic**: `++`, `+=`, structs (decimal, Guid), 32-bit pe long/double.
- `Interlocked.Increment/Add/Exchange/CompareExchange` (CAS loop).
- **Visibility/reordering**: JIT register caching + CPU reorder. `volatile` = acquire read / release write; **atomicity nahi**. `Volatile.Read/Write`, `Interlocked.MemoryBarrier()`. x86 strong, ARM64 weak.
- **Deadlock** (Coffman 4): mutual exclusion, hold & wait, no preemption, circular wait. Fix: **lock ordering**, timeouts (`Monitor.TryEnter`, `WaitAsync(timeout)`), lock mein external call/await nahi.
- **Livelock**: CPU busy, progress zero → random backoff. **Starvation**: ek thread ko kabhi resource nahi (ThreadPool starvation = sync-over-async). **Priority inversion**: low ke paas lock, high wait, medium CPU kha raha (Mars Pathfinder → priority inheritance).

| Symptom | Suspect |
|---|---|
| CPU ~0%, hang | Deadlock / thread pool starvation |
| CPU 100%, no progress | Livelock / visibility infinite loop / corrupt Dictionary |
| Galat totals | Race |

## 3. Strategies
1. Sharing avoid karo (locals, per-thread accumulators).
2. **Thread-local**: `[ThreadStatic]` (initializer sirf pehle thread pe), `ThreadLocal<T>` (factory, `Values`, IDisposable), `AsyncLocal<T>` (async flow ke saath; child → parent flow nahi).
3. **Immutable**: records, `System.Collections.Immutable`, `FrozenDictionary` (.NET 8), `ImmutableInterlocked.Update`.
4. **Message passing**: Channels, Dataflow, actors (Orleans grains: turn-based, ek message ek time).
5. Aakhir mein locks (Topic 06).

## 4. Channels (System.Threading.Channels)
- `Channel.CreateBounded<T>(new BoundedChannelOptions(n){ FullMode, SingleReader, SingleWriter })` / `CreateUnbounded<T>()` (memory badh sakti hai).
- Writer: `WriteAsync`, `TryWrite`, `Complete(ex?)`. Reader: `ReadAllAsync` (`await foreach`), `WaitToReadAsync` + `TryRead`.

| FullMode | Full hone pe |
|---|---|
| Wait (default) | WriteAsync await; TryWrite = false |
| DropNewest | Queue ka sabse naya hatao |
| DropOldest | Sabse purana hatao (telemetry) |
| DropWrite | Jo likh rahe wahi drop |

- Multiple readers = **competing consumers** (broadcast nahi), order guarantee nahi.
- `BlockingCollection<T>`: blocking legacy (Add/GetConsumingEnumerable/CompleteAdding). Async code → Channel.
- Concurrent collections: `ConcurrentDictionary` (GetOrAdd factory multiple baar → `Lazy<T>`), `ConcurrentQueue/Stack`, `ConcurrentBag` (same-thread produce/consume). Thread-safe collection ≠ thread-safe logic.

## 5. Signaling primitives (overview)
| Primitive | Behaviour |
|---|---|
| ManualResetEventSlim | Gate khula to sab jaate, Reset tak khula |
| AutoResetEvent | Ek Set = ek waiter, auto band |
| CountdownEvent | N signals ke baad khulta |
| Barrier | N participants, phase-by-phase sab ek doosre ka wait |
| SemaphoreSlim | N concurrent, `WaitAsync` |
| TaskCompletionSource | Async gate (`RunContinuationsAsynchronously`) |

## 6. ASP.NET Core
- Har request pool thread pe; await ke baad thread badal sakta hai; requests parallel.
- Singleton = thread-safe hona chahiye. Scoped DbContext ko parallel mat chalao ("A second operation was started on this context...") → `IDbContextFactory`.
- HttpContext ko request ke bahar / background mein mat le jao.
- Background queue = Singleton `Channel` + `BackgroundService` + har job ke liye `IServiceScopeFactory.CreateScope()` + loop ke andar try/catch (.NET 6+ default: unhandled exception = host stop).
- In-memory queue durable nahi → critical kaam ke liye Service Bus / outbox.
- Distributed: `lock` process-local. **Optimistic concurrency**: `[Timestamp] byte[] RowVersion` → `DbUpdateConcurrencyException` → 409; HTTP `ETag` + `If-Match` → 412; Cosmos `_etag`. Distributed lock: Blob lease / Redis.

## 7. Testing & diagnosis
- Stress tests (Parallel.For, Barrier se sab ek saath chhodo), Release build, multi-core. Microsoft Coyote (systematic interleavings).
- `dotnet-counters` (threadpool-queue-length, thread-count), `dotnet-dump collect/analyze` → `clrstack -all`, `syncblk`, `dumpasync`; `dotnet-stack report`.
- VS: Parallel Stacks, Threads, Tasks windows.
- False sharing: alag variables same 64-byte cache line → slow. Local accumulate karo.

## 8. Puzzle takeaways
1. Do threads `count++` 1M each bina lock → usually < 2,000,000, har run alag. Fix: Interlocked.
2. `IsBackground = true` thread + Main exit → "Done" kabhi print nahi. Foreground → process wait karta hai.
3. `[ThreadStatic]` value `await` ke baad (console app) → null; `AsyncLocal` → value bachi.
4. `for` loop variable `new Thread(() => Write(i))` mein capture → "333" tak possible. `int copy = i;`.
5. Bounded(2) Wait mode, koi reader nahi: TryWrite True, True, False; `WriteAsync` hamesha ke liye await (hang).
6. `ConcurrentDictionary.GetOrAdd` factory kai baar chal sakti hai; value ek hi jeetegi.

## 9. Interview one-liners
- "Concurrency is dealing with many things, parallelism is doing many things."
- "Volatile = visibility, not atomicity."
- "Deadlock todna hai to circular wait todo: lock ordering."
- "Shared + mutable + unsynchronized = bug. Pehle sharing hatao, phir mutation, aakhir mein lock."
- "lock process-local hai; multi-instance mein DB ko referee banao (rowversion/ETag)."
