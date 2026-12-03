# 🔒 Topic 06: Thread Safety & Locking (Quick Revision)

> "Ek chaabi, ek darwaza, ek time pe ek hi banda."

## 1. Basics
- **Thread-safe** = multiple threads ek saath chalayein tab bhi result sahi, data corrupt nahi, hang nahi.
- Jad: **shared mutable state** (singleton/static fields, shared Dictionary/List).
- 3 guarantees: **Atomicity**, **Visibility**, **Ordering**.
- `count++` = read → add → write (3 steps) → lost update.
- Check-then-act (`if (!dict.ContainsKey(k)) dict.Add(...)`) bhi race hai. Normal `Dictionary` pe concurrent writes se 100% CPU infinite loop tak ho sakta hai.
- 4 raaste: share mat karo / immutable → lock → Interlocked → Concurrent collections.

## 2. `lock` andar se
```csharp
object __obj = _sync; bool __lockTaken = false;
try { Monitor.Enter(__obj, ref __lockTaken); /* body */ }
finally { if (__lockTaken) Monitor.Exit(__obj); }
```
- Re-entrant ✅, thread-affine (jisne liya wahi chhode), fair/FIFO nahi.
- Lock on `private readonly object _sync = new();`. **Kabhi nahi**: `this`, `typeof(T)`, string literal (interned), value type (CS0185 / boxing), non-readonly field.
- **.NET 9 / C# 13**: `private readonly Lock _sync = new();` → compiler `using (_sync.EnterScope())` banata hai. Object mein cast karke lock mat karo (CS9216 warning, Monitor path). Wait/Pulse support nahi.
- `Monitor.TryEnter(obj, timeout, ref taken)` = deadlock safety net. `Monitor.Wait/Pulse` = condition variable (`while` loop mein Wait; lock ke andar hi call karna hai). Modern code: `Channel<T>`.

## 3. Async lock
- `lock` ke andar `await` = **CS1996**. Reason: Monitor thread-affine, await ke baad doosra thread.
```csharp
await _gate.WaitAsync(ct);   // try ke BAHAR
try { await DoWorkAsync(ct); }
finally { _gate.Release(); }
```
- SemaphoreSlim: no thread affinity, **non re-entrant** (same flow do baar WaitAsync = self-deadlock).
- Async code mein `Wait()` (sync) = threads block = thread pool starvation.

## 4. Primitives comparison
| Primitive | Scope | Async | Cross-process | Re-entrant | Approx cost | Use |
|---|---|---|---|---|---|---|
| lock / Monitor | process | ❌ | ❌ | ✅ | ~20 ns uncontended | Default sync lock |
| Lock (.NET 9) | process | ❌ | ❌ | ✅ | Monitor se thoda kam | New code |
| SemaphoreSlim | process | ✅ | ❌ | ❌ | tens of ns | Async lock, throttle N |
| Semaphore | machine | ❌ | ✅ named (Windows) | ❌ | ~µs | Cross-process limit |
| Mutex | machine | ❌ | ✅ named | ✅ | ~1 µs+ | Single-instance app |
| ReaderWriterLockSlim | process | ❌ | ❌ | optional | > Monitor | Read-heavy |
| SpinLock | process | ❌ | ❌ | ❌ | tiny | Ultra-short sections |
| Interlocked | 1 variable | n/a | ❌ | n/a | few ns | Counters, flags, CAS |
| Distributed lock | cluster | ✅ | ✅ machines | ❌ | ms | Scaled-out apps |

Order yaad rakho (approx): **Interlocked < uncontended lock < kernel Mutex < contended lock (context switch) < distributed lock**. Asli dushman = **contention**.

