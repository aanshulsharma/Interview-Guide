# 02 - Classes, Objects, Structs & Interfaces: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Shuruaat](./index.html) · [Classes & Objects](./01-classes-objects.html) · [Structs](./02-structs.html) · [Interfaces](./03-interfaces.html)

Ek line mein: **Class = "kaun hai"** (identity) · **Struct = "kya value hai"** (sirf data) · **Interface = "kya kar sakta hai"** (capability).

## 🏗️ Classes & Objects
- **Class** = blueprint (reference type). **Object** = `new` se managed heap pe bana instance; variable ke paas sirf **reference**.
- `var b = a;` (class) → sirf **reference copy**, object ek hi. `b` se badla to `a` mein bhi dikhega.
- `new` = memory allocate + fields default + constructor call. Bina reference wale objects ko **GC** saaf karta hai. 85,000+ bytes → **LOH**.
- **Constructors**: default (free sirf tab jab koi ctor na likha ho) · parameterized · **static** (no modifier/params, sirf ek baar, thread-safe) · private (singleton/factory) · chaining `: this(...)` / `: base(...)`.
- **Order**: static ctor (ek baar) → field initializers → `base(...)` → chained `this(...)` ka body → caller ka body.
- **Static vs instance**: static = type ka ek copy, `this` nahi; instance = har object ka apna. Shared mutable static state se bacho (thread-safety, testing). `static class` = sealed, object nahi banta.
- **Object initializer** = constructor ke baad property set (syntax sugar). `init` (C# 9) + `required` (C# 11).
- **Partial class** = ek type, kai files (same assembly + namespace). Use: source generators, `[GeneratedRegex]`, designer code.
- **record** (C# 9) = value equality + `ToString` + `with`. DTOs ke liye, entities ke liye nahi.
- **Primary constructor** (C# 12, class) = parameters poori class mein captured, properties nahi bante.

## 📦 Structs
- **Value type** (`System.ValueType`): assign/pass pe **poori copy**. Null nahi (sirf `T?`).
- "Struct hamesha stack pe" = **myth**. Local → stack; class field/array/boxed/captured → heap.
- **Kab use karein**: chhota (~**16 bytes se kam**), **immutable**, single value jaisa, kam boxing. Examples: `DateTime`, `Guid`, `TimeSpan`, `CancellationToken`, `Money`, `OrderId`.
- **readonly struct** (C# 7.2): sab fields readonly, defensive copies se bachav (`in` params).
- **record struct** (C# 10): generated `==`, `Equals`, `ToString`, `with`. Positional record struct mutable hai → immutable ke liye `readonly record struct`.
- **ref struct** (`Span<T>`): stack-only, box nahi hota, class field nahi ban sakta.
- **Limitations**: inheritance nahi (sirf interfaces), no `virtual`/`abstract`/`protected`, no finalizer, `==` default nahi.
- **Default ctor trap**: C# 10+ mein parameterless ctor likh sakte ho, lekin `default(T)` aur `new T[n]` usko **call nahi karte**.
- `List<Point>` mein `list[0].X = 5` → **CS1612** (indexer copy deta hai). Mutable structs avoid karo.

| | class | struct |
|---|---|---|
| Type | Reference | Value |
| Assignment | Reference copy | Value copy |
| null | Haan | Nahi (`Nullable<T>`) |
| Inheritance | Ek base class | Nahi (sirf interfaces) |
| Equality | Reference | Field-by-field (`Equals`) |
| Best for | Entities, services, bade/mutable | Chhote immutable values, IDs |

## 🔌 Interfaces
- **Contract** / "can-do". Object nahi, instance fields nahi, constructor nahi. Members default `public`. Naam `I` se.
- Class = **1 base class + kitne bhi interfaces** (base pehle likho). Interface doosre interface ko extend kar sakta hai.
- Multiple class inheritance nahi → **diamond problem** se bachav.
- **Explicit impl**: `void IPrinter.Start()` → no modifier, sirf interface reference se call. Use: naam clash, API se chhupana (jaise `IEnumerable.GetEnumerator()`).
- **Default interface methods** (C# 8, .NET Core 3.0+): purpose = **versioning**. Sirf interface reference se dikhte hain. State ab bhi nahi.
- **Static members** (C# 8), **static abstract** (C# 11) → generic math (`INumber<T>`, `T.Zero`).
- Famous: `IDisposable` + `using` (= try/finally), `IAsyncDisposable` + `await using`, `IComparable<T>` (`CompareTo` → Sort), `IEnumerable<T>` (`yield return` → foreach/LINQ).
- **DI**: `builder.Services.AddScoped<INotifier, EmailNotifier>();` → loose coupling, easy swap, mocking (Moq). SOLID ka **D**.
- Galtiyan: fat interface (ISP todta hai), bina wajah har class ka interface, struct ko interface mein daal ke modify (boxing).

## 🔬 Deep Dive: interview ke extra points

### 🏗️ Classes & Objects (advanced)
- **Static ctor**: per type (generic ke har closed type ka alag) ek baar, thread-safe, khud call nahi. Explicit static ctor nahi → type `beforefieldinit` (timing guaranteed nahi). Exception → `TypeInitializationException` (cached, type process life tak dead).
- **Static class vs Singleton**: static class = IL mein `abstract sealed`, interface nahi, pass/mock nahi. Singleton = ek object, interface + lazy (`Lazy<T>`) + mockable. Modern: `AddSingleton<IClock, Clock>()`.
- **Order (inheritance)**: derived field inits → base field inits → base ctor body → derived ctor body. Base ctor se virtual call = khatra.
- **Private ctor uses**: singleton, static factory + validation (`Email.Create`), closed hierarchy (nested derive), EF Core ctor.
- **`this`**: naam clash, `this(...)` chaining, indexer `this[int]`, apna reference pass/fluent return, extension method.
- **Default access**: top-level `internal`, members `private`, nested type `private`, interface/enum members `public`. `sealed` = no inheritance + JIT devirtualization.
- **Nested class** outer ke private members access kar sakti hai (Builder pattern).
- **Lifecycle**: new (Gen 0) → use → unreachable (no GC root) → GC → reclaim. Finalizer `~T()` = `Finalize()` override, non-deterministic, object 1 extra GC survive karta hai. Sirf unmanaged safety net; prefer `SafeHandle` + Dispose + `GC.SuppressFinalize`.
- **Records**: generated Equals/GetHashCode/==/ToString/copy ctor/EqualityContract (+ Deconstruct positional). `with` = **shallow** copy. Derived record ≠ base record (runtime type compare). Mutable record ko dictionary key mat banao.
- **Identity vs equality**: `ReferenceEquals` = identity (override nahi). `Equals` virtual. `==` static operator. Anonymous type: `Equals` True, `==` False.
- **required** (C# 11) → CS9035 agar set na kiya; `[SetsRequiredMembers]` ctor pe.
- **Primary ctor (C# 12, class/struct)**: params = captured, **mutable**, property nahi, `this.x` nahi; double storage warning CS9124. Record mein yahi syntax public property banata hai.
- **Target-typed `new()`** (C# 9): `var x = new();` ❌. **Partial methods**: `partial void` (no modifier) optional, call hat jaati hai; modifier/return/out wale compulsory. C# 13: partial properties.

### 📦 Structs (advanced)
- **Layout**: padding/alignment; field order se size badalta (`byte,int,byte` = 12 vs `int,byte,byte` = 8). `Unsafe.SizeOf<T>()`. Class object pe ~16 B header overhead.
- **default** = all-zero; `default`, arrays, uninit fields ctor/initializers **bypass**. All-zero state valid rakho. C# 11 auto-default structs.
- **Mutable struct jaal**: `list[0].X = 5` CS1612; `list[0].Inc()` copy pe; foreach var readonly copy (CS1654); readonly field pe mutating call = defensive copy. **Array indexer original deta hai**.
- **readonly members** (C# 8) + `readonly struct` → defensive copies band. `in` sirf readonly structs ke saath; `ref readonly` params (C# 12).
- **ref struct / Span<T>**: stack-only; no box, no class field, no array element, no lambda capture, no await/yield ke paar. C# 13: interfaces + `allows ref struct`. Heap ke liye `Memory<T>`.
- **Equality**: default `ValueType.Equals` = boxing + reflection, GetHashCode weak → `IEquatable<T>` + `HashCode.Combine` + operators, ya `readonly record struct`.
- **Interface + struct**: interface variable = boxing (copy!). `where T : IFoo` = constrained call, no boxing.
- **Nullable<T>** struct hai: null box → null reference; value box → underlying type (`GetType()` = Int32). **ValueTuple** = mutable struct (public fields); `System.Tuple` = class.
- **Decision**: chhota + immutable + bahut saare + no boxing → struct; warna class. BenchmarkDotNet `[MemoryDiagnoser]` se naapo.

### 🔌 Interfaces (advanced)
- **Explicit impl use cases**: naam clash, alag return type (`IEnumerable.GetEnumerator`), API chhupana (`ICollection<T>.IsReadOnly`), typed public + explicit generic (`ICloneable`). Explicit member virtual nahi.
- **Interface mapping**: base class ne interface implement kiya aur derived ne `new` se hide kiya → interface pe base wala chalega. Re-implement (`Derived : Base, IName`) se badlega.
- **Interface inheritance**: interface kai interfaces extend kar sakta (`IList<T> : ICollection<T> : IEnumerable<T>`).
- **Marker interface vs attribute**: type-check/constraint chahiye → marker; metadata/params chahiye → attribute.
- **C# 8 members**: default, private, static (fields bhi), protected, sealed. **C# 11**: `static abstract`/`static virtual` → `INumber<T>`, `IParsable<T>`, `T.Zero`. Aisa interface type argument nahi ban sakta (CS8920).
- **Diamond (DIM)**: most specific implementation jeet-ta; do sibling overrides → CS8705 → class khud implement kare.
- **yield** = compiler state machine, deferred; foreach = `GetEnumerator` + `MoveNext` + `Current` + `Dispose` (duck typing; `List<T>` enumerator struct hai).
- **IComparable<T>** (type khud, natural order) vs **IComparer<T>** (alag class, kai orders, `Comparer<T>.Create`). **IEquatable<T>** + consistent GetHashCode; `IEqualityComparer<T>` (`StringComparer.OrdinalIgnoreCase`).
- **Dispose pattern**: `Dispose()` → `Dispose(true)` + `GC.SuppressFinalize(this)`; `protected virtual Dispose(bool)`; finalizer → `Dispose(false)` (sirf unmanaged); idempotent; `ObjectDisposedException.ThrowIf`. Async: `IAsyncDisposable` + `await using`.
- **Variance**: `out T` covariant (IEnumerable, Func result), `in T` contravariant (IComparer, Action). Sirf interfaces/delegates + reference types. `List<T>`/`IList<T>` invariant. Array covariance → `ArrayTypeMismatchException`.
- **DI/testing**: I/O boundaries (email, DB, time → `TimeProvider`) interface ke peeche; Moq `Setup`/`Verify`. Do registrations: single inject = last, `IEnumerable<T>` = sab; .NET 8 keyed services `[FromKeyedServices("x")]`.

## 📊 class / struct / record / record struct / interface

| | class | struct | record | record struct | interface |
|---|---|---|---|---|---|
| Kind | Reference | Value | Reference | Value | Contract |
| `==` default | Reference | Nahi | Value | Value | Object ka |
| `with` | ❌ | ✅ | ✅ | ✅ | ❌ |
| Inheritance | 1 base | ❌ | record se | ❌ | Kai interfaces |
| Positional props | (primary ctor: nahi) | (nahi) | `init` | `set` (readonly: `init`) | — |
| Best for | Entities, services | Chhote values | DTOs, events | IDs, Money | DI, capabilities |

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (real life ya project) → **E**dge/Benefit (kyun zaroori, trade-off).
