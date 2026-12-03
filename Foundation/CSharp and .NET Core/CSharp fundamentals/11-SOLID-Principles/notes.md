# 11 - SOLID Principles: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Shuruaat](./index.html) · [S · SRP](./01-srp.html) · [O · OCP](./02-ocp.html) · [L · LSP](./03-lsp.html) · [I · ISP](./04-isp.html) · [D · DIP](./05-dip.html)

**Kyun?** Maintainable, testable, flexible code. Bimariyan jinka ilaaj hai: **Rigidity** (ek change, 10 files), **Fragility** (ek jagah badla, door kuch toota), **Immobility** (reuse nahi hota), **Viscosity** (jugaad aasaan, sahi tarika mushkil).

| Letter | Official line | Ek line mein | Classic example | Fix |
|---|---|---|---|---|
| **S** · SRP | "A class should have one, and only one, reason to change." | Ek class = ek actor/kaam | God class `InvoiceService` (calc + DB + email) | `InvoiceCalculator`, `IInvoiceRepository`, `IInvoiceNotifier` + chhota orchestrator |
| **O** · OCP | "Open for extension, closed for modification." | Naya feature = nayi class | `switch` on discount type | `IDiscountStrategy` + DI se `IEnumerable<IDiscountStrategy>` |
| **L** · LSP | "Subtypes must be substitutable for their base types." | Child parent ka promise nibhaye | `Penguin.Fly()` → `NotImplementedException`, mutable `Square : Rectangle` | Capability interfaces (`IFlyingBird`), `IShape` + immutable records |
| **I** · ISP | "Clients should not be forced to depend on methods they do not use." | Patle, role-based interfaces | Fat `IWorker` / `IMachine` (Print, Scan, Fax) | `IPrinter`, `IScanner`, `IFax`; `IReadRepository` / `IWriteRepository` |
| **D** · DIP | "Depend on abstractions, not on concretions." | Business logic contract pe depend kare | `OrderService` mein `new SqlOrderRepository()` | `IOrderRepository` (Application layer mein) + constructor injection |

## SOLID ↔ OOP pillars
- SRP → Encapsulation · OCP → Abstraction + Polymorphism · LSP → Inheritance + Polymorphism · ISP → Abstraction · DIP → Abstraction + Polymorphism.
- Pillars = tools, SOLID = tools chalane ke rules, Design patterns = tested recipes (Strategy → OCP, Repository/DI → DIP).

## DIP vs DI vs IoC
- **DIP** = principle ("kya"): dono layers abstraction pe depend karein, interface high-level layer ka.
- **IoC** = broad idea ("control kaun karta hai"): framework objects banata/call karta hai (Hollywood principle).
- **DI** = technique ("kaise"): dependency constructor/method/property se bahar se do.
- **Container** = tool: `Microsoft.Extensions.DependencyInjection`. DI bina DIP ke possible hai (concrete inject kiya), DIP bina container ke bhi (Pure DI).

## ASP.NET Core cheat sheet
```csharp
builder.Services.AddScoped<IOrderRepository, SqlOrderRepository>();      // abstraction → detail
builder.Services.AddSingleton<IDiscountStrategy, FestivalDiscount>();    // multiple → IEnumerable<T>
builder.Services.AddKeyedSingleton<IDiscountStrategy, PremiumDiscount>("premium"); // .NET 8 keyed
builder.Services.AddSingleton(TimeProvider.System);                      // time bhi abstraction
```
- Lifetimes: **Transient** (har baar naya) · **Scoped** (ek request, jaise `DbContext`) · **Singleton** (poori app).
- **Captive dependency**: singleton mein scoped inject mat karo (Development mein scope validation exception deta hai).

## Ye zaroor yaad rakho
- SRP ≠ "ek method per class". Reason to change = **actor**. Over-splitting = shotgun surgery.
- `switch` stable, chhote set (DayOfWeek) pe theek hai. Rule of three ke baad abstraction nikaalo.
- `NotImplementedException` / `NotSupportedException` override mein = LSP + ISP smell. .NET ka sabak: `IReadOnlyList<T>`.
- Interface explosion bhi bura hai: jo methods saath use hote hain, saath rakho.
- Service Locator (`GetService` class ke andar) = anti-pattern. Stable cheezon (DTO, entity) ke liye `new` theek hai.
- SOLID guidelines hain, kanoon nahi: KISS + YAGNI ke saath balance karo.

