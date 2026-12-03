# 01 - OOP Pillars: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Shuruaat](./index.html) · [Encapsulation](./01-encapsulation.html) · [Abstraction](./02-abstraction.html) · [Inheritance](./03-inheritance.html) · [Polymorphism](./04-polymorphism.html)

Yaad rakhne ki trick: **"A PIE"**: **A**bstraction, **P**olymorphism, **I**nheritance, **E**ncapsulation.

| Pillar | Ek line mein | C# tools | Example |
|---|---|---|---|
| 💊 Encapsulation | Data chhupao, sirf validated method/property se badlo | `private` fields, properties, access modifiers | Bank account ka balance |
| 🎭 Abstraction | "Kya karta hai" dikhao, "kaise karta hai" chhupao | `interface`, `abstract class` | Car ka dashboard |
| 🌳 Inheritance | Parent ke members child ko mil jaate hain ("is-a") | `: Base`, `base`, `sealed` | Dog : Animal |
| 🦎 Polymorphism | Ek call, kai roop | Overloading (compile-time), `virtual`/`override` (runtime) | Har animal ka `Speak()` |

## Ye zaroor yaad rakho
- Encapsulation **data** chhupata hai (implementation level). Abstraction **complexity** chhupata hai (design level).
- C# mein **ek base class**, lekin **kai interfaces**. Wajah: diamond problem.
- Sirf return type alag hone se overload **nahi** hota.
- `override` → asli object ka type jeetta hai. `new` (hiding) → reference ka type jeetta hai.
- `sealed` class = aage inherit nahi hogi. `sealed override` = aage override nahi hoga.
- Abstract class ka **object nahi banta**, lekin **constructor ho sakta hai** (usually `protected`).
- Constructor order: **Base → Derived**. Finalizer: **Derived → Base**.
- "Has-a" rishte ke liye **composition over inheritance** (fragile base class problem).
- `protected internal` = OR, `private protected` = AND.

## 🔬 Deep dive points (interview ke liye)

### 💊 Encapsulation
- Property = compiler ke `get_X()`/`set_X()` methods + chhupa backing field. Public field → property badalna **binary breaking**.
- `const` compile-time, caller DLL mein **bake** (library update pe purani value!). `static readonly` runtime, versioning safe. `readonly` field constructor tak. `init` sirf construction/`with` pe.
- `readonly List<T>` = reference lock, list ka data nahi.
- Collection expose: `IReadOnlyList` cast se toot sakta hai; `AsReadOnly()` cast-proof live view; `ToList()` snapshot; `ImmutableList` truly immutable.
- Records: value equality + `with` (**shallow** copy). `record struct` mutable, `readonly record struct` immutable.
- Information hiding = principle, encapsulation = mechanism. Tell-Don't-Ask, Law of Demeter, anemic model se bacho.
- DDD aggregate root invariants protect karta hai. Tests ke liye `InternalsVisibleTo`; private ko public behaviour se test karo.
- Thread-safety: state private + private lock (.NET 9 `Lock`), snapshot return karo; immutable best.

### 🎭 Abstraction
- Layers (Controller → Service → Repository), SLAP, DIP.
- Leaky abstraction: `IQueryable` (translation error, N+1), HttpClient (network). Intent-based interface banao.
- Abstract properties/indexers/events possible. `abstract sealed`/`abstract static` ❌ CS0418. `private abstract` ❌. Static class IL mein `abstract sealed`.
- Template Method: non-virtual skeleton + abstract steps + virtual hooks. Strategy = composition alternative.
- Mocking sirf interface/virtual members pe. Time ke liye `TimeProvider`.
- DIM (C# 8): API evolution; sirf interface reference se call; state/constructor nahi → abstract class abhi bhi zaroori.

### 🌳 Inheritance
- Upcast implicit, downcast explicit (`InvalidCastException`). `as` → null; `is T t` best. Unboxing exact type maangta hai.
- Init order: derived field init → base field init → base ctor → derived ctor. Base ctor mein virtual call = gotcha (CA2214).
- Constructors inherit nahi hote. Static field ki ek copy; static virtual nahi (classes mein).
- Equals override → GetHashCode bhi (same fields, `HashCode.Combine`), `IEquatable<T>`, ya record.
- `protected` sirf apne derived type ke reference se (CS1540). Record sirf record se inherit; `EqualityContract`.
- LSP: Square/Rectangle (20 vs 16). C# multiple class inheritance nahi (C++ deta hai) → complexity.

### 🦎 Polymorphism
- V-table: slot compile time, address runtime. override = same slot, `new` = naya slot. `sealed` → devirtualization.
- Covariant return (C# 9), `abstract override`, `sealed override` (CS0239).
- Operators `public static`, polymorphic nahi: `object == object` reference compare.
- Overload resolution: exact > specific; `M(null)` → most specific; derived class methods pehle (base ka exact match bhi haar jaata hai!); instance > extension; optional default caller mein bake.
- 3 types: subtype (virtual), ad-hoc (overloading), parametric (generics, generic math).
- Types badhte hain → virtual; operations badhte hain → switch pattern matching (Expression Problem). `dynamic` = runtime binding, avoid.

## 🎤 General OOP sawal (hub page pe)
OOP vs procedural · fayde/nuksaan · object lifecycle (new → ctor → use → unreachable → GC/finalizer, `Dispose` deterministic) · parking-lot design · SOLID mapping · C# vs Java (virtual default nahi, reified generics, structs).

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (real life ya project) → **E**dge/Benefit (kyun zaroori, trade-off).
