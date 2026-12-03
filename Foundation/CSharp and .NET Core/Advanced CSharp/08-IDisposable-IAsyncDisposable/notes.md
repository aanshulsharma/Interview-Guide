# 🧹 Topic 08: IDisposable & IAsyncDisposable (Quick Revision)

> "Memory GC sambhalega, resources aap sambhalo."

## 1. Managed vs Unmanaged
- **Managed memory**: heap ke C# objects. GC track + free karta hai (non-deterministic).
- **Unmanaged resources**: file handles, sockets, DB connections, OS handles (mutex, process), native memory (`Marshal.AllocHGlobal`, `NativeMemory.Alloc`). GC ko inki scarcity ka pata nahi.
- GC kaafi kyun nahi: (1) memory pressure pe chalta hai, kaam khatam hone pe nahi, (2) chhota object = bhaari resource, GC ko fark nahi padta, (3) finalizer late + unordered, aur .NET Core/5+ mein process exit pe finalizers nahi chalte.

## 2. IDisposable contract
- `void Dispose()`: deterministic release.
- **Idempotent** (2nd call no-op), **no-throw**, dispose ke baad use = `ObjectDisposedException` (`ObjectDisposedException.ThrowIf(_disposed, this)`, .NET 7+).
- Disposable fields own karte ho to class bhi IDisposable (CA1001) aur fields dispose karo (CA2213).
- Dispose memory free NAHI karta; object ki memory GC hi lega.

## 3. using statement / declaration
```csharp
using (var fs = new FileStream(p, FileMode.Create)) { ... }   // block end pe Dispose
using var fs = new FileStream(p, FileMode.Create);           // C# 8: scope end pe Dispose
```
Lowered:
```csharp
var fs = new FileStream(...);          // try ke BAHAR
try { ... }
finally { if (fs != null) ((IDisposable)fs).Dispose(); }
```
- Exception / return / break: Dispose hamesha.
- Null resource: koi crash nahi (null check).
- Multiple declarations: **reverse order** (nested try/finally).
- Struct: no null check, no boxing. Using variable readonly.

## 4. Full Dispose pattern (unsealed / raw handle owner)
```csharp
public void Dispose() { Dispose(true); GC.SuppressFinalize(this); }
protected virtual void Dispose(bool disposing)
{
    if (_disposed) return;
    if (disposing) { /* managed disposables */ }
    /* unmanaged free */
    _disposed = true;
}
~MyType() => Dispose(false);   // SIRF jab raw IntPtr directly own karo
```
| Piece | Kyun |
|---|---|
| `disposing = true` | User ne bulaya, managed fields dispose safe |
| `disposing = false` | Finalizer thread, sirf unmanaged; managed objects chhoo mat |
| `GC.SuppressFinalize` | Queue se hatao, ek GC mein collect (CA1816) |
| `protected virtual` | Derived override + `base.Dispose(disposing)` (CA2215) |

- **Sealed + sirf managed fields** → simple `Dispose()` with flag. No finalizer, no `Dispose(bool)`.
- **Raw handle** → `SafeHandle` subclass (`ReleaseHandle`). Critical finalizer, P/Invoke ref-counting, exactly-once release.

## 5. IAsyncDisposable
```csharp
public async ValueTask DisposeAsync()
{
    await DisposeAsyncCore().ConfigureAwait(false);
    Dispose(disposing: false);
    GC.SuppressFinalize(this);
}
protected virtual async ValueTask DisposeAsyncCore() { /* await _writer.DisposeAsync() */ }
```
- Cleanup mein I/O (flush, network close) ho to async.
- Dono interfaces implement karo agar sync consumers ho sakte hain.
- `await using (stream.ConfigureAwait(false)) { ... }` (variable alag rakho, warna type `ConfiguredAsyncDisposable`).
- `await using` ke liye IAsyncDisposable chahiye (CS8410); IAsyncDisposable-only pe plain `using` = CS8418.

## 6. Ownership rules
- Jisne banaya wahi dispose kare. Injected / parameter wala = aapka nahi.
- `StreamReader/StreamWriter/GZipStream` inner stream dispose karte hain → `leaveOpen: true`.
- Disposable return karna = ownership transfer, method mein `using` mat lagao.
- `HttpClient(handler, disposeHandler: false)`.