## Jawab dene ka formula: D-E-E
**D**efinition (official line) → **E**xample (InvoiceService / Discount / Penguin / Printer / OrderService) → **E**dge/Benefit (testing, kam risk, over-engineering ka trade-off).

---

# 🔬 Interview depth: naye points (deep dive)

## S · SRP
- Refined definition (Clean Architecture, 2017): **"A module should be responsible to one, and only one, actor."** Reason to change = actor (CFO, COO, CTO), method count nahi.
- Uncle Bob ka `Employee` example: `CalculatePay` (CFO), `ReportHours` (COO), `Save` (CTO) + shared `RegularHours()` = **accidental coupling**.
- SRP = high cohesion. "Jo saath badalta hai, wo saath rahe." Over-splitting = shotgun surgery.
- "Do one thing" = Clean Code ka **function-level** rule; SRP = class/module level (actor). `PriceCalculator` mein Subtotal/Tax/Total = SRP theek.
- Levels: method (do one thing) · class (actor) · module (Common Closure Principle) · microservice (bounded context; nano-services = anti-pattern).
- Smells: Manager/Helper/And naam, 6+ unrelated deps, merge conflicts, test setup pain, low cohesion (LCOM).
- Refactor: characterization test → extract method → extract class + interface → thin orchestrator + DI (`TimeProvider` bhi inject).
- .NET: `ILogger` vs `ILoggerProvider`, `DelegatingHandler`, middleware, `IEntityTypeConfiguration<T>`; thin controllers + ek use case = ek handler (MediatR ya apna `ICommandHandler`), cross-cutting `IPipelineBehavior` / decorator.
- `partial class` SRP ka ilaaj nahi.

## O · OCP
- **Meyer (1988)**: released class ko inherit karke extend (implementation inheritance). **Martin (1996)**: polymorphic OCP: abstraction + multiple implementations.
- Extension tools: polymorphism, Strategy, **Decorator** (Scrutor `Decorate<I, TDecorator>()`), middleware/pipeline, plugins (`AssemblyLoadContext`, contract assembly default context se share), delegates/events, extension methods.
- Refactoring: "Replace Conditional with Polymorphism" → interface → har case class → `FrozenDictionary` / keyed lookup → register → switch delete.
- .NET extension points: middleware, MVC filters, `BackgroundService`, `IHealthCheck`, `JsonConverter<T>`, EF interceptors / `ValueConverter`, `DelegatingHandler`, `ILoggerProvider`.
- **Feature flags**: flag ek jagah (composition) strategy chunne ke liye (`FeatureToggledPricing`), bikhre `if (flag)` nahi. Rollout ke baad cleanup.
- Switch theek: stable set, ek jagah (factory/composition root), sealed hierarchy + pattern matching. **Expression problem**: types badlenge ya operations?

