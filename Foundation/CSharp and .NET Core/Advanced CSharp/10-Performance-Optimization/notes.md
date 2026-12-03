# 🏎️ Topic 10: Performance Optimization (Quick Revision Notes)

> Golden rule: **Pehle naapo, phir sudhaaro.** Measure → bottleneck → ek fix → re-measure → regression guard.

## 1. Mindset
- **SLO** = measurable target, jaise "p95 < 300 ms at 500 RPS, errors < 0.1%".
- **Latency** = ek request ka time. **Throughput** = requests/sec. 100% utilization ke paas queueing se latency udti hai → ~70% pe headroom rakho.
- **p50 / p95 / p99** dekho, average nahi (99 × 10 ms + 1 × 5 s → avg 60 ms, misleading).
- **Knuth (1974):** "premature optimization is the root of all evil" ... *"Yet we should not pass up our opportunities in that critical 3%."* Bina data micro-tuning mat karo, lekin hot path aur obvious galtiyan (N+1, O(n²), sync-over-async) zaroor theek karo.
- **80/20 + Amdahl:** sabse bada tukda pehle. 5% wale part ko 10x tez karke total sirf ~4.5% ghatega.

## 2. Tools
| Tool | Kab |
|---|---|
| BenchmarkDotNet | Do implementations compare (Release!, `[MemoryDiagnoser]`, `[Params]`, `Baseline = true`) |
| dotnet-counters | Live: CPU, GC, alloc rate, ThreadPool queue, exceptions/sec |
| dotnet-trace | CPU sampling → PerfView / VS / speedscope |
| dotnet-gcdump / dotnet-dump | Heap, leaks, hung threads |
| Visual Studio Profiler | Local: CPU, allocations, DB tool |
| PerfView | Deep ETW: CPU stacks, GCStats, JIT |
| App Insights / OpenTelemetry | Production traces, dependency durations, p95 |

- **Stopwatch micro-benchmark galat kyun:** JIT first call, Debug unoptimized, single run noise, dead-code elimination, resolution. Stopwatch sirf coarse end-to-end timing ke liye.
- BenchmarkDotNet columns: Mean, Error, StdDev, Ratio, Gen0 (per 1000 ops), Allocated (per op).
- Order: APM trace → counters → trace/profiler → benchmark the fix.

## 3. CPU
- Algorithm > collection > repeated kaam hatao > allocations > JIT tricks.
- `HashSet`/`Dictionary` lookups, `FrozenDictionary`/`FrozenSet` (.NET 8) read-heavy, `SearchValues<T>` (.NET 8).
- Loop se bahar: Regex (`[GeneratedRegex]`), config binding, `ToList()`.
- Loop mein string → `StringBuilder`. Exceptions for flow nahi → `TryParse`/`TryGetValue` (.NET 9 EH 2-4x tez, phir bhi mehenga).
- Reflection/`Activator` hot path mein nahi → cached compiled delegates ya **source generators** (STJ, LoggerMessage, Regex, config binder).
- `sealed` → devirtualization + sasta type check (CA1852).
- **Tiered compilation** (Tier0 → Tier1), **OSR** (.NET 7), **Dynamic PGO default .NET 8**, **ReadyToRun** / **Native AOT** (startup), **SIMD** `Vector<T>` / `Vector512` (.NET 8). Runtime upgrade = sasta optimization.

## 4. Allocations (detail: Topic 09)
`Span<T>`, `stackalloc`, `ArrayPool<T>.Shared`, chhote `readonly struct`, `ValueTask`, static lambdas, collection capacity. Bother tab karo jab alloc rate / % time in GC high ho.

## 5. Async
- ❌ `.Result` / `.Wait()` / `GetAwaiter().GetResult()` → thread pool starvation.
- ❌ ASP.NET Core mein `Task.Run` (pool → pool hop).
- ✅ Independent I/O → `Task.WhenAll` (ek DbContext pe parallel nahi; bada fan-out throttle karo).
- ✅ `ValueTask` sirf hot, aksar-sync path pe; ek hi baar await.
- ✅ `ConfigureAwait(false)` libraries mein; ASP.NET Core app mein SynchronizationContext nahi.
- **Starvation symptoms:** latency high, CPU low, ThreadPool Queue Length up, thread count dheere badhe. Confirm: `dotnet-dump` stacks. Band-aid: `SetMinThreads`; fix: async all the way.

