# 02 - Task vs Thread: Quick Revision (Hinglish)

> Poora lesson: [index.html](./index.html). Har click pe agli line aati hai.

## Ek line mein
- **Thread** = OS ka asli worker. Apna stack (~1 MB reserve), mehnga banana, context switch ka cost.
- **Task** = "kaam ka promise / future". Thread **nahi** hai. CPU kaam ThreadPool thread pe chalta hai; true async I/O mein koi thread wait nahi karta.

## Thread vs Task

| Point | Thread | Task |
|---|---|---|
| Kya hai | OS thread | Future/promise of work |
| Banane ka cost | Mehnga (stack + kernel object) | Sasta (object), pool reuse |
| Return value | Nahi (shared variable chahiye) | `Task<T>` se seedha |
| Exception | Unhandled → **process crash** | Task mein capture, `await` pe re-throw |
| Cancellation | Khud banao (flag) | `CancellationToken` built-in |
| Composition | Join, manual | `await`, `WhenAll`, `WhenAny`, continuations |
| I/O wait | Thread block hota hai | Thread free (IOCP/epoll) |
| Kab use | STA/COM, thread-affine API, dedicated priority loop | Baaki sab jagah (default) |

## ThreadPool
- Worker threads + I/O completion threads. Global queue + har thread ki local queue (LIFO) + **work stealing** (doosre ki queue ke peeche se uthana).
- **Hill-climbing** se threads dheere-dheere badhte hain (min threads ke upar ~1-2 per second). Isliye blocking code (`.Result`, `Thread.Sleep`) se **starvation**: CPU kam, latency bahut zyada.
- `ThreadPool.SetMinThreads` sirf band-aid hai. Asli fix: async all the way.

## Task.Run vs StartNew vs new Thread
- `Task.Run(f)` = `StartNew(f, CancellationToken.None, DenyChildAttach, TaskScheduler.Default)` + async lambda ko automatically **Unwrap** karta hai.
- `Task.Factory.StartNew(async () => ...)` → `Task<Task>` milta hai (outer task pehle await pe hi complete ho jaata hai). Fix: `.Unwrap()` ya `Task.Run`.
- `StartNew` bina scheduler ke `TaskScheduler.Current` use karta hai (UI scheduler pe chal sakta hai). Isliye default choice `Task.Run`.
- `TaskCreationOptions.LongRunning` = dedicated thread (pool ko block nahi karta). Sirf synchronous, lambe chalne wale loops ke liye. Async lambda ke saath bekaar (pehle await pe thread chhoot jaata hai).

## Task lifecycle
`Created → WaitingForActivation / WaitingToRun → Running → RanToCompletion | Faulted | Canceled`

## Exceptions
- Thread: unhandled exception → `AppDomain.UnhandledException` → process khatam.
- Task: exception `Task.Exception` (AggregateException) mein store. `await` pehli inner exception throw karta hai; `.Result`/`.Wait()` **AggregateException** deta hai.
- Kabhi observe na kiya gaya faulted task → `TaskScheduler.UnobservedTaskException` (.NET 4.5+ mein crash nahi).

## Continuations
- `await` = context capture, clean exceptions, readable. **Default choice.**
- `ContinueWith` = low-level; scheduler/options ka dhyan rakhna padta hai, exceptions wrap hote hain.

## Timers
| Timer | Kab |
|---|---|
| `PeriodicTimer` (.NET 6) | Async loop: `while (await timer.WaitForNextTickAsync(ct))`, overlap nahi |
| `System.Threading.Timer` | Lightweight callback ThreadPool pe; overlap ho sakta hai |
| `System.Timers.Timer` | Event-based wrapper |
| UI timers | UI thread pe |

## ASP.NET Core real example
- Periodic job: `BackgroundService` + `PeriodicTimer` + `stoppingToken`. Scoped services ke liye `IServiceScopeFactory.CreateScope()`.
- Shutdown hang: token ko respect nahi kiya, ya `ExecuteAsync` mein sync blocking. `HostOptions.ShutdownTimeout` dekho.

## Diagnose kaise
- `dotnet-counters monitor -n MyApp System.Runtime`: `threadpool-thread-count`, `threadpool-queue-length`, `threadpool-completed-items-count`.
- Queue length badh rahi + thread count dheere badh raha + CPU kam = **starvation** (sync-over-async).
- `dotnet-dump` / Visual Studio **Parallel Stacks** & **Tasks** windows: blocked stacks dikhte hain.

## Puzzle takeaways
- `Task.Factory.StartNew(async ...)` → `Task<Task>`; await karne pe andar ka kaam khatam nahi hota.
- Faulted task pe `.Result` → `AggregateException`.
- `new Thread` mein exception → process crash; `Task.Run` mein → captured.
- `Task.Run` bina await, aur `Main` khatam → background thread wala kaam chhoot sakta hai.
- Foreground `Thread` process ko zinda rakhta hai; `IsBackground = true` nahi rakhta.

## Jawab dene ka formula: D-E-E
**D**efinition ("Task promise hai, thread nahi") → **E**xample (ThreadPool starvation story / BackgroundService) → **E**dge (kab abhi bhi Thread chahiye).
