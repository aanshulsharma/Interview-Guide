# 06 - Generics & Collections: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Shuruaat](./index.html) · [Generics](./01-generics.html) · [Collections](./02-collections.html)

## 🧬 Generics
- **Generics** = type parameter (`T`) ke saath code, asli type use karte waqt decide hota hai.
- Teen fayde: **Type safety** (compile-time error), **No boxing** (value types fast), **Reuse**.
- `ArrayList` → har `int` box hota hai + runtime `InvalidCastException`. `List<int>` → no boxing, compile-time check.
- Open type `List<T>` vs closed type `List<int>`. Object sirf closed type ka banta hai.
- C# generics **reified** hain: value types ke liye JIT alag specialized code, reference types shared code. Java mein type erasure.
- Generic class ke `static` fields har closed type ke liye **alag** hote hain.

| Constraint | Matlab |
|---|---|
| `where T : class` | Reference type |
| `where T : struct` | Non-nullable value type (`int?` nahi) |
| `where T : new()` | Public parameterless ctor, hamesha **last** |
| `where T : BaseEntity` | Base class ya derived |
| `where T : IComparable<T>` | Interface implement kare |
| `where T : notnull` | Non-nullable (violation = warning) |
| `where T : unmanaged` | Unmanaged value type (struct imply) |

- `default(T)` / `default`: ref → `null`, numeric → `0`, `bool` → `false`. Trap: 0 valid value bhi ho sakta hai → **Try pattern**.
- **Covariance `out T`**: `IEnumerable<string>` → `IEnumerable<object>` ✅ (T sirf output).
- **Contravariance `in T`**: `Action<object>` → `Action<string>` ✅ (T sirf input).
- Variance sirf **interfaces + delegates**, sirf **reference types**. `List<T>` invariant.
- Generic repository: `IRepository<T> where T : BaseEntity` + `AddScoped(typeof(IRepository<>), typeof(EfRepository<>))`. Trade-off: EF Core `DbContext` khud UoW + repository hai.

