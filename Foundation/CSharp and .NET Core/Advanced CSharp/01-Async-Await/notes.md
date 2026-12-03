# ⏳ Topic 01: Async and Await (Quick Revision Notes)

> Advanced C# · Hinglish revision sheet. Pages: `index.html` (kyun async), `01-async-basics.html`, `02-async-internals-pitfalls.html`.

---

## 1. Async kyun?

- Zyadatar server code **I/O ka wait** karta hai (DB, HTTP, file). Sync code mein thread **block** hokar baitha rehta hai.
- Thread mehenga hai: stack (~1 MB reserve on Windows), kernel object, context switching.
- `await` = **method pause, thread free, I/O complete hone pe continue**. "There is no thread" during I/O (IOCP/epoll notify karta hai).
- Async ka fayda = **scalability + responsiveness**, speed nahi. Single request ka latency lagbhag same.
- Waiter analogy: sync waiter kitchen ke bahar khada; async waiter order dekar doosri table pe.

| Kaam | Tool |
|---|---|
| I/O-bound (DB/HTTP/File) | Native async API ko `await` (koi extra thread nahi) |
| CPU-bound, UI app | `await Task.Run(...)` |
| CPU-bound, ASP.NET Core | Seedha sync / background queue. **I/O ke liye Task.Run kabhi nahi** |

---

## 2. Basics

- `async` = compiler ko state machine banane ka signal. **Koi naya thread nahi.**
- Pehle incomplete `await` tak code **caller ke thread pe synchronously** chalta hai.
- Async tasks **hot** hain: call karte hi kaam shuru. `await` sirf result ka wait.
- Naming: `XxxAsync`. Async Main: C# 7.1+. Top-level statements mein seedha `await`.

| Return type | Kab |
|---|---|
| `Task` | Kuch return nahi |
| `Task<T>` | Value return (default) |
| `ValueTask<T>` | Hot path, zyadatar sync complete; **ek hi baar await** |
| `void` | **Sirf event handlers** |
| `IAsyncEnumerable<T>` | Async stream, `await foreach` |

- **async void**: await nahi ho sakta, exception SyncContext/thread pool pe raise → **process crash**. Hidden async void: `List.ForEach(async ...)`, `Parallel.ForEach(async ...)`, `new Timer(async _ => ...)`.
- **Async all the way**: controller → service → repo → EF Core, beech mein `.Result`/`.Wait()` nahi.
- `Task.Delay` (thread free, cancellable) vs `Thread.Sleep` (thread block). Loops: `PeriodicTimer` (.NET 6). Testing: `TimeProvider` (.NET 8).

### Cancellation (cooperative)

```csharp
using var cts = CancellationTokenSource.CreateLinkedTokenSource(requestAborted);
cts.CancelAfter(TimeSpan.FromSeconds(3));
await db.Items.ToListAsync(cts.Token);
ct.ThrowIfCancellationRequested();          // CPU loops mein
catch (OperationCanceledException) { }      // TaskCanceledException bhi isi mein
```

- Token = last parameter `= default`. Controller action ka `CancellationToken` = `HttpContext.RequestAborted`.
- Linked/timer CTS ko **dispose** karo. Cleanup ko `CancellationToken.None` do.
- `task.WaitAsync(timeout)` (.NET 6) sirf intezaar chhodta hai, kaam nahi rokta.
- HttpClient timeout → `TaskCanceledException` with `InnerException is TimeoutException` (.NET 5+).
- Analyzer **CA2016**: token forward karna bhoole.

### Progress & streams

- `IProgress<T>`: `Progress<T>` constructor pe SyncContext capture karta hai, handler UI thread pe Post hota hai.
- `IAsyncEnumerable<T>` + `[EnumeratorCancellation]` + `.WithCancellation(ct)`. EF Core `AsAsyncEnumerable()`. ASP.NET Core (.NET 6+) response stream karta hai.

### ASP.NET Core / EF Core

- `ToListAsync(ct)`, `SaveChangesAsync(ct)`, `db.Add()` sync hi theek.
- **Ek DbContext pe parallel queries nahi** ("A second operation was started on this context...").
- HttpClient: `IHttpClientFactory` ya long-lived instance.
- Independent calls: start first, phir `await Task.WhenAll(t1, t2)`.

---

## 3. Internals

- Compiler: **stub** (state machine banao, `builder.Start`, `return builder.Task`) + **struct** `IAsyncStateMachine` with `MoveNext`.
- `_state`: **-1** running, **0..n** suspended at await n, **-2** done. Locals jo await ke paar jaate hain → fields.
- Await: `GetAwaiter()` → `IsCompleted`? true = **hot path** (no suspend). false → state save, `AwaitUnsafeOnCompleted`, `return`.
- Struct pehli real suspension pe heap pe box hota hai (`AsyncStateMachineBox`). Release = struct, Debug = class.
- Exceptions builder.`SetException` se Task mein. Isliye argument validation bhi await tak delay (fix: wrapper + async local function).
- Awaitable pattern: `GetAwaiter()` + `IsCompleted` + `OnCompleted` (`INotifyCompletion`) + `GetResult()`. Custom task-like types: `[AsyncMethodBuilder]`.

### Context

| App | SynchronizationContext | Continuation |
|---|---|---|
| WinForms / WPF / MAUI | UI context | UI thread |
| Classic ASP.NET | AspNetSynchronizationContext | Ek waqt pe ek |
| ASP.NET Core / Console | **null** | Koi bhi pool thread |
| Blazor Server | Renderer context | Ek waqt pe ek |