## 5. Mutex / Semaphore
- Named Mutex: `new Mutex(true, @"Global\MyApp", out bool createdNew)` → single instance. `Global\` = all sessions (Windows). Linux pe named mutex supported.
- Mutex thread-affine → await ke paar nahi. Owner mar gaya → `AbandonedMutexException`.
- Mutex ≠ distributed lock (sirf ek machine).
- SemaphoreSlim(3,3) → max 3 concurrent API calls (throttle).

## 6. ReaderWriterLockSlim
- Many readers saath, writer akela. Writer wait kare to naye readers bhi rukte hain.
- No async, IDisposable, NoRecursion default. Chhote ops pe plain lock se slow ho sakta hai. Alternative: immutable snapshot swap.

## 7. Interlocked & lock-free
- `Increment`, `Add`, `Exchange`, `CompareExchange`, `Read` (long on 32-bit). Full fence.
- CAS loop: read → compute → `CompareExchange(ref x, new, expected)` → match nahi to retry.
- Sirf **ek memory location**. Multiple fields consistent chahiye → lock ya immutable object + reference swap.

## 8. volatile
- Visibility + ordering (acquire/release). **Atomic NAHI**. `long/double` field volatile nahi (CS0677) → `Volatile.Read/Write`, `Interlocked.Read`.
- Stop flag ke liye `CancellationToken` better.

## 9. SpinLock / SpinWait
- SpinLock = struct (readonly mat banao, copy mat karo), non re-entrant, sirf bahut chhote sections. Monitor pehle se thoda spin karta hai.
- `SpinWait.SpinOnce()` / `SpinUntil` = smart custom wait loop.

## 10. Concurrent collections
- `ConcurrentDictionary`: `GetOrAdd`, `AddOrUpdate`, `TryUpdate` (CAS jaisa), `TryRemove`. Compound ops atomic nahi.
- **GetOrAdd factory multiple baar chal sakti hai** → `ConcurrentDictionary<K, Lazy<V>>` + `.Value`. Async: `Lazy<Task<T>>`, failure pe TryRemove.
- `Count`, `ToArray`, `Keys` saare locks lete hain.
- `ConcurrentQueue` FIFO, `ConcurrentStack` LIFO, `ConcurrentBag` = same thread produce+consume, `Channel<T>` = async pipelines.

## 11. Immutability
- Immutable = free thread-safety. Update = naya object + atomic swap.
- `ImmutableInterlocked.Update / AddOrUpdate / GetOrAdd`, `Interlocked.Exchange` for full snapshot. `FrozenDictionary` (.NET 8) = build once, read many.

## 12. Deadlock
- Coffman: mutual exclusion + hold-and-wait + no preemption + circular wait.
- Fix: **lock ordering** (Id se), `TryEnter` timeout, lock ke andar external code / I/O / `.Wait()` nahi, lock chhota.
- Debug: `dotnet-counters` (lock contention, threadpool queue), `dotnet-dump` → `clrstack -all`, `syncblk`.

## 13. Lazy init
- Double-checked locking: `volatile` field + check → lock → check.
- `Lazy<T>` default `ExecutionAndPublication` = exactly once. **Exception cache trap**.
- `PublicationOnly` = race pe kai baar, pehla publish. `LazyInitializer.EnsureInitialized(ref x, factory)` = factory 2 baar chal sakti hai; exactly-once wala overload `ref initialized, ref syncLock`.

## 14. Distributed locks
- Redis `SET key token NX PX ttl` + Lua compare-and-delete; RedLock (debated). Azure Blob lease (15-60s/infinite, renew). SQL `sp_getapplock`. Postgres `pg_try_advisory_lock`. Library: DistributedLock.
- Lease expire ho sakti hai (GC pause) → **fencing token / optimistic concurrency + idempotency**. Queue + competing consumers aksar behtar.

## 15. ASP.NET Core
- Cache stampede: singleton + `SemaphoreSlim(1,1)` + double check (fast path bina lock). HybridCache built-in protection.
- Singleton counter: `Interlocked.Increment(ref _total)`.
- Lock object singleton/static mein rakho, scoped mein nahi. DbContext thread-safe nahi.

## 🧪 Puzzle takeaways
| Puzzle | Answer |
|---|---|
| Caller `lock(w)` + Task mein `w.Pay()` with `lock(this)` + `t.Wait()` | Deadlock, kuch print nahi |
| `await` inside `lock` | CS1996 compile error |
| 8 threads `GetOrAdd` with slow factory | Value 42, factory calls 1..8 (aksar > 1) |
| lock(a){lock(b)} vs lock(b){lock(a)} + Sleep | Deadlock, `WaitAll(…, 2000)` = False |
| `plain++` vs `Interlocked.Increment` 100k | plain < 100000 (random), safe = 100000 |
| nested `lock(sync)` vs double `WaitAsync` | "A" prints (Monitor re-entrant), phir self-deadlock (SemaphoreSlim non re-entrant) |

## ⚡ 10-second version
lock = Monitor + try/finally · private readonly object · .NET 9 Lock · no await → SemaphoreSlim · Mutex = cross-process · Semaphore = N · RWLockSlim = many readers · Interlocked = 1 variable atomic · volatile ≠ atomic · GetOrAdd → Lazy · deadlock → lock ordering · scale-out → distributed lock + idempotency.
