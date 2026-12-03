# 🧠 Topic 09: Memory Management (Quick Revision)

> Advanced C# · Topic 09 · "Allocate kam, leak zero, aur dump padhna aana chahiye"
> GC internals → Topic 07 · Dispose/finalizers → Topic 08

## 1. Memory model

| Area | Kya rehta hai | Kaun free karta hai |
|---|---|---|
| Stack (per thread, ~1 MB Windows) | locals, params, value-type locals, references | method return pe pop |
| SOH Gen0/1/2 | objects < 85,000 B | GC (compacting) |
| LOH | objects ≥ 85,000 B | GC, sirf Gen2 ke saath, default compact nahi |
| POH (.NET 5+) | `GC.AllocateArray<T>(n, pinned: true)` | GC, kabhi move nahi |
| Native | `NativeMemory.Alloc`, `Marshal.AllocHGlobal`, native libs, stacks, JIT | tum khud / `SafeHandle` |

- Myth: "value type hamesha stack pe" ❌. Jahan declare hua wahin: local → stack, field → heap (inline), boxed → heap, captured/async → heap.
- **GC heap** = managed objects. **Private bytes** = GC heap + native + JIT + stacks. **Working set** = abhi RAM mein.
- GC heap ↑ + private ↑ = managed leak. Private ↑, GC heap flat = native leak.

## 2. Allocate less = main lever
- `new` sasta (pointer bump), lekin GC ka bill baad mein: more Gen0 GCs → promotion → Gen2 pauses.
- Tools: slice (Span), reuse (pools), pre-size (capacity), hidden allocs hatao (boxing, closures, LINQ, params, string concat).
- Pehle measure: allocation rate, % time in GC, BenchmarkDotNet `[MemoryDiagnoser]`.

## 3. Span / Memory / stackalloc

| | `Span<T>` | `Memory<T>` |
|---|---|---|
| Type | `ref struct` (stack-only) | normal `readonly struct` |
| Field / async / lambda | ❌ | ✅ |
| stackalloc / native | ✅ | ❌ (directly nahi) |
| Use | sync parsing/formatting | async I/O, stored buffers |

- Slice O(1), no copy. `string` → `ReadOnlySpan<char>`.
- Span rules: no class field, no boxing, no lambda capture, no await/yield crossing, no normal generic arg.
- C# 12: async mein Span local = CS4012. **C# 13**: local OK, await ke paar = CS4007. `allows ref struct` generics.
- API rule: sync → `ReadOnlySpan<T>`, async → `ReadOnlyMemory<T>`, ownership → `IMemoryOwner<T>`.
- stackalloc: constant + threshold (`len <= 256 ? stackalloc : ArrayPool.Rent`). User-size ya loop mein kabhi nahi (StackOverflow uncatchable → crash).

## 4. Pools
- `ArrayPool<T>.Shared.Rent(n)`: length **≥ n** (1000 → 1024), dirty data, Return **once** in `finally`, `clearArray: true` for secrets, **never use after return**. Return bhoole = leak nahi, bas pooling ka faida gaya.
- `MemoryPool<T>.Shared.Rent()` → `IMemoryOwner<T>` (Dispose = wapas).
- `RecyclableMemoryStream` (Microsoft.IO): MemoryStream ki doubling/LOH/ToArray copy problem ka fix. Manager singleton.
- `ObjectPool<T>` (Microsoft.Extensions.ObjectPool): `CreateStringBuilderPool()`, Get/Return. Sasta chhota object pool mat karo; state reset zaroori.

## 5. Strings
- Immutable: har change = nayi string. Loop mein `+=` = O(n²) copy → `StringBuilder(capacity)`.
- Fixed `a + b + c` theek (ek `string.Concat`).
- `string.Create(len, state, static (span, s) => ...)` = direct final memory mein likho.
- C# 10 interpolated handlers: no boxing. `span.TryWrite($"...", out n)` (.NET 6+). `"..."u8` (C# 11) = zero-alloc UTF-8 bytes.
- `string.Intern` = process lifetime tak; user input kabhi intern mat karo.
- Allocation-free swaps: `AsSpan` vs `Substring`, `Equals(..., OrdinalIgnoreCase)` vs `ToUpper()==`, `int.Parse(span)`.

## 6. struct vs class, boxing
- struct: chhota (~16 B), immutable, short-lived; `readonly struct`.
- Defensive copy: readonly field / `in` param pe **non-readonly** struct ka method call → hidden copy.
- `in` sirf bade structs ke liye. C# 12: `ref readonly` params.
- Boxing: object/interface cast, `ArrayList`, `IEnumerable<T>` ke through List enumerate, struct key bina `IEquatable<T>`.

