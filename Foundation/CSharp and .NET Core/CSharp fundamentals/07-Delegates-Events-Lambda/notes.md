# 07 - Delegates, Events & Lambda: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Shuruaat](./index.html) · [Delegates](./01-delegates.html) · [Events](./02-events.html) · [Lambda](./03-lambda.html)

Rishta yaad rakho: **Delegate** (method ka type-safe reference) → **Event** (delegate + sirf `+=`/`-=` ki permission) → **Lambda** (delegate ko value dene ka short tarika).

| Concept | Ek line mein | C# tools | Example |
|---|---|---|---|
| 🎯 Delegate | Method ko variable mein rakho, pass karo, baad mein call karo | `delegate`, `Func<>`, `Action<>`, `Predicate<>` | Callbacks, `RequestDelegate` middleware |
| 📢 Event | Publisher-subscriber; raise sirf owner class kare | `event`, `EventHandler<TEventArgs>`, `?.Invoke` | OrderPlaced → Email, Inventory |
| ➡️ Lambda | Inline anonymous function | `x => ...`, `static`, `Expression<Func<>>` | LINQ, Minimal APIs, EF Core queries |

## Delegates
- Delegate = **type-safe function pointer**. Signature match nahi to compile error.
- Andar se sealed class jo `System.MulticastDelegate` se aati hai (`Target` + `Method`).
- **Multicast**: `+=` add, `-=` remove, order mein chalte hain. Return value sirf **last** method ki.
- Ek handler ne exception phenka to **baaki nahi chalte**. Sab chahiye → `GetInvocationList()` + try/catch.
- Delegates **immutable**: `+=` naya delegate banata hai (`Delegate.Combine`).
- `Action` = void, `Func` = last type param return, `Predicate<T>` = bool. `Predicate<T>` aur `Func<T,bool>` alag types hain.
- `=` poori invocation list replace karta hai (isi liye events chahiye).

