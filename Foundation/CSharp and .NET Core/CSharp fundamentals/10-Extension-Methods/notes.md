# 10 - Extension Methods: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Lesson](./index.html) · [◀ 09 LINQ](../09-LINQ-IEnumerable-vs-IQueryable/index.html) · [11 SOLID ▶](../11-SOLID-Principles/index.html)

## Ek line mein
Extension method = **static class** ka **static method** jiske **pehle parameter pe `this`** ho. Existing type (sealed bhi, interface bhi) pe instance method jaisa call hota hai, type ka code badle bina.

```csharp
public static class StringExtensions
{
    public static int WordCount(this string? text) =>
        string.IsNullOrWhiteSpace(text) ? 0
        : text.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;
}
// using MyApp.Extensions;  →  "hello world".WordCount()  // 2
```

## Rules
| Rule | Todne pe |
|---|---|
| Class `static` + **non-generic** | CS1106 |
| Class **top-level** (non-nested) | CS1109 |
| Method `static`, `this` sirf pehle param pe | compile error |
| Caller mein namespace `using` | method dikhta hi nahi (CS1061) |
- Method khud generic ho sakta hai. Structs ke liye `ref this` / `in this`.

## Ye zaroor yaad rakho
- **Syntactic sugar:** `x.Foo()` → compiler → `Ext.Foo(x)`. Normal static call.
- Isliye: **compile-time binding** (declared type se), **no polymorphism/override**.
- **Instance method jeetta hai:** same signature ka instance method ho to extension silently ignore. Library upgrade pe risk.
- **Null receiver:** crash nahi hota call pe; null bas argument hai. Null-safe banao ya `ArgumentNullException.ThrowIfNull` (LINQ yahi karta hai).
- **Private/protected access nahi**, sirf public (+ same assembly internal).
- Do namespaces mein same extension → **CS0121 ambiguous**.
- **LINQ** = `System.Linq.Enumerable` (IEnumerable, Func) + `System.Linq.Queryable` (IQueryable, Expression) ke extension methods.

## Real project (ASP.NET Core)
```csharp
public static IServiceCollection AddOrderModule(this IServiceCollection services, IConfiguration config)
{
    services.AddScoped<IOrderService, OrderService>();
    // ...DbContext, options, HttpClient
    return services;            // fluent chaining
}
// Program.cs
builder.Services.AddOrderModule(builder.Configuration);
app.MapOrderEndpoints();        // IEndpointRouteBuilder extension
```
- Interface pe extension → har implementation ko method milta hai.
- Convention: DI extensions often `Microsoft.Extensions.DependencyInjection` namespace mein.

## C# 14 (brief)
```csharp
public static class StringExtensions
{
    extension(string? text)
    {
        public bool IsBlank => string.IsNullOrWhiteSpace(text);  // extension property!
    }
}
```

## Best practices / galtiyan
- ✅ Jo type aapka nahi (framework, sealed) ya interface pe common behaviour → extension. Apni class → method class mein hi.
- ✅ Chhote, pure helpers; `XxxExtensions` naam; soch-samajh ke namespace.
- ❌ `object` pe extension, hidden DB/heavy logic, mock karne ki ummeed (static hai), instance method se naam clash.

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (LINQ / AddXyz()) → **E**dge (instance priority, null, no private access).

## 🔬 Deep dive (senior level)

### Resolution order
1. **Instance methods** (base classes bhi). Ek bhi applicable mila → extensions dekhe hi nahi jaate (extension better match ho tab bhi).
2. **Innermost namespace** → us namespace ki static classes + us level ke `using`.
3. Ek-ek level **bahar**: `MyApp.Orders.Api` → `MyApp.Orders` → `MyApp` → compilation unit (file-top + global usings).
4. **Closer namespace wins.** Same level pe tie → **CS0121**. Fix: static call / using hatao / `using` ko namespace ke andar move karo.

### Static binding (no polymorphism)
```csharp
Animal a = new Dog();
a.Speak();     // "Woof"       virtual → runtime type
a.Describe();  // "Animal ext" extension → declared type
```
Generic `Foo<T>(this T x)` mein bhi `T` compile time pe infer (Animal). Polymorphism chahiye → extension ke andar virtual call / pattern matching.