## 6. Data access
| Problem | Fix |
|---|---|
| N+1 | `Include` ya `Select` projection |
| Bade rows | DTO projection |
| Tracking overhead | `AsNoTracking` |
| Table scan | Composite/covering index |
| Deep offset paging | Keyset pagination |
| Bulk update | `ExecuteUpdateAsync` / `ExecuteDeleteAsync` (EF 7+) |
| Cartesian explosion | `AsSplitQuery` |
| Hot repeated query | `EF.CompileAsyncQuery`, `AddDbContextPool` |
| Ultra-hot reads | Dapper |
| Pool exhaustion | Open late, close early; async; pool size |

## 7. Caching
| Cache | Use |
|---|---|
| `IMemoryCache` | Single instance, size limit lagao |
| `IDistributedCache` (Redis) | Multi-instance shared |
| `HybridCache` (.NET 9, `Microsoft.Extensions.Caching.Hybrid`) | L1 + L2, stampede protection, tags |
| Output caching (.NET 7+) | Server pe poora response, `EvictByTagAsync` |
| Response caching | HTTP `Cache-Control` headers (browser/CDN) |

- Invalidation: TTL, explicit evict on write, tags, versioned keys, pub/sub.
- **Stampede:** expiry pe sab miss → DB pe toot pade. Ilaaj: coalescing (HybridCache), TTL jitter, stale-while-revalidate, pre-warm.
- `IMemoryCache.GetOrCreateAsync` stampede se nahi bachata.
- Per-user data ko shared output cache mein mat daalo (data leak).

## 8. HTTP / API
`IHttpClientFactory` (+ timeouts, `AddStandardResilienceHandler`), response compression (Brotli/Gzip; BREACH dhyan), STJ source generator, minimal APIs, pagination cap, rate limiting (.NET 7+), HTTP/2 multiplexing, HTTP/3 (QUIC), CancellationToken pass karo.

## 9. Logging
- `$"..."` interpolation: level off ho tab bhi string banti hai + structured fields khatam.
- Template: formatting bachti hai, lekin `object[]` + boxing.
- `[LoggerMessage]` source generator: fast, typed, IsEnabled built-in.
- Mehenga argument → `if (logger.IsEnabled(...))` guard (arguments call se pehle evaluate hote hain).
- Prod level Information/Warning, framework categories Warning, async sinks, sampling.

## 10. Startup + GC (detail: Topic 07)
- R2R, Native AOT + `CreateSlimBuilder`, trimming, startup pe blocking kaam nahi, readiness probe.
- Server GC (ASP.NET Core default), concurrent GC, **DATAS default .NET 9** with Server GC, `GCHeapHardLimit` for containers. GC tuning last step.

## 11. Load testing
- k6 (JS + thresholds `p(95)<300`), Azure Load Testing (managed, JMeter/Locust), JMeter, NBomber (C#).
- Padho: RPS vs p95 → **saturation knee**; pehla 100% resource = bottleneck; error rate ~0; staging prod jaisa; load generator khud bottleneck na ho.

## 12. Production story (STAR)
| Metric | Before | ① N+1 fix | ② Projection + NoTracking + index | ③ + Redis cache |
|---|---|---|---|---|
| p95 | 2.5 s | 950 ms | 420 ms | **180 ms** |
| p50 | 1.1 s | 380 ms | 160 ms | 6 ms |
| SQL / request | 51 | 1 | 1 | 0.15 avg |
| Alloc / request | 6.8 MB | 2.9 MB | 0.9 MB | 0.3 MB |
| DB CPU | 85% | 60% | 35% | 20% |
| Max RPS | 140 | 380 | 820 | 1,450 |

Insight: cache ke baad p95 **miss path** se decide hota hai (hit ratio ~85%), isliye miss path optimize karna zaroori tha.

## 13. Puzzle takeaways
1. Debug + Stopwatch + ek run → conclusion galat. Release + BenchmarkDotNet.
2. Lazy `IEnumerable`: `Any()` 1 item pull karta hai, `Count() > 0` saare (1,000,000).
3. `s += "x"` 20,000 baar → ~20,000 strings, ~20 crore chars copy, O(n²). StringBuilder.
4. `int.Parse` + catch with 50% invalid → 50,000 exceptions, TryParse 100x+ tez.
5. `ToList()` loop ke andar → query har iteration pe dobara (5,000 × 1,000 = 50 lakh predicate calls). HashSet bahar banao.
6. `LogDebug($"...{Expensive()}")` aur template dono mein `Expensive()` chalta hai jab Debug off; sirf `IsEnabled` guard bachata hai.
