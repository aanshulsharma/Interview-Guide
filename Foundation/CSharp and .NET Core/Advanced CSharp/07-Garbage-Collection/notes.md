# ♻️ Topic 07: Garbage Collection (Quick Revision)

> Advanced C# · Hinglish revision sheet. Poora lesson: `index.html`

## 1. Core idea
- GC = CLR ka automatic memory manager. **Tracing** collector (ref-counting nahi), isliye cycles bhi collect.
- Rule: **reachable** = zinda, **unreachable** = kachra. "Unused but referenced" = leak (static list, events, bina expiry cache).
- Fayde: no manual free, no dangling pointer, no double free. Lekin **sirf managed memory**; file/socket/DB connection ke liye `IDisposable` (Topic 08).

## 2. Allocation
- **Bump pointer**: object pointer pe rakho, pointer += size. Per-thread allocation context, no lock, memory pre-zeroed.
- Allocation sasta, **GC mehenga**. Zyada allocate = zyada GC.

## 3. GC kab chalta hai
| Trigger | Result |
|---|---|
| Gen0 budget exceed (most common) | Gen0 GC |
| LOH budget exceed | Gen2 (full) GC |
| Low memory / container limit ke paas | Aggressive GC |
| `GC.Collect()` | Default full blocking compacting GC |

## 4. Roots
Stack locals/params (sirf **live**, JIT liveness), CPU registers, static fields, strong/pinned GC handles, f-reachable queue, pinned (`fixed`). Weak handles root nahi.

## 5. Phases
**Mark → Plan → Relocate → Compact / Sweep**
- Mark cost = **zinda** objects pe. Dead objects lagbhag free.
- Plan: compact vs sweep decide. Compact ke baad references update, bump pointer phir fast.
- Blocking GC = saare managed threads suspend.

## 6. Generations
| Gen | Kya | Frequency |
|---|---|---|
| Gen0 | Naye objects | Bahut frequent, sasta |
| Gen1 | Buffer (ek GC survive kiya) | Kam |
| Gen2 | Long-lived + LOH + POH | Rare, mehenga (full GC) |

- Generational hypothesis: zyada objects jaldi marte hain.
- **Mid-life crisis**: Gen2 tak pahunch ke marne wale objects = asli dushman.
- **Card table + write barrier**: old→young references track, taaki Gen0 GC poora Gen2 scan na kare.

## 7. LOH aur POH
- **LOH**: object total size **≥ 85,000 bytes** (header samet). `GC.GetGeneration` = **2**. Sirf Gen2 GC. Default **compact nahi** → fragmentation.
- One-time compact: `GCSettings.LargeObjectHeapCompactionMode = GCLargeObjectHeapCompactionMode.CompactOnce; GC.Collect();`
- Threshold sirf badha sakte ho (`System.GC.LOHThreshold`), kam nahi.
- **POH (.NET 5+)**: `GC.AllocateArray<T>(n, pinned: true)` – long-lived pinned buffers, SOH fragmentation nahi.

## 8. GC modes aur containers
| | Workstation | Server |
|---|---|---|
| Heaps | 1 | Har core ka 1 |
| GC threads | Triggering thread | Dedicated, parallel |
| Memory | Kam | Zyada |
| Default | Console/desktop | ASP.NET Core |

- Config: `<ServerGarbageCollector>true</ServerGarbageCollector>`, `DOTNET_gcServer=1`, `<ConcurrentGarbageCollection>` / `DOTNET_gcConcurrent`.
- **Background GC**: Gen2 ka kaam concurrently; Gen0/Gen1 blocking lekin chhote.
- **Containers**: memory limit → default heap hard limit = max(20 MB, 75%). `DOTNET_GCHeapHardLimit` (hex), `GCHeapHardLimitPercent`.
- **DATAS**: .NET 8 opt-in (`<GarbageCollectionAdaptationMode>1</GarbageCollectionAdaptationMode>`), **.NET 9 Server GC ke saath default ON**. Heaps/budget load ke hisaab se.