### Generic + kis type pe
- `NotDeleted<T>(this IEnumerable<T> s) where T : IEntity`; EF ke liye **`IQueryable<T>` overload** do warna memory mein filter.
- Enum (`ToDisplay(this OrderStatus s)`), saare enums (`where T : struct, Enum`), nullable (`this int?`), interface, array (`this T[]`), `IEnumerable<T>`.

### Structs
| | Allowed | Effect |
|---|---|---|
| `this T` | sab | struct ki **copy**, mutation lost |
| `this ref T` (C# 7.2) | struct / `T : struct` | original mutate; receiver variable hona chahiye |
| `this in T` | concrete struct only | readonly ref, no copy |
- **Performance:** plain static call, zero overhead, JIT inline. Trap: struct ko `this IComparable` pe → **boxing**; generic constraint use karo.

### Fluent APIs
`AddXyz` (IServiceCollection), `UseXyz` (IApplicationBuilder middleware), `MapXyz` (IEndpointRouteBuilder), EF `ModelBuilder`/`EntityTypeBuilder<T>` extensions. Receiver/builder **return** karo. Options callback: `Action<TOptions>? configure`.
Guards: `ArgumentNullException.ThrowIfNull` (.NET 6), `ArgumentException.ThrowIfNullOrEmpty` (.NET 7), `ThrowIfNullOrWhiteSpace` (.NET 8).

### Naming / organisation
`XyzExtensions` class, `Extensions/` ya feature folder, feature-wise namespace, `internal` agar bahar nahi chahiye, framework jaise verbs (`Add/Use/Map/To`).

### Compiler patterns (extension se bhi chalte hain)
`GetAwaiter()` → `await TimeSpan.FromSeconds(2)`; `GetEnumerator()` → `foreach` (C# 9, e.g. `0..5`); `Deconstruct(out...)`; `Add(...)` → collection initializer; LINQ query syntax.
- **`dynamic` pe extension nahi chalta** → `RuntimeBinderException`. Cast karo ya static call.
- Extension method → delegate: `Func<int> f = text.WordCount;` (sirf reference-type receiver).

### Design comparison
| Approach | Type badle? | Polymorphism | Mockable | Kab |
|---|---|---|---|---|
| Extension | Nahi | ❌ | ❌ | sealed/3rd-party, interface helper, fluent |
| Inheritance | Subclass | ✅ | ✅ | is-a, override |
| Decorator | Interface chahiye | ✅ | ✅ | runtime wrap (cache/log/retry) |
| Static helper | Nahi | ❌ | ❌ | same, kam discoverable |
| Default interface method (C# 8) | Interface aapka | ✅ override | ✅ | apne interface mein naya member |

### Testing
`ILogger.LogInformation` = extension → Moq verify fail. **`ILogger.Log<TState>` verify karo** ya `FakeLogger<T>` (.NET 8). Extensions pure rakho; dependencies wala logic service + DI mein.

### Versioning hazard
Library baad mein same signature ka **instance method** add kare → aapka extension **silently ignore**, behaviour badal jaata hai (no error/warning). Specific naam + output tests + release notes.

### C# 14 extension members (.NET 10) 🆕
```csharp
public static class EnumerableExtensions
{
    extension<T>(IEnumerable<T> source) { public bool IsEmpty => !source.Any(); }   // extension property
    extension<T>(IEnumerable<T>)        { public static IEnumerable<T> None => []; } // static extension
}
```
Purana `this` syntax compatible, mix kar sakte ho. Ab bhi: no state/fields, no private access, same resolution rules.

## 🧪 Tricky outputs yaad rakho
- `Show(object)` instance vs `Show(this P, string)` extension → **instance** (applicable mil gaya).
- `null.IsBlank()` → True; `null.Len()` (andar `s.Length`) → NRE.
- Struct by value → 0, `this ref` → badha. `new S().RefExt()` → compile error.
- `using A; using B;` same extension → CS0121.
- `Animal pet = new Dog(); pet.Kind()` → "Animal".
- Extension ke andar virtual call → runtime type ka result.
