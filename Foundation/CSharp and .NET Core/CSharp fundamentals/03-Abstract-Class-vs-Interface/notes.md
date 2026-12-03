# 03 - Abstract Class vs Interface: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Lesson](./index.html) · Pichla: [Interfaces](../02-Classes-Objects-Structs-Interfaces/03-interfaces.html) · Agla: [Value vs Reference Types](../04-Value-vs-Reference-Types/index.html)

**Ek line**: Abstract class = **code + state share** karne ke liye ("is-a", ek hi base). Interface = **contract** ("can-do", kai allowed).

**Analogy**: Abstract class = **khandaan** (surname + property virasat mein, baap ek hi). Interface = **certificate/license** (kitne bhi, sirf batate hain kya kar sakte ho).

| Point | Abstract class | Interface |
|---|---|---|
| Instantiation | ❌ | ❌ |
| Constructors | ✅ (usually `protected`) | ❌ (sirf static ctor, C# 8+) |
| Instance fields / state | ✅ | ❌ (sirf static fields, C# 8+) |
| Access modifiers | Sab (abstract member private nahi) | Default `public`; C# 8+ explicit modifiers |
| Multiple inheritance | ❌ Ek hi base class | ✅ Kitne bhi |
| Default implementation | ✅ Hamesha se | ✅ C# 8+ (.NET Core 3.0+) |
| Static members | ✅ | ✅ C# 8+; `static abstract` C# 11+ |
| Versioning | Naya `virtual` = safe, naya `abstract` = break | Naya member = break, default body ke saath = safe |
| Struct use kar sakta hai? | ❌ Inherit nahi | ✅ Implement |
| Relationship | is-a | can-do |

## Kab kya use karein (flowchart)
1. Common **state/constructor logic** share karna hai? → Haan + strong "is-a" → **Abstract class** (upar interface bhi rakho DI ke liye). Haan but is-a weak → **Composition + interface**.
2. Unrelated types / structs ko capability chahiye, ya multiple capabilities? → **Interface**.
3. DI, mocking, swap implementations? → **Interface**.
4. Kuch nahi? → Simple concrete class (**YAGNI**).

**Practical rule**: default **interface**; repeated code dikhe to uske neeche **abstract base class**. Dono saath: `BaseRepository<T> : IRepository<T>`, `BackgroundService : IHostedService`, `ControllerBase` + `IActionResult`.

## C# 8+ ne line dhundhli ki
- Interface mein ab default methods, static members, private methods, `static abstract` (C# 11) ho sakte hain.
- Lekin **instance state aur constructor ab bhi nahi** → abstract class ki zaroorat bani hui hai.
- Default method **sirf interface reference** se dikhta hai. Purpose = **versioning**.
- `static abstract` wala interface generic type argument nahi ban sakta (CS8920) → generic constraints ke liye.

## Common galtiyan
- "Interface mein body nahi hoti" → purana jawab (C# 8 se hoti hai).
- "Ab koi fark nahi" → galat (state, constructor, single inheritance).
- Code reuse ke liye gehri inheritance chain → composition use karo.
- Abstract class seedha inject karna, interface na banana → mocking mushkil.
- Abstract class ka `public` constructor → `protected` rakho.

## Interview answer structure
**Similarity** (dono abstraction, dono ka object nahi) → **Purpose ka fark** (is-a vs can-do) → **Technical points** (state, ctor, multiple, C# 8) → **Aap kya choose karte ho** (interface default + abstract base for shared code).

## 🔬 Deep dive points (senior level)

### Performance
- Virtual call = MethodTable → fixed vtable slot → indirect call. Interface call = stub dispatch + type cache (slot har class mein alag) → historically thoda mehenga.
- JIT **devirtualization**: `sealed` class / exact type known → direct call + inline. **Dynamic PGO** (.NET 8 default ON) → guarded devirtualization on hot call sites.
- Asli cost: **struct ko interface variable mein daalna = boxing**. Fix: `where T : IShape` generic constraint (value types ke liye specialized code).
- Inheritance ke liye design nahi ki → `sealed` (CA1852). Measure with BenchmarkDotNet, design clarity pe karo.

### Versioning
| Change | Source break | Binary break |
|---|---|---|
| Abstract class: naya `abstract` member | CS0534 | `TypeLoadException` |
| Abstract class: naya `virtual` member | Safe | Safe |
| Interface: naya member bina body | CS0535 | `TypeLoadException` |
| Interface: naya member default body (C# 8) | Safe | Safe (.NET Core 3.0+) |
- DIM kyun aaye: interface evolve bina tode, Java/Kotlin/Swift interop (Android/MAUI), traits.
- DIM limits: sirf interface reference se call (class ref pe CS1061), state nahi, .NET Framework pe nahi (CS8701), struct pe boxing.
- Pre-C# 8 Framework Design Guidelines: public API ke liye abstract class → isliye `Stream`, `TextWriter`, `DbConnection` abstract.

### Abstract class + interface
- Abstract class ko interface ka **har member map** karna padta hai: body do ya `public abstract` (abstract implementation). Warna CS0535 (Java jaisa chhodna allowed nahi).
- Base ne non-virtual implement kiya → child override nahi kar sakta; sirf interface re-implementation (`: Base, IFoo`). Isliye `virtual` rakho.

### Framework examples
- **Abstract**: `Stream`, `HttpMessageHandler`, `DelegatingHandler`, `ControllerBase`, `BackgroundService`, `TextWriter`, `DbConnection`, `JsonConverter<T>`, `ValidationAttribute`, `TimeProvider` (.NET 8).
- **Interface**: `IDisposable`, `IAsyncDisposable`, `IEnumerable<T>`, `IComparable<T>`, `IEquatable<T>`, `ILogger<T>`, `IOptions<T>`, `IServiceProvider`, `IHostedService`.
- **Trap**: `DbContext` abstract **nahi** hai, normal class hai (derive karke `OnModelCreating` override).

### static abstract (C# 11) + modifiers + state
- `static abstract`/`static virtual` interface members → `T.Create()`, `T.Zero`, operators via generic constraint. Generic math: `where T : INumber<T>`. Interface type argument nahi ban sakta (CS8920).
- Abstract class ke static members polymorphic nahi; class mein static abstract/virtual nahi (CS0112).
- Interface modifiers (C# 8+): default `public`; `private` (body zaroori), `protected` (derived interfaces; class explicit implement), `internal`, `sealed`, `abstract` (re-abstraction), `static`.
- Interface: instance field ❌ (CS0525), instance ctor ❌ (CS0526), `const` ✅, static field ✅, static ctor ✅. `int X { get; set; }` interface mein auto-property nahi, abstract declaration hai.

### Diamond
- State ka diamond C# mein nahi (single class inheritance, interface mein fields nahi). Behaviour ka diamond DIM se possible.
- Rule: "most specific implementation". Ambiguity → **CS8705** on class. Fix: class khud implement kare (class hamesha jeet-ti hai) ya combining interface.
- `base(IB).Hello()` syntax nahi hai. Class impl ke andar `((IB)this).Hello()` = infinite recursion.

### DI + mocking
- DI dono register kar sakta hai, interface prefer (lean contract, decorators, fakes).
- Moq/NSubstitute = runtime subclass (DynamicProxy) → sirf interface/abstract/virtual setup. Abstract class: ctor args chahiye, non-virtual = asli code (`NotSupportedException` on Setup), protected ke liye `.Protected()`. Sealed = mock nahi. Internal ke liye `InternalsVisibleTo("DynamicProxyGenAssembly2")`.

### Decision checklist (short)
- Instance state / ctor deps / template method / protected helpers → **abstract class**.
- Unrelated types / structs / kai roles / DI-mock-decorator / static polymorphism → **interface**.
- Shared code + DI → **dono**. Cross-cutting (retry, logging) → **decorator/composition**.
- **LSP**: derived base ka promise na tode (`NotSupportedException` = smell) → ISP se chhote interfaces.

### C# 8 → 13
- C# 8: DIM, static members, modifiers. C# 9: covariant returns, records. C# 10: record struct. C# 11: static abstract GA, generic math, `required`. C# 12: primary constructors. C# 13: `ref struct` interfaces implement + `allows ref struct`.
- Abstract class ab bhi zaroori: instance state, ctor invariants, protected API, non-virtual template flow, `sealed override`.

## 🧪 Yaad rakhne wale puzzles
- Interface mein `int count;` → CS0525.
- DIM ko class reference se call → CS1061.
- Base ctor se abstract method call → derived ke field initializers ho chuke, ctor body nahi (`null bolta hai Bhau`). CA2214.
- Class ka public method DIM pe jeet-ta hai.
- `abstract class Repo : IDisposable` bina `Dispose` → CS0535.
