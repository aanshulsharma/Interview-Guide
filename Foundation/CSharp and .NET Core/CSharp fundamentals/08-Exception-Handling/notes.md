# 08 - Exception Handling: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Lesson](./index.html) · [◀ 07 Delegates/Lambda](../07-Delegates-Events-Lambda/03-lambda.html) · [09 LINQ ▶](../09-LINQ-IEnumerable-vs-IQueryable/index.html)

## Ek line mein
Exception = runtime pe aayi unexpected problem ka object. `throw` se flow rukta hai, runtime call stack mein upar matching `catch` dhoondhta hai; na mile to crash.

## Flow
| Case | Kya chalta hai |
|---|---|
| ✅ Success | try poora → catch skip → finally → aage ka code |
| 💥 Failure | try (exception tak) → baaki try skip → matching catch → finally → aage |
| 🔁 try mein `return` | finally return se pehle chalta hai |
| ☠️ finally nahi chalta | `Environment.FailFast`, `StackOverflowException`, process kill |

## Hierarchy (yaad rakho)
- `Exception` → `SystemException` → `ArgumentException` (→ `ArgumentNullException`, `ArgumentOutOfRangeException`), `InvalidOperationException` (→ `ObjectDisposedException`), `NullReferenceException`, `KeyNotFoundException`, `FormatException`, `IOException`, `OperationCanceledException` (→ `TaskCanceledException`)
- `ApplicationException`: use mat karo. Custom exception **seedha `Exception`** se.

