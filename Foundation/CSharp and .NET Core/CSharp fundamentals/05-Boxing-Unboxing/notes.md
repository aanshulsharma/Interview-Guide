# 05 - Boxing & Unboxing: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Lesson](./index.html) · [◀ 04 Value vs Reference](../04-Value-vs-Reference-Types/index.html) · [06 Generics & Collections ▶](../06-Generics-Collections/index.html)

Ek line mein: **Boxing = value type ko `object`/interface mein daalna → heap pe naya box + copy. Unboxing = explicit cast se exact type mein wapas copy.**

```csharp
int x = 42;
object o = x;        // boxing (implicit)
int y = (int)o;      // unboxing (explicit)
long z = (long)o;    // InvalidCastException (box mein Int32 hai)
long ok = (int)o;    // pehle exact type, phir widening
if (o is int v) { }  // safest
```

## Unboxing rules
- Exact type ya uska `Nullable<T>` hi chalega. Galat type → `InvalidCastException`.
- `null` ko `(int)` → `NullReferenceException`; `(int?)` → `null`.
- `int?` null ho to box nahi banta (`null` reference); value ho to `Int32` box hota hai.
- Exception: CLR enum ↔ underlying type unboxing allow karta hai.

## Hidden boxing kahan hoti hai
| Jagah | Boxing? |
|---|---|
| `ArrayList`, `Hashtable` (non-generic) | 📦 Haan |
| `object` / `params object[]` params (`string.Format`, `Console.WriteLine("{0}", x)`, `ILogger.LogInformation`) | 📦 Haan |
| Struct → interface (`IComparable c = 5;`) | 📦 Haan |
| Struct pe `GetType()`, ya non-overridden `ToString/Equals/GetHashCode` | 📦 Haan |
| `Dictionary<string, object>`, `HttpContext.Items`, `DataRow` | 📦 Haan |
| `Enum.HasFlag` | .NET Framework 📦, .NET Core 2.1+ ✅ |
| `$"..."` (C# 10+ handler), `Console.WriteLine(int)`, `List<int>`, generic `T` | ✅ Nahi |

## Performance
- Boxed `int` ~24 bytes (64-bit) vs 4 bytes. 10 lakh ints: `List<int>` ~4 MB, `ArrayList` ~32 MB.
- Chain yaad rakho: **allocation → GC pressure → latency**, plus cache misses aur unboxing type check.
- Measure: BenchmarkDotNet `[MemoryDiagnoser]`, `dotnet-counters`, `dotnet-trace`, IL mein `box` opcode (SharpLab/ILSpy).

## Kaise bachein
1. Generics (`List<T>`, generic methods, `where T : IComparable<T>` constraints).
2. Specific overloads (`int`, `long`, `double`).
3. Structs pe `IEquatable<T>` / `record struct`.
4. `Span<T>` / `stackalloc` allocation-free code (`ref struct` kabhi box nahi hota).
5. Logging hot path mein `[LoggerMessage]` source generator.

## 🔬 Deep dive (senior level)

### IL opcodes
| Opcode | Kaam | Allocation |
|---|---|---|
| `box T` | heap pe object + value copy, reference push | 📦 Haan |
| `unbox T` | type check + boxed value ka **address** (managed pointer), copy nahi | Nahi |
| `unbox.any T` | value type: `unbox` + `ldobj` (copy); reference type: `castclass` jaisa | Nahi |
- C# cast normally `unbox.any` emit karta hai. `((Point)o).X` jaise field access pe `unbox` + `ldfld`.
- Generic IL mein `box !!T` dikhe to bhi JIT value types ke liye `box+brtrue` / `box+isinst+unbox.any` patterns hata deta hai. Final proof = measurement.

### Boxed object layout (64-bit)
- Object header (8, negative offset: lock/hash/GC bits) + MethodTable ptr (8, reference yahan point karta hai) + value + padding. Min **24 bytes**.
- `byte`/`int`/`long` box = 24 B, `decimal`/`Guid` box = 32 B.
- `lock(x)` value type pe CS0185; `lock((object)x)` bekaar (har baar naya box).

### Generics & constrained calls
- Struct → interface variable/param = box. `where T : IComparable<T>` generic call = `constrained. !!T callvirt` → no box.
- JIT har value type `T` ke liye specialized code banata hai; reference types shared `__Canon` code.
- Generic math (`where T : INumber<T>`, static abstract members) bhi boxing-free.

### Struct ke object methods
- `GetType()` struct pe **hamesha** box (non-virtual). Generic mein `typeof(T)` use karo.
- `ToString`/`GetHashCode` override nahi → box + slow `ValueType` impl. `Equals(object)` ka argument hamesha box.
- `Dictionary`/`HashSet`/`Contains`/`Distinct` → `EqualityComparer<T>.Default`. Struct pe `IEquatable<T>` nahi → `ObjectEqualityComparer` → har lookup boxing. Fix: `readonly record struct` ya `IEquatable<T>` + `HashCode.Combine`.

### Enum
- `HasFlag`: .NET Framework box, .NET Core 2.1+ JIT intrinsic. Hot path mein `(p & Perm.Read) != 0`.
- Enum in object APIs (`string.Format`, `Dictionary<string, object>`) = box. `Enum.GetValues<T>()`, `Enum.Parse<T>()` generic use karo.

### Nullable<T>
- null → **null reference** (koi box nahi). Value → boxed **T** (`GetType()` = `System.Int32`).
- Unbox: boxed T → `T` ya `T?`. null → `T?` = null, `T` = NRE.
- Null `int?` pe `n.GetType()` → **NRE** (box null hai). `n.HasValue` safe.

### Safe unboxing
- `o as int` → **CS0077** compile error. `o as int?` chalta hai.
- `o is int i`, `switch` patterns best. Pattern bhi exact type follow karta hai: boxed `long` `is int` → false.
- `((P)list[0]).X = 5` → **CS0445** (unboxing result modify nahi ho sakta).

### Hidden boxing (modern APIs)
- `$"..."` C# 10+ → `DefaultInterpolatedStringHandler.AppendFormatted<T>` (no box). Runtime format: .NET 8 `CompositeFormat` + generic `string.Format`.
- `params object[]` = box + array. C# 13 `params ReadOnlySpan<object?>` array bachata hai, box nahi.
- ILogger `params object?[]` → `[LoggerMessage]` source generator.
- LINQ `Cast<object>()`, non-generic `IEnumerable` + `Cast<int>()`.
- `IEnumerable<T>` variable pe foreach → struct enumerator **box** hota hai.
- `dynamic` = runtime `object` → har value/result box + DLR cost.

### Detect & decide
- SharpLab/ILSpy (IL `box`), Rider/ReSharper Heap Allocations Viewer, BenchmarkDotNet `[MemoryDiagnoser]`, `dotnet-counters`, `dotnet-trace`/VS allocation profiler, `GC.GetAllocatedBytesForCurrentThread()` unit test guard.
- Cold path (startup, config, admin, exceptions, framework boundaries) → boxing OK. Hot path (loops, high-RPS, logging, big dictionaries) → fix.
- .NET 9+ JIT escape analysis kuch non-escaping boxes stack pe rakh sakta hai, rely mat karo.

## Gotchas
- `object a = 5, b = 5; a == b` → **false** (do alag boxes).
- Struct ko interface variable mein daal ke mutate kiya → sirf box badla, original nahi. Isliye structs immutable rakho.
- Pehle measure karo, phir optimize. Cold path ki ek-do boxing chinta ki baat nahi.
- `object a = 5, b = 5; a.Equals(b)` → **true**; `object c = a; a == c` → **true** (same box).
- `((ICounter)c).Inc()` temporary box badhata hai, `c` waisa hi rehta hai.
- Ek hi value do baar box = do alag objects (CLR koi box cache nahi rakhta).