## L · LSP
- Liskov 1987 keynote "Data Abstraction and Hierarchy"; **Liskov-Wing 1994**: "property q(x) provable for T ⇒ q(y) true for subtype S".
- Contract rules: preconditions strengthen ❌ · postconditions weaken ❌ · invariants preserve · naye exceptions ❌ (documented exception ka subclass ✅) · **history constraint** (base ki immutability jaisi guarantee mat todo).
- Variance: return covariant (C# 9 covariant returns), params contravariant (`Action<object>` → `Action<string>`), `out`/`in` generics. `Task<T>` covariant nahi. **Array covariance**: `object[] a = new string[1]; a[0] = 42;` → `ArrayTypeMismatchException`.
- .NET real violations: `IList<int> l = new int[3]; l.Add(4);` → `NotSupportedException`; `ReadOnlyCollection<T>` + `ICollection<T>.IsReadOnly` (capability query = weak contract) → fix `IReadOnlyList<T>`. `Stream.CanSeek`: documented, isliye strictly violation nahi, lekin trade-off.
- Smells: NotImplemented/NotSupported overrides, khaali override, `is` checks, `new` method hiding, null return jahan contract "never null".
- Prevention: capability interfaces, composition, sealed by default, **contract tests** (abstract test class).

## I · ISP
- **Role interface** (client-driven) vs **Header interface** (class ka menu copy) — Fowler terms.
- `IReadOnlyRepository<T>` + `IRepository<T> : IReadOnlyRepository<T>`; CQRS = ISP architecture level; `IQueryable` repo = chhupa fat interface.
- ASP.NET Core: `IHostedService` + **`IHostedLifecycleService` (.NET 8, naya interface, purana mota nahi kiya)**, `IMiddleware`, `IDisposable`/`IAsyncDisposable`, generic math `INumber<T>` (kai chhote operator interfaces).
- Options: `IOptions<T>` (singleton, no reload) · `IOptionsSnapshot<T>` (scoped, per request, named) · `IOptionsMonitor<T>` (singleton, live + `OnChange`). Singleton mein Snapshot = captive.
- Default interface methods: versioning + convenience ✅; default `throw` se fat interface chhupana ❌.
- **Interface pollution**: 1:1 interface har class ka sirf mocking ke liye. Interface = boundary / multiple impls / alag roles.
- Refactor: usage matrix → role interfaces → old interface composite `[Obsolete]` → DI forwarding (`sp.GetRequiredService<Concrete>()`) → clients chhote.

## D · DIP
- Level = **I/O se doori**. Policy (business rule) stable + valuable; details (SQL, SMTP, HTTP, time) volatile.
- **Ownership**: interface consumer (Application) layer ka — Separated Interface (Fowler). Projects: Domain ← Application ← Infrastructure, Api = composition root. Source deps andar, runtime calls bahar. NetArchTest se enforce.
- Lifetimes: Transient / Scoped / Singleton. **Captive**: singleton mein scoped. Fix: `IServiceScopeFactory.CreateAsyncScope()`, `IDbContextFactory<T>`, `ValidateScopes` + `ValidateOnBuild`.
- Injection: constructor (default) · method (`[FromServices]`, minimal API params, middleware `InvokeAsync` params) · property (MS.DI ❌, Autofac / Blazor `[Inject]` ✅).
- Service Locator ❌ (hidden deps, runtime errors); `GetService` sirf boundaries pe (composition root, factories, naya scope).
- Containers: MS.DI (default; open generics, `IEnumerable<T>`, keyed, `TryAdd*`) · Scrutor (scan + decorate) · Autofac (modules, property injection, interception).
- Testing: mock **boundaries**, real domain; `FakeTimeProvider`; `WebApplicationFactory` + `ConfigureTestServices`.
- Table extra rows: Composition Root, Pure DI, Service Locator, Hollywood Principle.

## Hub: SOLID vs baaki principles
| Principle | Ek line | Takraav |
|---|---|---|
| DRY | Knowledge ek jagah | Do actors ka same-dikhne wala code jodna = accidental coupling ("duplication is cheaper than the wrong abstraction") |
| KISS | Simple rakho | Interface + factory har jagah |
| YAGNI | Future ke liye aaj mat likho | Premature OCP; rule of three |
| SoC | Concerns alag (Dijkstra) | SRP iska class-level version |
| Cohesion / Coupling | Andar related, bahar kam dependency | SRP/ISP cohesion ↑, DIP/ISP coupling ↓ |
- **SOLID = kaise todna**, **KISS/YAGNI = kitna todna**, **DRY = kya ek jagah**.
- Checkout walkthrough: S (`CheckoutHandler` + focused classes) · O (`IDiscountRule`, keyed `IPaymentMethod`) · L (decline = result, `IRefundable` alag) · I (`IOrderWriter` / `IOrderReader`) · D (interfaces Application mein, adapters Infrastructure mein, `Program.cs` wiring).
- Legacy mein SOLID: hotspots → characterization tests → chhote refactors → boundaries pe interfaces → strangler fig → boy scout rule.
