# 🧩 Design Patterns: Quick Revision Notes (Hinglish)

> Topic 12 · Factory, Repository + UoW, Strategy, Singleton

## Basics
- **Design pattern** = baar-baar aane wali design problem ka proven, reusable solution (template, copy-paste code nahi).
- **GoF (Gang of Four)**, 1994: 23 patterns, 3 categories:
  - **Creational**: object kaise banega (Factory Method, Abstract Factory, Builder, Prototype, Singleton)
  - **Structural**: objects kaise jodein (Adapter, Decorator, Facade, Proxy, Composite)
  - **Behavioral**: objects kaise baat karein (Strategy, Observer, Command, State, Mediator)
- **Repository / Unit of Work GoF nahi hain**: Martin Fowler ki PoEAA (2002) se aate hain.
- Answer formula **P-S-E-T**: Problem → Solution → Example → Trade-off.
- Overuse se bacho: YAGNI, KISS. "Refactor towards patterns."

## 🏭 Factory
- Object creation ek jagah; caller sirf interface jaanta hai.
- **Simple Factory**: ek method + `switch` (idiom, GoF nahi).
- **Factory Method**: base class ka abstract `CreateX()`, subclass override kare.
- **Abstract Factory**: related products ki family (AzureFactory: Blob + Service Bus).
- ASP.NET Core: `IServiceProvider` se resolve (sirf factory ke andar, warna service locator).
- **.NET 8 keyed services**: `AddKeyedScoped<I, Impl>(key)`, `[FromKeyedServices(key)]`, `GetRequiredKeyedService<I>(key)`.
- Framework examples: `IHttpClientFactory`, `ILoggerFactory`, `IDbContextFactory<T>`.
- Galti: ek hi implementation ke liye factory; factory mein business logic; string keys ki typo.

## 🗄️ Repository + Unit of Work
- Repository = data access ko collection jaisa interface (`GetByIdAsync`, `Add`, `Remove`).
- Unit of Work = saare changes track, ek saath atomic commit (`SaveChangesAsync`).
- `SaveChanges` repository mein nahi, UoW / service mein (ek business operation = ek commit).
- Generic `IRepository<T>` + specific `IOrderRepository` (meaningful queries).
- `IQueryable<T>` return mat karo (leaky abstraction).
- EF Core: `DbContext` = UoW, `DbSet<T>` = repository. Debate: simple CRUD mein seedha DbContext; DDD/Clean Architecture mein aggregate-specific repos.
- Lifetime: **Scoped** (DbContext scoped hai). Singleton = captive dependency bug.
- Testing: repo mock (Moq/NSubstitute) se unit test; EF InMemory provider recommended nahi, SQLite in-memory / Testcontainers use karo.

## ♟️ Strategy
- Algorithms ki family, common interface, runtime pe swap. Context sirf interface jaanta hai.
- **OCP** ka direct implementation (+ DIP, SRP). Naya behaviour = nayi class.
- DI: same interface multiple baar register → `IEnumerable<IStrategy>` mein sab milti hain (single maango to **last registered**).
- Selection: `ToDictionary(s => s.Key)` ya `CanHandle()` method, ya .NET 8 keyed services.
- Delegates (`Func<T,TResult>`), `IComparer<T>`, LINQ `OrderBy` bhi strategy hain.
- **Factory vs Strategy**: Factory = "kaunsa object" (creational); Strategy = "kis tarike se" (behavioral). Aksar factory strategy select karti hai.
- Galti: 2 fixed cases ke liye strategy; singleton strategy mein mutable state; duplicate keys.

## ☝️ Singleton
- Ek instance + global access. Ingredients: `private` ctor, `static` field, `static Instance`. Class `sealed`.
- Naive `if (_instance == null)` → race condition → 2 instances.
- Fixes: `lock` + **double-checked locking** (`volatile` field), **`Lazy<T>`** (best manual), **`static readonly`** (CLR type init thread-safe; explicit static ctor = predictable timing).
- ASP.NET Core mein **`AddSingleton`** prefer: testable, DI dependencies, lifetime ek jagah, dispose.
- DI sirf creation safe karta hai; andar ka state thread-safe rakho (`ConcurrentDictionary`).
- **Captive dependency**: singleton mein scoped (DbContext) inject → fix `IServiceScopeFactory.CreateAsyncScope()`.
- Nuksaan: global state, testing mushkil, SRP violation, scale-out pe har server ka alag singleton.
- Static class vs Singleton: static class interface implement / inject / pass nahi ho sakti; singleton real object hai.

---

# 🎯 Interview depth (deep-dive revision)

## 🏭 Factory: interview depth
- **Abstract Factory**: participants = AbstractFactory, ConcreteFactory, AbstractProduct(s), ConcreteProduct(s), Client. Guarantee: ek family ke products kabhi mix nahi honge (DarkButton + LightCheckbox impossible).
- Trade-off: nayi **family** add karna aasaan (naya ConcreteFactory), naya **product type** add karna mehenga (interface + har factory badlegi).
- **`IHttpClientFactory`**: `new HttpClient()` har request pe = socket **TIME_WAIT** → socket exhaustion; static HttpClient forever = stale **DNS**. Factory: client sasta, `HttpMessageHandler` pooled, default **2 min** `HandlerLifetime` pe rotate. Typed client ko singleton mein inject mat karo (handler capture). Singleton alternative: shared `HttpClient` + `SocketsHttpHandler { PooledConnectionLifetime }`.
- **Keyed services (.NET 8)**: `AddKeyedScoped<I, Impl>(key)`, `[FromKeyedServices(key)]`, `GetRequiredKeyedService<I>(key)` → switch khatam.
- MS DI `Func<T>` auto-support nahi karta (Autofac karta hai); khud register karo. DI + runtime args: `ActivatorUtilities.CreateInstance<T>(sp, args)`.
- Singleton factory + scoped service = captive dependency (`ValidateScopes` Development mein pakad leta hai).
- Factory vs Builder vs Prototype: "kaunsa?" vs "step-by-step kaise?" vs "copy karke badlo" (record `with` = shallow copy).
- Switch expression mein `_ => throw` arm rakho (warna CS8524 + `SwitchExpressionException`).

