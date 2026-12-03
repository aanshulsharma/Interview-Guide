# 🤝 Topic 03: Task.WhenAll() — Quick Revision Notes

> Ek line: **"Pehle saare tasks start karo, phir ek baar `await Task.WhenAll` karo. Time = max, sum nahi."**

## 1. Basics
- `Task.WhenAll(tasks)` = naya Task jo tab complete hota hai jab **saare** tasks complete ho jaayein (success/fault/cancel).
- **Non-blocking**: await pe thread free. Koi naya thread nahi banta, sirf continuations register hote hain.
- WhenAll tasks ko **start nahi karta**. Method call karte hi task chal padta hai. Concurrency "start pehle, await baad mein" se aati hai.
- Sirf **independent** kaam ke liye. Dependent call (B ko A ka output chahiye) sequential hi rahegi.

```csharp
var userTask   = GetUserAsync(id);     // start
var ordersTask = GetOrdersAsync(id);   // start
await Task.WhenAll(userTask, ordersTask);
var user = await userTask;             // already complete, turant
```

3 calls × 2s: sequential = **6s**, WhenAll = **2s**.

## 2. Overloads
| Overload | Return |
|---|---|
| `WhenAll(params Task[])`, `WhenAll(IEnumerable<Task>)` | `Task` |
| `WhenAll<T>(params Task<T>[])`, `WhenAll<T>(IEnumerable<Task<T>>)` | `Task<T[]>` (**input order**) |
| .NET 9: `WhenAll(params ReadOnlySpan<Task>)`, generic span version | kam allocation |

- Null element → `ArgumentException`. Null collection → `ArgumentNullException`.

## 3. "await in loop" + LINQ jaal
- `foreach { await X(); }` = sequential.
- `ids.Select(GetAsync)` ko **`ToList()`** karo. Bina ToList, WhenAll ke baad dobara enumerate = **double execution** (double HTTP/DB/email).

## 4. Exceptions
- WhenAll **sabka wait** karta hai, pehle fail pe nahi rukta.
- Status priority: **Faulted > Canceled > RanToCompletion**.
- `await` → sirf **pehli** exception (input **array order**, time order nahi), unwrapped.
- `allTask.Exception.InnerExceptions` → **saari**.
- `catch (AggregateException)` around `await WhenAll` kabhi hit nahi hota.
- `Task.WaitAll` → `AggregateException` (unwrap nahi).
- .NET 8+: `await all.ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing)` (sirf non-generic Task) phir status check.

```csharp
Task all = Task.WhenAll(a, b, c);
try { await all; }
catch when (all.Exception is not null)
{
    foreach (var ex in all.Exception.InnerExceptions) logger.LogError(ex, "failed");
    throw;
}
```

## 5. Cancellation
- WhenAll baaki tasks ko **cancel nahi** karta.
- Fail-fast: `CancellationTokenSource.CreateLinkedTokenSource(ct)` + har call ka wrapper jo catch mein `cts.Cancel()` karke rethrow kare.
- Cancellation cooperative: token pass nahi kiya to koi asar nahi.
- `Parallel.ForEachAsync` fail pe naye items band karta hai aur token cancel karta hai (built-in).

## 6. WhenAny / WhenEach / WaitAll / WaitAny
- `WhenAny` → `Task<Task>` (ya `Task<Task<T>>`). `await await` se value. Khud kabhi throw nahi karta. **Losers chalte rehte hain** → cancel karo.
- Timeout: purana `WhenAny(work, Task.Delay)`; naya `.WaitAsync(timeout, ct)` (.NET 6). WaitAsync sirf **wait** rokta hai, kaam nahi.
- Completion order: WhenAny loop (O(n²)) → .NET 9 `await foreach (var t in Task.WhenEach(tasks))`.
- `WaitAll`/`WaitAny` = **blocking** → ASP.NET Core mein starvation, UI mein deadlock. Avoid.

## 7. Empty collection
| Call | Result |
|---|---|
| `WhenAll(empty)` | turant complete; generic → empty `T[]` |
| `WhenAny(empty)` | 💥 `ArgumentException` |
| `WaitAll(empty)` | turant return |
| `WhenEach(empty)` | zero iterations |
| `Parallel.ForEachAsync(empty)` | turant complete |