### Deep dive (interview depth)
- Generated class: sealed, `Invoke` / `BeginInvoke` / `EndInvoke`. Inherit nahi kar sakte (CS0644). Har delegate multicast-capable, reference type.
- `BeginInvoke` .NET Core / .NET 5+ pe **`PlatformNotSupportedException`** (runtime pe). Use `Task.Run(() => d())` ya `Func<Task>`.
- Khaali list = `null`. `-=` **last occurrence** hataata hai. Missing method ka `-=` = no-op.
- Field pe `+=` atomic **nahi** (read-combine-write). Field-like event ka add/remove `Interlocked.CompareExchange` loop se thread-safe.
- `GetInvocationList()` (.NET 9: `Delegate.EnumerateInvocationList`) → har handler ka result + per-handler try/catch.
- Variance: return covariant (`out`), params contravariant (`in`), sirf reference types. `Func<int>` → `Func<object>` ❌. `Predicate<int>` → `Func<int,bool>` ❌ (use `p.Invoke`).
- Custom delegate kab: `ref`/`out` (`delegate bool TryParser<T>(string s, out T v)`), `params`, meaningful naam (`RequestDelegate`), 16+ params.
- Equality: same Target + Method = equal; do identical lambdas kabhi equal nahi (isliye lambda `-=` fail).
- Perf: non-capturing lambda cached; capturing = closure + delegate har baar; instance method group = naya delegate (static method group C# 11 se cached); `DynamicInvoke` slow.
- ASP.NET Core: middleware = `Func<RequestDelegate, RequestDelegate>`, reverse order mein wrap (A(B(404))), order matters, `next` skip = short-circuit. Minimal API lambda → `RequestDelegateFactory` / .NET 8 Request Delegate Generator.

## Events
- Bahar se sirf `+=` / `-=`. `=` ya invoke kiya → **CS0070**.
- Standard signature: `(object? sender, TEventArgs e)`, raise karo `protected virtual OnXxx()` mein.
- Safe raise: `Evt?.Invoke(this, e)` (ek baar read + immutability = thread-safe).
- Event interface mein declare ho sakta hai (`INotifyPropertyChanged`), delegate field nahi.
- **Memory leak**: long-lived publisher (singleton/static) subscriber ko zinda rakhta hai. `Dispose()` mein `-=` karo.
- Lambda se subscribe kiya to reference variable mein rakho, warna `-=` kaam nahi karega.
- Web apps: scoped services + plain events = risky. Domain events / mediator (MediatR `INotification`) ya message broker use karo.

### Deep dive (interview depth)
- Field-like event = private delegate field + `add_X`/`remove_X`. Andar naam = field (invoke OK), bahar = event (CS0070).
- Custom add/remove: validation, duplicate rokna, forwarding, `EventHandlerList`. Uske baad apna field invoke karo (event naam → CS0079). Explicit interface event mein accessors zaroori (CS0071).
- Derived class base event raise nahi kar sakti → `protected virtual void OnXxx(e)`.
- EventArgs immutable (sab handlers same object paate hain); data nahi → `EventArgs.Empty`; feedback → `CancelEventArgs`; static event → sender `null`.
- Raise **synchronous**, raise karne wale thread pe; ek exception = baaki skip + publisher tak jaata hai. Raise ke beech `-=` current snapshot ko affect nahi karta.
- Async handler = `async void`: await nahi, exception = process crash. Fix: `event Func<T, Task>` + `GetInvocationList()` + `Task.WhenAll`. ⚠️ `await E?.Invoke()` sirf **last** handler ka Task.
- Static event = GC root → leak. `Dispose()` mein `-=`, `IDisposable`-returning subscribe APIs, ya weak events (`WeakEventManager`, `WeakReferenceMessenger`). Weak + capturing lambda = handler turant GC.
- Handler order contract nahi. Order chahiye → explicit workflow.
- Choose: event (simple in-memory) · `IObservable<T>`/Rx (streams, operators) · `Channel<T>` (async queue + backpressure) · MediatR (domain events) · Service Bus/Kafka (cross-service, durable).
- `INotifyPropertyChanged`: `[CallerMemberName]`, same value pe raise mat karo, dependent properties bhi notify.

## Lambda
- Expression lambda `n => n % 2 == 0` vs statement lambda `n => { ...; return ...; }`.
- Evolution: named method (C# 1) → anonymous method (C# 2) → lambda (C# 3).
- **Closure**: variable capture hota hai, value nahi. `for` loop gotcha → `3 3 3`. Fix: `int copy = i;`. `foreach` C# 5 se safe.
- `static` lambda (C# 9): capture ban, closure allocation nahi (CS8820 agar capture kiya).
- `Func<T,bool>` = compiled code. `Expression<Func<T,bool>>` = data (tree) → EF Core SQL banata hai. EF pe Func diya → poori table memory mein.
- Statement lambda expression tree nahi ban sakta (CS0834).
- C# 10: natural type `var f = (int x) => x * x;` (Func<int,int>), explicit return type, lambda attributes. `var f = x => x;` → CS8917.
- C# 12: default params `(int x, int step = 1) => x + step` aur `params` arrays.

### Deep dive (interview depth)
- Closure = compiler ki **display class** (`<>c__DisplayClass`): captured local → field, lambda → instance method. Heap allocation; variable ki lifetime = delegate ki lifetime.
- Non-capturing → `<>c` singleton + cached delegate. Sirf `this` → Target = this. Ek scope ke saare captures **ek class share** karte hain (chhota lambda bada data zinda rakh sakta hai).
- `for` + `Task.Run(() => F(i))` = same bug; `Parallel.For` safe (i parameter hai).
- LINQ deferred + capture: execution time ki value use hoti hai; side-effect lambda har enumeration pe dobara chalta hai. EF Core mein captured var = SQL parameter.
- Async lambda + `Action` (`List.ForEach`, events, timers) = `async void` ❌. Use `foreach`+`await`, `Task.WhenAll(items.Select(...))`, `Parallel.ForEachAsync`. `Task.Run(async () => ...)` OK (Func<Task> overload).
- Expression tree mein ❌: `{ }` (CS0834), assignment (CS0832), `?.` (CS8072), async, throw, patterns. `Expression.Lambda(...).Compile()` mehenga → cache karo; AOT pe interpreter.
- Discards `(_, _) =>` (C# 9; akela `_` normal naam). Explicit return type `int? (string s) => ...` (C# 10). Lambda attributes `[FromBody]`, `[Authorize]` (C# 10). C# 14: `(text, out result) => ...` bina types.
- Recursive lambda: `Func<int,int>? f = null; f = n => ... f!(n-1);` (warna CS0165). Better: local function.
- Local function vs lambda: local fn = generic, `yield`, recursion, declare-before-use nahi chahiye, no heap alloc (struct closure). Lambda = inline pass, expression tree.
- Lambda ✗: generic, `yield`, `ref`/ref-struct (`Span<T>`) capture.

## Big-picture (hub Q&A)
- Delegate = **type**, event = **member** (access control), lambda = **syntax** (value), interface = **contract**. Ek-method behaviour → Func/Action + lambda; notify → event; rich/testable dependency → interface.
- Observer pattern: event · `IObservable<T>`/`IObserver<T>` (Subscribe → `IDisposable`) · observer interface list · mediator · message bus.
- Leak ka common root: references (delegate Target, event list, closure).

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (real life ya project) → **E**dge/Benefit (kyun zaroori, trade-off).