## 🗄️ Repository: interview depth
- **Unit of Work**: ek business operation = ek `SaveChangesAsync` (atomic). `SaveChanges` repository ke andar nahi. EF Core mein `DbContext` = UoW, `DbSet<T>` = repository.
- **Specification pattern**: query logic (criteria, includes, ordering, paging) ek reusable object mein (`ActiveOrdersByCustomerSpec`); generic repo `ListAsync(spec)` leta hai. Fayda: `IQueryable` leak nahi, query logic testable aur reuse. (Library: Ardalis.Specification.)
- **CQRS**: Commands (write) repository + domain model + UoW se; Queries (read) seedha `DbContext` / Dapper se DTO projection (`AsNoTracking`, `Select`). Read side pe repository zaroori nahi.
- `IQueryable<T>` return = leaky abstraction (EF ke rules caller tak). `IEnumerable` return karke `ToList` ke baad filter = poori table memory mein.
- Generic repo debate: simple CRUD pe EF already repository hai (extra layer = over-engineering); DDD mein **aggregate-specific** repo (`IOrderRepository`), aggregate root ke hisaab se.
- Lifetime **Scoped** (DbContext scoped). Testing: SQLite in-memory / Testcontainers; EF InMemory provider recommended nahi (relational behaviour nahi).

## ♟️ Strategy: interview depth
- OCP ka direct implementation: naya behaviour = nayi class, context untouched. Delegates (`Func<>`), `IComparer<T>` bhi strategy hain.
- DI selection: `IEnumerable<IStrategy>` + `ToDictionary(s => s.Key)` (duplicate key pe startup pe hi fail), `CanHandle()`, ya **keyed services** (.NET 8). Single `IStrategy` maango to **last registered** milti hai.
- **Strategy vs State**: dono composition + same interface. Strategy = client/caller **bahar se** algorithm chunta hai, strategies ek doosre ko nahi jaanti. State = object ki internal state ke hisaab se behaviour badalta hai aur **states khud transition** karte hain (Order: Pending → Paid → Shipped).
- Strategy vs Factory: behavioural "kaise" vs creational "kaunsa"; aksar factory strategy select karti hai.
- Singleton strategy mein mutable per-request state mat rakho (thread-safety). Strategies stateless rakho.

## ☝️ Singleton: interview depth
- Live coding: `sealed` + `private` ctor + `static readonly Lazy<T>` + `Instance => _lazy.Value`. Proof: `Parallel.For` 100 calls, ctor count 1, sab `Assert.Same`.
- **`Lazy<T>` modes**: `None` (unsafe) · `PublicationOnly` (factory kai baar chal sakti, pehla jeetta, exception cache nahi) · **`ExecutionAndPublication`** (default, ek baar, **exception cache** = gotcha). `LazyInitializer.EnsureInitialized`, async ke liye `Lazy<Task<T>>`.
- **Static ctor / beforefieldinit**: explicit static ctor nahi = beforefieldinit (runtime pehle bhi init kar sakta hai); explicit static ctor = exact pehli access. Nested holder class = fully lazy. Static init fail = `TypeInitializationException`, type process ke liye permanently broken.
- Static class vs Singleton vs `AddSingleton`: interface, inheritance, lazy init, DI, testing, state: DI singleton sab mein jeetta hai; static class sirf stateless helpers ke liye.
- **State thread-safety**: creation safe ≠ state safe. `ConcurrentDictionary` (`GetOrAdd` factory 2 baar chal sakti → `Lazy` values), `Interlocked`, immutable snapshot swap (`FrozenDictionary`), `lock` (.NET 9 `Lock`), async mein `SemaphoreSlim`. Request data singleton field mein kabhi nahi.
- **Captive dependency**: singleton mein scoped (`DbContext`, `IOptionsSnapshot`) ❌. `ValidateScopes` + `ValidateOnBuild` (Development mein default ON; factory lambdas check nahi hote). Fix: `IServiceScopeFactory.CreateAsyncScope()` (BackgroundService har tick pe naya scope) ya `IDbContextFactory<T>`; options ke liye `IOptionsMonitor<T>`.
- Theek singletons: `IHttpClientFactory` (har call `CreateClient`), `IMemoryCache`, `IConfiguration`, `ILogger<T>`, `IOptionsMonitor<T>`, `JsonSerializerOptions`, `IConnectionMultiplexer`.
- **Scale-out**: singleton per container / per process (per AssemblyLoadContext). App Service 3 instances = 3 singletons → stale cache, local counters; restart/slot swap pe state gaya. Shared: Azure Cache for Redis (`IDistributedCache`, .NET 9 `HybridCache`); ek hi worker: distributed lock (Redis `LockTakeAsync`, Blob lease). Sticky sessions fix nahi.
- Gotchas: `AddSingleton<IA, Foo>()` + `AddSingleton<IB, Foo>()` = 2 Foo (forwarding se fix); `AddSingleton(new Foo())` container dispose nahi karta; manual `BuildServiceProvider()` = duplicate singletons (ASP0000).
- **Todna**: reflection (`Activator.CreateInstance(type, nonPublic: true)`), `RuntimeHelpers.GetUninitializedObject`, deserialization, clone. Guard: ctor mein `Interlocked.Exchange` flag (best-effort). Asli bachav: serialize mat karo (DTO), `ICloneable` nahi, DI singleton.