## 8. Throttling
| Tareeka | Plus | Minus |
|---|---|---|
| `SemaphoreSlim` + WhenAll | ordered results, full control | saare tasks upfront bante; fail-fast khud |
| `Parallel.ForEachAsync` (.NET 6) | built-in MaxDOP, fail pe stop | return value nahi; default DOP = ProcessorCount |
| `Chunk(n)` + WhenAll | simple | har batch slowest ka wait |

```csharp
using var gate = new SemaphoreSlim(10);
var tasks = urls.Select(async u => {
    await gate.WaitAsync(ct);
    try { return await http.GetStringAsync(u, ct); }
    finally { gate.Release(); }
}).ToList();
var pages = await Task.WhenAll(tasks);
```

**10,000 calls ek saath kyun nahi:** ephemeral port/socket exhaustion (`MaxConnectionsPerServer` default unlimited), downstream 429 + retry storm, CPU/thread pool pressure, memory spike, timeouts cascade, DB pool (default 100) khatam. Limit = **downstream capacity**, cores nahi. Rate/sec ke liye `System.Threading.RateLimiting` (.NET 7) / Polly.

## 9. EF Core
- `DbContext` **thread-safe nahi**, ek waqt pe ek operation → "A second operation was started on this context instance...".
- Fix: `AddDbContextFactory` + `IDbContextFactory<T>.CreateDbContextAsync()` har parallel unit ke liye, ya sequential, ya ek hi query mein projection. MARS se fix nahi hota.

## 10. Production: Dashboard endpoint
- Profile + Orders + Offers parallel; linked CTS + `CancelAfter(3s)` overall budget (asli calls cancel).
- `try { await Task.WhenAll(...) } catch { }` phir har task `IsCompletedSuccessfully` check.
- Critical fail → 503; optional fail → khaali data + `warnings` (graceful degradation).
- `IHttpClientFactory` + `AddStandardResilienceHandler()` (.NET 8). Timeout task Canceled hota hai → `t.Exception` null.

## 11. Comparison
| API | Blocking | Return | Exceptions | Since |
|---|---|---|---|---|
| WhenAll | Nahi | `Task` / `Task<T[]>` | await → pehli; `.Exception` → saari | 4.5 |
| WhenAny | Nahi | `Task<Task>` | khud nahi; winner await pe | 4.5 |
| WaitAll | Haan | void / bool | AggregateException | 4.0 |
| WaitAny | Haan | int | throw nahi | 4.0 |
| Parallel.ForEachAsync | Nahi | Task | fail pe stop + throw | .NET 6 |
| WhenEach | Nahi | `IAsyncEnumerable<Task<T>>` | per task await pe | .NET 9 |

## 12. Memory / perf
- Har suspended async call = Task + state machine box. WhenAll = promise + array copy + `T[]`. I/O ke saamne negligible.
- **ValueTask ka WhenAll overload nahi** → `.AsTask()`. ValueTask ko sirf ek baar consume karo.
- Async method pehle await tak **caller ke thread pe sync** chalta hai: await se pehle heavy sync/CPU kaam = start loop hi sequential.

## 🧪 Puzzle takeaways
1. `await Delay(1s); await Delay(1s); a=Delay(1s); b=Delay(1s); await a; await b;` → **~3s** (start pehle = concurrent).
2. WhenAll(t1 "slow" 300ms, t2 "fast" 100ms) dono throw → **`InvalidOperationException: slow`**, InnerExceptions = **2** (array order).
3. `Select(Get)` bina ToList, WhenAll + foreach await → sum sahi, lekin **calls = 6** (double execution).
4. `int v = await Task.WhenAny(A(), B());` → **CS0029 compile error**; `await await` → winner ki value.
5. WhenAll(empty) → OK; generic → `Length 0`; WhenAny(empty) → **ArgumentException**.
6. `Task.WaitAll` with 2 faults → **AggregateException (2)**; `await Task.WhenAll` hota to pehli inner.

## 🎤 Interview one-liners
- "WhenAll non-blocking hai, WaitAll thread block karta hai."
- "await pehli exception deta hai, saari `Task.Exception` mein."
- "WhenAll cancel nahi karta, linked CTS se fail-fast."
- "Unbounded fan-out mat karo, concurrency = downstream capacity."
- "DbContext + WhenAll = IDbContextFactory."
- "WaitAsync wait rokta hai, CancelAfter kaam rokta hai."