## 7. DI container disposal (ASP.NET Core)
| Lifetime | Kaun | Kab |
|---|---|---|
| Scoped | Request scope | Request end (async dispose) |
| Transient (scope se) | Scope | Scope end |
| Transient (root se) | Root | App shutdown → **LEAK** |
| Singleton (container-created) | Root | App shutdown |
| `AddSingleton(new X())` | Koi nahi | Aapki zimmedaari |
- Scope reverse order of creation mein dispose karta hai.
- Background work: `await using var scope = scopeFactory.CreateAsyncScope();` (.NET 6+).
- IAsyncDisposable-only service + sync scope dispose = `InvalidOperationException`.
- Injected services kabhi manually dispose mat karo.

## 8. Production specifics
- **HttpClient**: per-request new + dispose = TIME_WAIT sockets = port exhaustion. Fix: `IHttpClientFactory` / typed client, ya static client + `SocketsHttpHandler { PooledConnectionLifetime = 2 min }` (stale DNS bhi fix).
- **DbContext**: scoped. `AddDbContextPool` (EF Core 6+ default size 1024) = dispose pe reset + reuse. Background/Blazor: `IDbContextFactory` + khud `await using`.
- **SqlConnection**: Dispose = Close = pool ko return. Default Max Pool Size 100. Leak symptom: "Timeout expired... obtaining a connection from the pool".
- **CancellationTokenSource**: linked / CancelAfter wale hamesha dispose.
- **Timer / PeriodicTimer**: dispose callbacks rokta hai.
- **StreamWriter**: dispose/flush nahi = last data lost.
- **Events**: `Dispose` mein `-=` (warna memory leak).
- **Async streams**: `await foreach` end/break pe `DisposeAsync` → iterator ke `finally`/`await using` chalte hain.

## 9. Finalizer cost (Topic 07 link)
Allocation pe finalization queue → unreachable pe f-reachable queue (resurrect) → next gen mein promote → single finalizer thread → agle GC mein free. `SuppressFinalize` ye sab bachata hai.

## 10. Memory leak vs Resource leak
| | Memory leak | Resource leak |
|---|---|---|
| Kya | Objects reachable reh gaye | Handle/socket/connection release nahi |
| Cause | Static list, events, root transient, cache | Missing using/Dispose |
| Symptom | Gen2/heap growth, OOM | Handle count, TIME_WAIT, pool timeout, file lock |
| Tools | dotnet-counters, dotnet-gcdump, gcroot | netstat, Process Explorer, sys.dm_exec_sessions |

## 11. Structs & ref struct
- `ref struct` + `public void Dispose()` → `using` kaam karta hai (C# 8 pattern-based). C# 13 se ref struct interfaces implement kar sakta hai (boxing nahi).
- Normal struct IDisposable: copies ka khatra (double free / double return).

## 12. Analyzers
CA2000 (local dispose nahi), CA1816 (SuppressFinalize), CA2213 (disposable field), CA1001 (class IDisposable nahi), CA1063 (pattern galat), CA2215 (base.Dispose nahi). Extra: IDisposableAnalyzers (IDISP).

## 🧪 Puzzle takeaways
1. Exception in `using`: `Andar → Dispose → Catch` (finally pehle, catch baad).
2. Double Dispose: C# nahi rokta; class ko `_disposed` flag se idempotent banao.
3. `using (null)`: koi exception nahi, body chalti hai.
4. `using var ms ...; return ms;` → caller ko disposed stream → `ObjectDisposedException`.
5. Per-call HttpClient under load: shuru mein OK, phir `SocketException` (TIME_WAIT).
6. `await using` order: block wala apne `}` pe; declarations scope end pe **reverse** (B phir A).

## 🎤 One-liners
- "Dispose deterministic hai, finalizer safety net."
- "Finalizer sirf raw handle pe, aur wahan bhi SafeHandle."
- "Container ne banaya, container dispose karega."
- "HttpClient reuse karo, dispose mat karo per request."
- "Pool size badhana symptom chhupata hai, leak dhoondho."
