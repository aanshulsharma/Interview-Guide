# 04 - Value vs Reference Types: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Lesson](./index.html) · [◀ 03 Abstract vs Interface](../03-Abstract-Class-vs-Interface/index.html) · [05 Boxing/Unboxing ▶](../05-Boxing-Unboxing/index.html)

Ek line mein: **Value type = photocopy (data khud), Reference type = Google Docs link (address).**

| | Value type | Reference type |
|---|---|---|
| Examples | `int`, `double`, `bool`, `char`, `decimal`, `struct`, `enum`, `DateTime`, `Guid`, `record struct` | `class`, `string`, arrays, `delegate`, `object`, `interface`, `record` |
| Variable mein kya hai | Asli data | Heap object ka reference |
| `b = a` ke baad | Do independent copies | Dono same object ko point karte hain |
| Default | 0 / false (null nahi) | `null` |
| Base | `System.ValueType` | `System.Object` |

## Ye zaroor yaad rakho
- Asli fark **copy semantics** hai. Stack/heap ek implementation detail hai.
- Value type **wahin rehta hai jahan uska container hai**: local → usually stack; class field, array element, captured lambda variable, async local, boxed value → **heap**. Sirf `ref struct` (`Span<T>`) stack-only guaranteed.
- `int[]` bhi reference type hai.
- `string` reference type hai, lekin **immutable** + `==` overloaded (content compare). `+=` naya object banata hai. Loop mein `StringBuilder`.
- `int?` = `Nullable<int>` (asli struct, `HasValue`/`Value`). `string?` = sirf compiler annotation.
- Default pass **by value**. Reference type ke case mein **reference ki copy**: mutation caller ko dikhegi, reassignment nahi.
- `ref` = read + write alias (pehle assign zaroori). `out` = method ko assign karna compulsory (TryParse). `in` = read-only alias (bade `readonly struct` ke liye).
- `==` compile-time type pe resolve (static), `Equals` runtime type pe (virtual). `object` mein rakhi string pe `==` reference compare karega.
- Custom struct pe `==` compile nahi hota jab tak overload na karo; `IEquatable<T>` implement karo ya `record struct` lo.
- `List<MyStruct>` mein `list[0].X = 5` → CS1612 (indexer copy deta hai).

## 🔬 Deep dive points (senior level)
- **Stack frame** = params (copies) + locals + return address. Call = push, return = pop (free, no GC). Har thread ka apna stack (~1 MB), heap shared. Deep recursion → `StackOverflowException` (catch nahi hoti). Local ka `ref` return → CS8168.
- **Kahan rehta hai**: struct field class ke andar → heap pe inline; array elements → heap contiguous; lambda captured local → closure class (heap); async locals jo await ke paar → state machine (Release mein struct, pehle incomplete await pe box); iterator locals → heap; static → static storage.
- Arrays reference type: `b = a; b[0] = 99` → `a[0]` bhi 99. Reference-type arrays covariant (`object[] o = new string[2]` → runtime `ArrayTypeMismatchException`), value-type arrays nahi.
- **Parameter table**: value/by value ❌ | value/ref ✅ | reference/by value: mutation ✅, reassign ❌ | reference/ref: dono ✅.
- `in` (temp allowed, modifier optional) vs `ref readonly` (C# 12, variable expected, warning otherwise).
- **ref locals/returns**: `ref int s = ref FindSeat(arr, id); s = 0;` array element seedha badla. `CollectionsMarshal.AsSpan(list)` se List ke structs in-place.
- **ref struct / Span<T>**: stack-only; class field nahi (CS8345), box nahi, lambda capture nahi, await ke paar nahi. C# 13: `allows ref struct`, interfaces implement. Field/async ke liye `Memory<T>`. `stackalloc` sirf chhota (≤ ~1 KB), warna `ArrayPool`.
- **Equality**: class = reference; record = generated value (EqualityContract + fields, shallow); struct `==` = CS0019, `Equals` slow; record struct = fast generated (positional mutable → `readonly record struct`). `Equals` + `GetHashCode` + `==`/`!=` saath override. `ReferenceEquals` value types pe hamesha False. Null check: `is null`.
- **Interning**: literals + compile-time constants interned; runtime strings nahi. `string.Intern` / `IsInterned`. Interned strings process tak zinda → user input intern mat karo.
- **StringBuilder**: loop mein (`+=` = O(n²) copy). 2-4 pieces → `+`/`$""`. Collection → `string.Join`. Hot path → `string.Create`.
- **Defaults**: enum = 0 (member na ho tab bhi), `default(S)` aur `new S[n]` struct ctor (C# 10) bypass. Locals ko assign karna zaroori (CS0165).
- **`int?` vs `string?`**: runtime struct vs compile-time annotation (C# 8). Warnings CS8602, CS8618; `required` (C# 11); `!` sirf warning chup karata hai; `[NotNullWhen(true)]`. Public API pe `ArgumentNullException.ThrowIfNull`.
- **ValueTuple vs Tuple**: mutable struct fields + compile-time names + `==` (C# 7.3) vs immutable class `Item1`. Public API/JSON ke liye record.
- **Sizes**: bool/byte 1, char 2, int 4, long/double/DateTime 8, decimal/Guid 16, reference 8 (64-bit). Heap object overhead = 8B header + 8B MethodTable ptr, min 24 bytes. `PointS[1000]` ≈ 8 KB / 1 object vs `PointC[1000]` ≈ 32 KB / 1001 objects. `Unsafe.SizeOf<T>()`, `GC.GetAllocatedBytesForCurrentThread()`.
- **GC**: stack pop = no GC; heap = mark from roots → sweep → compact; Gen0/1/2; **LOH ≥ 85,000 bytes**, Gen2 ke saath, default compact nahi. Unmanaged resources → `IDisposable`/`using`.
- **Immutability**: lock-free safe reads (string, DateTime, records, FrozenDictionary). `readonly struct` = no defensive copies.
- **Perf**: chhota immutable data → `readonly record struct`; bada struct → `in`; boxing avoid (generics); `ArrayPool`, `Span`; BenchmarkDotNet `[MemoryDiagnoser]` se pehle naapo.

## 🧪 Tricky outputs yaad rakho
- `Change(Box b) { b.V = 10; b = new Box{V=20}; b.V = 30; }` → caller 10. `ref` ke saath → 30.
- `foreach (var p in listOfStructs) p.X = 5;` → CS1654; `p.Inc()` compile hota hai par copy pe chalta hai.
- `arr[0].X = 7` (struct array) ✅ in-place; `list[0].X = 7` → CS1612.
- `object a = 5, b = 5; a == b` → False, `a.Equals(b)` → True. `"hel" + "lo"` interned (same ref), `part + "lo"` naya object.

## Real project yaad rakho
- Cache/singleton se mila object mutate kiya → sab users pe asar. Fix: immutable `record` + `with`.
- Strongly-typed IDs: `public readonly record struct OrderId(Guid Value);`

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (`b = a; b = 20;` vs `p2 = p1; p2.Name = ...`) → **E**dge (stack/heap nuance, string immutability).