## 9. Latency, Collect, KeepAlive
- `GCSettings.LatencyMode`: Batch, Interactive, LowLatency (workstation, short), **SustainedLowLatency**, NoGCRegion (read-only).
- `GC.TryStartNoGCRegion(size)` … `GC.EndNoGCRegion()`.
- `GC.Collect()` mat bulao: full blocking pause + live objects promote + self-tuning kharab. Valid: tests/benchmarks, one-time startup phase, LOH CompactOnce.
- `GC.KeepAlive(obj)`: empty method; obj ko us line tak live rakhta hai (native handle, Timer). Better: `SafeHandle`.

## 10. Finalizers
- Allocation pe finalization queue mein register → unreachable pe **f-reachable queue** (root) → finalizer thread `Finalize()` → **agle GC** mein free.
- Cost: kam se kam **1 extra GC + promotion** (poora graph).
- Order guaranteed nahi; exception = process crash; .NET 5+ mein process exit pe nahi chalte.
- Resurrection: finalizer mein `this` ko root mein daalna (bug). `GC.ReRegisterForFinalize`.
- `Dispose()` mein `GC.SuppressFinalize(this)`.

## 11. Weak references
- `WeakReference<T>.TryGetTarget` – object ko zinda nahi rakhta. Short (default) vs long (`trackResurrection: true`).
- `ConditionalWeakTable<TKey,TValue>` – object ke saath data attach, key mare to value bhi.
- Normal caching ke liye `MemoryCache` (size limit + expiry) better.

## 12. GC vs IDisposable
| | GC | Dispose |
|---|---|---|
| Kya | Managed memory | Unmanaged resources |
| Kab | Non-deterministic | Deterministic (`using`) |
| Memory free? | Haan | Nahi |

## 13. Monitoring
- Code: `GC.CollectionCount(n)`, `GC.GetTotalMemory(false)`, `GC.GetTotalAllocatedBytes()`, `GC.GetAllocatedBytesForCurrentThread()`, `GC.GetGCMemoryInfo()` (HeapSizeBytes, FragmentedBytes, PauseTimePercentage, TotalAvailableMemoryBytes).
- `dotnet-counters monitor -p <pid> --counters System.Runtime`: gen-0/1/2-gc-count, **time-in-gc**, **alloc-rate**, gc-heap-size, loh-size (.NET 9+: `dotnet.gc.*` metric names).
- `dotnet-gcdump collect` (heap snapshot, diff), `dotnet-trace --profile gc-verbose`, PerfView GCStats (GC reasons: AllocSmall, AllocLarge, Induced, LowMemory), VS Diagnostic Tools.

## 14. GC pressure: causes → fix
| Cause | Fix |
|---|---|
| Hot loop allocations | Reuse, bahar allocate |
| LINQ hot path | for/foreach (benchmark) |
| String concat | StringBuilder / string.Create |
| Boxing | Generics |
| Bade arrays (LOH) | ArrayPool, streaming |
| Substrings | Span / ReadOnlySpan |
| Chhote temp classes | struct (soch ke) |
Detail: Topic 09 (Memory) aur 10 (Performance).

## 15. Production story (yaad rakho)
Report API, p99 200 ms → 2.5 s, time-in-gc 35%, Gen2 GC reason **AllocLarge**, gcdump mein MBs ke strings. Cause: `GetStringAsync` + `Deserialize(string)` + `Serialize` → LOH strings. Fix: `ResponseHeadersRead` + `ReadAsStreamAsync` + `JsonSerializer.DeserializeAsyncEnumerable`, `IAsyncEnumerable` response, `ArrayPool`. Result: time-in-gc ~3%, Gen2 120/min → 2-3/min.
Story format: **Symptom → Metric → Tool → Root cause → Fix → Number**.

## 16. Puzzle takeaways
1. Static field se pakda object → `GC.Collect` ke baad bhi `IsAlive = True`.
2. `obj = null; GC.Collect();` → WeakReference `IsAlive = False` (Release); Debug mein lifetime extend ho sakti hai.
3. Finalizer order **guaranteed nahi**; finalizer mein doosre managed objects mat chhuo.
4. `byte[84_000]` → Gen0, `byte[85_000]` / `int[21_250]` → **2** (LOH). Bytes count hote hain, elements nahi.
5. Release mein local `Timer` aakhri use ke baad collect ho sakta hai → ticks band. Fix: `GC.KeepAlive` / `using` / field.
6. Finalizer wala object: GC #1 ke baad long weak ref `True`, finalizer + GC #2 ke baad `False`.