- Capture order: SyncContext (non-default) → TaskScheduler.Current (non-default) → thread pool.
- **ConfigureAwait(false)**: library mein **har** await pe (CA2007). UI handlers mein nahi (agar UI touch karna hai). ASP.NET Core app code mein effect nahi. **ExecutionContext pe asar nahi.**
- .NET 8 `ConfigureAwaitOptions`: `None`, `ContinueOnCapturedContext`, `SuppressThrowing` (sirf non-generic Task), `ForceYielding`.

---

## 4. Pitfalls

### Classic deadlock
- Ingredients: single-thread SyncContext + `.Result`/`.Wait()` us thread pe + await jo context capture kare.
- Fix order: **async all the way** > library mein ConfigureAwait(false) > `Task.Run(...).GetAwaiter().GetResult()` (last resort).
- ASP.NET Core mein deadlock nahi, **thread pool starvation**.

### Starvation
- Symptoms: low CPU, high latency, thread count badhta. Tools: `dotnet-counters` (ThreadPool Queue Length/Thread Count), `dotnet-stack`, `dotnet-dump`, `dotnet-trace`.
- `SetMinThreads` = band-aid. .NET 6+ pool blocking detect karke jaldi inject karta hai, problem khatam nahi.
- **Async-over-sync** (Task.Run wrap karke XxxAsync expose) bhi galat.

### ValueTask rules
- Ek baar await. Concurrent await nahi. Complete se pehle `.Result` nahi. Store nahi. WhenAll ke liye `.AsTask()`. Analyzer **CA2012**.

### Exceptions

| Kaise wait | Kya milta hai |
|---|---|
| `await` | Original (pehli) exception, stack trace preserved |
| `.Wait()` / `.Result` | `AggregateException` |
| `.GetAwaiter().GetResult()` | Original exception (phir bhi blocking) |
| `await Task.WhenAll` | Pehli; saari `whenAll.Exception.InnerExceptions` mein |

- Unobserved faulted task: `TaskScheduler.UnobservedTaskException`, crash nahi (.NET 4.5+). async void exception = crash.

### Fire-and-forget
- `_ = DoAsync()` in controller: exception lost, scoped DbContext disposed, restart pe kaam gayab, no backpressure.
- Safe: bounded `Channel<T>` + `BackgroundService` + `IServiceScopeFactory.CreateScope()` + try/catch. Critical kaam: Service Bus / Hangfire / Outbox.
- `BackgroundService` unhandled exception → host stop (.NET 6+ default).

### ExecutionContext & AsyncLocal
- EC await ke paar flow (AsyncLocal, culture). `[ThreadStatic]`/`ThreadLocal` await ke baad kho sakte hain.
- AsyncLocal **neeche flow, upar nahi** (async method end pe restore). `ExecutionContext.SuppressFlow()`.
- Use: `IHttpContextAccessor`, `Activity.Current`, logging scopes.

### Eliding async
- Pros: no state machine. Cons: `using`/`try` toot-te hain, sync exceptions turant, stack frame gayab, AsyncLocal leak. Default: **await rakho**.

### Task.Yield / TCS / lambdas
- `Task.Yield()` = hamesha suspend. UI mein CPU offload nahi karta. `Task.Delay(0)` complete task deta hai (no suspend).
- `TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously)` + `TrySet*`. Bina flag ke continuation inline → deadlock/re-entrancy.
- `Task.Run(async ...)` unwrap karta hai ✅; `Task.Factory.StartNew(async ...)` → `Task<Task>` ❌ (Unwrap). LINQ `Select(async ...)` ko ek baar `ToList()`.

### Analyzers
`CS4014`, `CS1998`, `CA2007`, `CA2016`, `CA2012`, `CA1849`, `VSTHRD002` (sync wait), `VSTHRD100/101` (async void / void delegates), `VSTHRD103`, `VSTHRD110`, `VSTHRD111`, `VSTHRD200`.

---

## 5. Puzzle takeaways

1. `A; t = DoAsync(); C; await t; E` with B before await, D after → **A B C D E** (pehle await tak sync).
2. async without await → poora sync, `IsCompleted == true`.
3. Do `Task.Delay(1000)` sequential = 2s; pehle start karke await = 1s.
4. `Thread.Sleep` pehle await se pehle + `WhenAll` of 3 → **~4s** (sleeps sequential).
5. async void throw → caller ka catch nahi, **process crash**.
6. `Task.Delay(.., token)` cancel → `TaskCanceledException` (OCE ka child).
7. Console app mein `.Result` → deadlock **nahi** (no SyncContext); WinForms mein deadlock.
8. `WhenAll` 2 failures → await pe "A", `InnerExceptions.Count == 2`.
9. AsyncLocal child mein 2 set → child "2", parent "1".
10. Elided wrapper ka try/catch faulted task nahi pakadta → bahar await pe exception.
11. `Wait()` → AggregateException; `GetResult()`/`await` → original.
12. `List.ForEach(async ...)` → turant return (0), baad mein 6 (race, no guarantee).

---

## 6. 60-second line

"Async ek compiler-generated state machine hai jo await pe method ko suspend karke thread free karta hai; continuation SynchronizationContext ya thread pool pe chalta hai. Server pe iska fayda scalability hai. Blocking (`.Result`) UI mein deadlock aur ASP.NET Core mein starvation deta hai, isliye async all the way, library mein ConfigureAwait(false), CancellationToken flow, async void sirf event handlers, aur background kaam Channel + BackgroundService se."