## Ye zaroor yaad rakho
- Multiple catch: **specific → general**. Ulta = **CS0160** compile error. Pehla match hi chalta hai.
- `catch (X ex) when (cond)`: exception filter (C# 6). Stack unwind se **pehle** chalta hai → stack trace safe.
- `throw;` = original stack trace safe ✅. `throw ex;` = stack trace reset ❌ (**CA2200**). Wrap karna ho to `new MyException("..", ex)` (InnerException). Catch ke bahar: `ExceptionDispatchInfo.Capture(ex).Throw()`.
- Custom exception: naam `...Exception`, message + inner constructors, extra data properties. Serialization ctor .NET 8 mein obsolete (SYSLIB0051).
- Cleanup: `finally` ya `using` / `await using` (compiler try/finally banata hai).
- Async: exception Task mein store, `await` pe throw. `.Result/.Wait()` → `AggregateException` + deadlock risk. `async void` = catch nahi hoti (sirf event handlers). `WhenAll` await → pehli exception.

## ASP.NET Core (.NET 8+) global handling
```csharp
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>(); // IExceptionHandler
app.UseExceptionHandler();   // pipeline mein sabse pehle
```
- `TryHandleAsync(HttpContext, Exception, CancellationToken)` → `ValueTask<bool>`; `true` = handled.
- Exception type → status code map (404/400/500), `ILogger` se log, `IProblemDetailsService` se ProblemDetails JSON (traceId ke saath). 500 pe internal detail hide.
- .NET 8 se pehle: custom middleware `try { await next(ctx); } catch {...}`.

## Best practices
- Control flow ke liye exception ❌ → `TryParse`, `TryGetValue`, Result pattern.
- Fail fast: `ArgumentNullException.ThrowIfNull(x)`, `ArgumentOutOfRangeException.ThrowIfNegativeOrZero(n)`.
- Swallow mat karo (`catch { }`). Log karo `logger.LogError(ex, "msg {Id}", id)`, sirf `ex.Message` nahi.
- Sirf wahan catch karo jahan handle kar sako; baaki global handler.

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (real project) → **E**dge/Benefit (trade-off, kab nahi).

---

## 🔬 Deep Dive (interview depth)

### Cost aur two-pass model
- Throw cost = object allocate + **stack trace capture** + handler search + **unwind**. Normal return se hazaron guna slow. .NET 9 ka naya EH 2-4x fast, par rule same.
- **Pass 1:** stack upar scan, catch type + `when` filters evaluate, kuch unwind nahi. **Pass 2:** neeche se upar finally chalao, frames pop, phir catch.
- **First-chance** = throw hote hi debugger/`AppDomain.FirstChanceException`. **Second-chance** = koi handler nahi → crash. `AppDomain.UnhandledException` sirf notification (crash rok nahi sakte).
- try block lagane ki cost ~zero; cost sirf actual throw pe.

### finally edge cases
- Nahi chalta: `StackOverflowException`, `Environment.FailFast`, process kill, try mein infinite loop/deadlock, `Environment.Exit`. Unhandled exception pe guarantee nahi.
- finally se `return/break/goto` = **CS0157**. finally/`Dispose` mein throw = original exception gayab.
- Catch nahi hoti: `StackOverflowException`, `ExecutionEngineException`, `AccessViolationException` (.NET Core). `ThreadAbortException` .NET Core mein nahi.
- `return x;` + finally: value copy ho chuki (int safe); reference type object mutate ho sakta hai.
- `checked(a+b)` → `OverflowException`; default unchecked (silent wrap). Constant overflow = CS0220. `decimal` hamesha throw. int/0 → DivideByZero, double/0 → Infinity.
- `using var` / `await using` (IAsyncDisposable) → compiler try/finally, reverse order dispose. Ctor throw kare to Dispose nahi chalta.

### Async
- Exception Task mein (`AggregateException`). `await` = unwrap, pehli inner (EDI se stack safe). `.Result/.Wait()` = poora AggregateException.
- `WhenAll`: await → pehli (argument order mein); saari `task.Exception.InnerExceptions`. `Flatten()` nested flat, `Handle(pred)` false wali rethrow.
- `async void` exception → SynchronizationContext/ThreadPool → **process crash**, caller catch nahi kar sakta.
- Unobserved faulted Task → GC finalize pe `TaskScheduler.UnobservedTaskException` (`e.SetObserved()`); .NET 4.5+ crash nahi.
- `TaskCanceledException : OperationCanceledException`. `catch (OperationCanceledException) when (ct.IsCancellationRequested)`. HttpClient timeout = TaskCanceledException with inner `TimeoutException` (.NET 5+).

### Constructors, wrapping, custom exceptions
- Static ctor/static field init fail → `TypeInitializationException` (inner mein asli), type process bhar ke liye unusable. `Lazy<T>`/DI use karo.
- Wrap: `new PaymentFailedException("...", ex)` (InnerException). Extra context: `ex.Data["OrderId"]`. Root: `GetBaseException()`.
- `ExceptionDispatchInfo.Capture(ex).Throw()` = baad mein rethrow, original stack trace ke saath.
- Custom: `...Exception` suffix, `Exception` se derive, 3 ctors, extra read-only props, **no** `[Serializable]`/serialization ctor (SYSLIB0051).

### Guards aur Result pattern
- `ThrowIfNull` (.NET 6), `ThrowIfNullOrEmpty` (.NET 7), `ThrowIfNullOrWhiteSpace`, `ThrowIfNegativeOrZero`, `ThrowIfGreaterThan` (.NET 8), `ObjectDisposedException.ThrowIf` (.NET 7). `[CallerArgumentExpression]` param name deta hai.
- Expected business failure → **Result/OneOf**; unexpected/infra/bug → **exception** + global handler.

### ASP.NET Core
- Validation → 400 `ValidationProblemDetails` (`[ApiController]` automatic), not found 404, conflict 409, dependency down 503/504, bug 500 (generic + traceId).
- Multiple `IExceptionHandler` = chain, **registration order**, pehla `true` stop; catch-all last. .NET 9: `StatusCodeSelector`. `Response.HasStarted` ho to status badal nahi sakte.
- `UseExceptionHandler()` pipeline mein **sabse pehle** (onion model).
- Logging: `logger.LogError(ex, "Order {OrderId} fail", id)` → template, interpolation nahi (CA2254). Hot path: `[LoggerMessage]`. "Log ya throw, dono nahi."
- BackgroundService: .NET 6+ unhandled = log + **host stop** (`BackgroundServiceExceptionBehavior.StopHost`, ya `Ignore`). Loop ke andar try/catch.

### Resilience
- Transient (5xx, 408, 429, timeout): `AddStandardResilienceHandler()` ya `AddResilienceHandler(...)` → retry (exponential + jitter), circuit breaker, timeout (Polly v8).
- Retry sirf idempotent calls pe; payment ke liye idempotency key. EF Core: `EnableRetryOnFailure()`.

### Scenario answers (short)
- **Prod 500:** Scope → traceId → App Insights logs/traces → mitigate (rollback/flag) → fix + test → alert.
- **3rd-party timeout:** resilience pipeline + idempotency + CancellationToken + wrap → 503 ProblemDetails + reconcile job.