## 7. Hidden allocations & collections
- Closure = display class + delegate. `static` lambda (C# 9) capture rokta hai. Shared closure bade objects ko zinda rakh sakta hai.
- `params object[]` har call pe array; C# 13 `params ReadOnlySpan<T>`.
- List capacity 0 → 4 → 8 → 16... har grow = naya array + copy. `new List<T>(count)`, `EnsureCapacity`, `TrimExcess`.

## 8. Managed leaks (table)

| Leak | Fix |
|---|---|
| Static Dictionary/cache bina eviction | `IMemoryCache` + `SizeLimit` + expiration |
| Event handler unsubscribe nahi | `-=` in Dispose, weak events |
| Timer dispose nahi | `Dispose()`, `PeriodicTimer` + CancellationToken |
| Captured closures stored | sirf zaroori value capture, static lambda |
| IMemoryCache unbounded | `SizeLimit` + `Size` + absolute expiration |
| `new HttpClient()` per request | `IHttpClientFactory` / static client + `PooledConnectionLifetime` |
| Singleton holding scoped (captive) | `IServiceScopeFactory`, `ValidateScopes` |
| Unbounded Channel/queue | `Channel.CreateBounded` + `BoundedChannelFullMode.Wait` |

## 9. IMemoryCache
- Default unbounded. `SizeLimit` set → har entry ka `Size` **mandatory** (warna `InvalidOperationException`).
- Alag `MemoryCache` instance banao (shared `AddMemoryCache()` pe SizeLimit mat lagao).
- Sliding akela = hot entry kabhi expire nahi → absolute ke saath combine. Expiration cleanup lazy hai.
- Multi-pod: Redis / `HybridCache`.

## 10. unsafe & native
- `fixed` = temporary pin; long pin → POH. `NativeMemory.Alloc/Free` (.NET 6), `Marshal.AllocHGlobal/FreeHGlobal`.
- Bada native alloc → `GC.AddMemoryPressure` / `RemoveMemoryPressure`. Handles → `SafeHandle`.

## 11. Diagnose workflow
1. `dotnet-counters monitor -p PID --counters System.Runtime` → GC heap size, working set, alloc rate, % time in GC.
2. Managed ya native? (GC heap saath badh raha hai?)
3. `dotnet-gcdump collect` ×2 (15-30 min gap) → VS/PerfView mein diff.
4. `dotnet-dump collect` → `analyze` → `dumpheap -stat`, `dumpheap -mt`, `gcroot <addr>`, `eeheap -gc`.
5. Fix → counters se verify → alert lagao.
- Aur: VS Memory Usage snapshots diff, PerfView (allocation stacks), dotnet-trace, App Insights / App Service memory dump.
- ⚠️ Dumps mein secrets/PII hote hain.

## 12. Production story (sunane layak)
Catalog API (AKS, 1 GiB) → memory steadily ↑, ~2 din mein OOMKilled → counters: GC heap + private bytes saath ↑ → 2 gcdumps diff: `ProductDto`, `String` badh rahe → `gcroot` → `static ConcurrentDictionary` cache (keys sku:region:currency explode) → fix: bounded `IMemoryCache` (SizeLimit, Size=1, absolute 15 min + sliding 5 min) → sawtooth, ~350 MB stable → alert at 80%.

## 13. Containers / AKS
- .NET cgroup-aware; GC heap hard limit default = max(20 MB, 75% of container limit).
- `DOTNET_GCHeapHardLimitPercent` = **hex** (`0x46` = 70%).
- OOMKilled = kernel kill, exit **137**, no .NET exception. GC hard limit hit = `OutOfMemoryException`.
- Server GC = more heaps; .NET 9 DATAS default on (Server GC). Limit hamesha set karo.

## 🧪 Puzzle takeaways
| Puzzle | Jawab | Lesson |
|---|---|---|
| Substring vs AsSpan bytes | `True 0` | Substring allocate (~32 B), AsSpan zero |
| Span local + await | Compile error (CS4012 ≤ C# 12, CS4007 C# 13) | Span await ke paar nahi; Memory/sync helper |
| Rent(1000), Rent(1025), Rent(0) | typically `1024 2048 0` | length ≥ requested, actual length track karo |
| Static event + 3 Screens + GC | sirf `Done` | Event delegate subscriber ko root karta hai |
| `s += "a"` ×5 from `""` | 4 nayi strings | Concat empty pe dusra operand lauta deta hai; loop = O(n²) |
| List 5 Adds | `5 8` | 0 → 4 → 8 growth, capacity pehle do |

## ⚡ 60-second
Stack/SOH/LOH(85K)/POH/Native · GC heap vs private vs working set · allocate less · Span = ref struct, Memory = async · stackalloc threshold · ArrayPool (≥, dirty, once, never after) · StringBuilder/string.Create/u8 · readonly struct, `in` for big · leaks = unwanted references, bound everything · counters → gcdump diff → gcroot · AKS 75% heap, 137 = OOMKilled.