### 🔬 Generics deep dive (senior level)
- **JIT**: value type args → har ek ka alag specialized native code; reference type args → ek shared `List<__Canon>` code (MethodTable + statics phir bhi alag).
- **Static per closed type**: `Counter<int>.Count` ≠ `Counter<string>.Count`; static ctor har closed type pe ek baar → **generic static cache** (`static class Cache<T>`, jaise `EqualityComparer<T>.Default`).
- **Open vs closed**: `typeof(List<>)` (IsGenericTypeDefinition), `MakeGenericType`, `GetGenericTypeDefinition`, `MakeGenericMethod`. Constraints runtime pe check; NativeAOT mein dynamic code issue.
- **Type inference**: sirf arguments se; return type / constraints / `null` / constructors se nahi; partial nahi → `CS0411`.
- Generic **method** jab T sirf ek operation ka; generic **class** jab T object ki state ka.
- **Constraints extra**: `class?`, `notnull`, `unmanaged`, `struct, Enum`, `Delegate`, `default` (overrides), `allows ref struct` (C# 13, last). Order: primary → interfaces → `new()` → `allows ref struct`.
- **`T?`**: `struct` ke saath `Nullable<T>`; unconstrained = "maybe default" (T=int → `int` hi).
- **Generic math** (C# 11): `where T : INumber<T>`, `T.Zero`, `T.CreateChecked(x)`; static abstract members se static factory bhi.
- **Variance rules**: sirf interfaces/delegates, sirf reference types, `out T` out-parameter mein bhi nahi. Array covariance → `ArrayTypeMismatchException`.
- **Puzzles**: generic `==` with `class` = reference equality; non-generic overload tie pe jeetta hai.

## 📦 Collections

| Collection | Lookup / Contains | Add | Kab use karein |
|---|---|---|---|
| `T[]` | O(1) index, O(n) search | fixed | Size fixed, hot path |
| `List<T>` | O(1) index, O(n) Contains | O(1) amortized | Default choice |
| `Dictionary<K,V>` | O(1) avg | O(1) avg | Key se lookup |
| `HashSet<T>` | O(1) avg | O(1) avg | Unique + fast "hai ya nahi" |
| `SortedDictionary<K,V>` | O(log n) | O(log n) | Sorted keys |
| `Queue<T>` / `Stack<T>` | O(n) | O(1) | FIFO / LIFO |
| `LinkedList<T>` | O(n) | O(1) node pe | Beech mein bahut insert/remove |
| `ConcurrentDictionary<K,V>` | O(1) avg | O(1) avg | Multi-thread |
| `ImmutableList<T>` | O(log n) | O(log n), naya list | Snapshot, thread share |

## Ye zaroor yaad rakho
- List capacity: **0 → 4 → 8 → 16...** (double). Size pata ho to `new List<T>(capacity)`.
- Dictionary = buckets + `GetHashCode()` % size + `Equals()`; collisions = chaining; resize = rehash (prime size).
- Custom key: `Equals` + `GetHashCode` dono override (ya `record`), key ko mutate mat karo.
- `TryGetValue` use karo, `dict[key]` missing key pe `KeyNotFoundException`.
- foreach mein `List` modify → `InvalidOperationException`. Fix: `RemoveAll`, ulta `for`, `ToList()` copy.
- Loop mein `List.Contains` = chupa O(n²). Pehle `ToHashSet()`.
- `ReadOnlyCollection` = **view** (asli list badle to dikhega). `ImmutableList` = **snapshot** (kabhi nahi badalti).
- Hierarchy: `IEnumerable<T>` → `ICollection<T>` → `IList<T>`; read-only: `IReadOnlyCollection<T>` → `IReadOnlyList<T>`.
- **Accept general, return specific**: parameter `IEnumerable<T>`, return `IReadOnlyList<T>`.
- `GetOrAdd` ka factory do baar chal sakta hai → mehnga kaam ho to `Lazy<T>`.
- .NET 8+: `FrozenDictionary` (read-heavy lookup), .NET 6+: `PriorityQueue<T,P>`.

### 🔬 Collections deep dive (senior level)
- **Dictionary layout**: `int[] buckets` + `Entry[] entries` (hashCode, next, key, value). Lookup: bucket → chain → stored hashCode compare → `Equals`. Resize jab `count == entries.Length` → agla prime (3 → 7 → 17 → 37) + rehash. Remove → free list.
- `string.GetHashCode()` per-process **randomized** → hash kabhi persist mat karo.
- Custom key: `record struct` ya `IEquatable<T>` + `HashCode.Combine`, get-only props. Case-insensitive: `StringComparer.OrdinalIgnoreCase` (ToLower nahi).
- HashSet: `UnionWith`, `IntersectWith`, `ExceptWith`, `SymmetricExceptWith` (in-place), `SetEquals`, `IsSubsetOf`, `Overlaps`.
- **SortedList** (2 sorted arrays, kam memory, O(n) insert, index access) vs **SortedDictionary** (red-black tree, O(log n)) vs **SortedSet** (unique, `Min/Max`, `GetViewBetween`).
- **PriorityQueue**: 4-ary min-heap, O(log n), same priority ka order unstable; max-heap = reversed comparer; top-K = size-K heap O(n log k).
- **Frozen** (fastest reads, create mehnga) vs **Immutable** (snapshots, structural sharing, slower reads) vs **ReadOnly** (wrapper/view).
- **Concurrent**: Queue/Stack lock-free, Bag thread-local (unordered), BlockingCollection (sync, legacy), **Channel<T>** (async, bounded backpressure). Check-then-act race → `GetOrAdd`/`AddOrUpdate`/`TryAdd`. `ConcurrentDictionary.Count` saare locks leta hai.
- Normal collections: sirf concurrent **reads** safe; ek writer = lock.
- API: parameter `IEnumerable<T>`/`IReadOnlyCollection<T>`, return `IReadOnlyList<T>` (+ `AsReadOnly()` taaki cast se modify na ho). Null nahi, empty `[]` return karo.
- **yield**: compiler state machine, body pehle `MoveNext()` pe chalti hai → argument validation deferred (wrapper + local function). foreach = `GetEnumerator/MoveNext/Current/Dispose`; `List<T>.Enumerator` struct (no alloc), interface se box.
- `_version` counter → "Collection was modified". Dictionary `Remove` enumeration mein OK (.NET Core 3+), `Add` nahi.
- List: `TrimExcess` sirf jab Count < 90% capacity; `EnsureCapacity`; `CollectionsMarshal.AsSpan`. >85KB array → LOH.
- `Span<T>` (ref struct, zero-copy, stackalloc) / `Memory<T>` (async/fields) / `ArrayPool<T>.Shared.Rent` (bada array mil sakta hai, finally mein `Return`).
- C# 12 collection expressions: `int[] a = [1, 2]; List<int> l = [.. a, 3]; Span<int> s = [1, 2];` (target type zaroori, `var x = [1]` error).
- .NET 9: generic `OrderedDictionary<K,V>` (insertion order), `PriorityQueue.Remove`.

| Scenario | Collection |
|---|---|
| Multi-thread cache | `ConcurrentDictionary` / `IMemoryCache` |
| Static lookup table | `FrozenDictionary` |
| Unique / already processed | `HashSet` |
| Sorted + range | `SortedDictionary` / `SortedSet` |
| Async background jobs | `Channel<T>` |
| Urgent jobs pehle / leaderboard top-K | `PriorityQueue` |
| LRU cache | `Dictionary` + `LinkedList` |

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (real project) → **E**dge/Benefit (Big-O, thread-safety, trade-off).
