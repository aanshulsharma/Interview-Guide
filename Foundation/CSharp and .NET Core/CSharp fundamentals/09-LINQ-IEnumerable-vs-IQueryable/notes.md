# 09 - LINQ: IEnumerable vs IQueryable: Quick Revision (Hinglish)

> Poora lesson browser mein kholo (Live Server se). Har click pe agli line aati hai.
> [Shuruaat](./index.html) · [LINQ Basics](./01-linq-basics.html) · [IEnumerable vs IQueryable](./02-ienumerable-vs-iqueryable.html)

Yaad rakhne ki trick: **"IEnumerable = ghar mangwao phir chhaanto, IQueryable = dukaan pe hi chhaant ke bhejo"**.

## LINQ Basics
| Cheez | Ek line mein |
|---|---|
| LINQ | Language ke andar type-safe query, `System.Linq` ke extension methods |
| Query vs Method syntax | Performance same. Compiler query syntax ko method calls mein badalta hai |
| Deferred | `Where`, `Select`, `OrderBy`, `GroupBy`, `Skip/Take`: enumerate hone pe chalte hain |
| Immediate | `ToList`, `ToArray`, `ToDictionary`, `Count`, `Sum`, `Any`, `First`, `Single`: turant chalte hain |
| Select vs SelectMany | One-to-one vs one-to-many + flatten |
| Any vs Count() > 0 | `Any` short-circuit karta hai (DB mein `EXISTS`) |

| Method | 0 match | 2+ match |
|---|---|---|
| `First` | 💥 | pehla |
| `FirstOrDefault` | default | pehla |
| `Single` | 💥 | 💥 |
| `SingleOrDefault` | default | 💥 |

## IEnumerable vs IQueryable
| Point | IEnumerable&lt;T&gt; | IQueryable&lt;T&gt; |
|---|---|---|
| Methods | `Enumerable` | `Queryable` |
| Lambda | `Func<T,bool>` | `Expression<Func<T,bool>>` |
| Chalta kahan hai | App memory | DB (provider SQL banata hai) |
| Use | List, cache, loaded data | EF Core, bade tables |

## Ye zaroor yaad rakho
- `IQueryable<T> : IEnumerable<T>`. **Static type** decide karta hai kaunsa `Where` chalega.
- `ToList()`/`AsEnumerable()` = boundary. Pehle wala SQL, baad wala memory. **Materialize as late as possible.**
- Same query 2 baar enumerate = 2 baar execution (DB pe 2 round-trips). Reuse karna hai to ek baar `ToList()`.
- Custom C# method `Where` mein → EF Core: "could not be translated" exception.
- `q.ToQueryString()` se generated SQL dekho.
- N+1 fix: `Include` ya `Select` projection; bahut collections pe `AsSplitQuery()`.
- Read-only query → `AsNoTracking()`. Update karna hai → tracking chahiye.
- Repository: andar IQueryable, bahar materialized DTOs (balanced answer).
- Web API mein `ToListAsync` + `CancellationToken`.

## Jawab dene ka formula: D-E-E
**D**efinition (1 line) → **E**xample (EF Core query, generated SQL) → **E**dge/Benefit (network, memory, DB load).

## 🔬 Deep Dive: LINQ Basics (naye points)
- **Left join** = `GroupJoin + SelectMany + DefaultIfEmpty()` (query: `join d in depts on e.Dept equals d.Code into dg from d in dg.DefaultIfEmpty()`). Projection mein `d?.Head` se null handle. .NET 10: `LeftJoin`/`RightJoin`.
- **Zip**: position-wise jodna, length = sabse chhoti sequence. `sales.Zip(sales.Skip(1), (a, b) => b - a)`.
- **OfType vs Cast**: OfType galat type/null skip karta hai; Cast mismatch pe `InvalidCastException` (enumerate pe), aur numeric conversion nahi karta.
- **ToLookup vs GroupBy**: ToLookup immediate, `ILookup`, O(1), missing key = empty (exception nahi). GroupBy deferred (+ buffering).
- **Set ops**: Concat = UNION ALL, Union = UNION, Intersect, Except (sab distinct). Custom class → Equals/GetHashCode/record/comparer ya `*By` (.NET 6; `ExceptBy`/`IntersectBy` ka 2nd arg keys hai).
- **Modern**: .NET 6 `MinBy/MaxBy/DistinctBy/Chunk/FirstOrDefault(default)/TryGetNonEnumeratedCount`, .NET 7 `Order()`, .NET 9 `CountBy/AggregateBy/Index()`.
- **let / into**: let → `Select(x => new { x, v })` (transparent identifier). into = query continuation (group ke baad HAVING jaisa). `join` sirf `equals`.
- **Iterators**: `yield return` → compiler state machine. Call pe body nahi chalti, har `MoveNext()` agle yield tak. Eager validation = wrapper + local function iterator.
- **Streaming**: Where/Select/Take/Skip/Concat/Zip. **Buffering**: OrderBy/ThenBy/GroupBy/Reverse/ToLookup. Join/Except: inner buffer, outer stream.
- **Null/empty**: FirstOrDefault = `default(T)` (int → 0). `Max/Average` empty pe throw, `Sum` = 0. Trick: `Max(x => (int?)x)`.
- **Perf**: `Any()` > `Count() > 0`; `.Count` property; materialize once; HashSet for Contains; `MinBy` instead of sort. **PLINQ** sirf CPU-bound + bada data; order nahi (AsOrdered); shared state = race; I/O ya EF ke liye nahi.
- **Tricky outputs**: closure variable capture karta hai, value nahi; 3 enumerations = 3× lambda calls; `SingleOrDefault` 2 items pe bhi throw; `OrderBy().OrderBy()` pehla sort overwrite.

### Coding round cheat sheet
| Sawal | LINQ |
|---|---|
| 2nd highest salary | `Select(e => (decimal?)e.Salary).Distinct().OrderByDescending(s => s).Skip(1).FirstOrDefault()` |
| Top N per group | `GroupBy(e => e.Dept).SelectMany(g => g.OrderByDescending(e => e.Salary).Take(n))` |
| Dept-wise count | `GroupBy(e => e.Dept).Select(g => new { g.Key, Count = g.Count() })` / `.CountBy(e => e.Dept)` |
| Duplicates | `GroupBy(x => x).Where(g => g.Count() > 1).Select(g => g.Key)` |
| Frequency | `GroupBy(c => c).ToDictionary(g => g.Key, g => g.Count())` / `CountBy` |
| Flatten | `SelectMany(x => x)` |
| Pagination | `OrderBy(...).Skip((page - 1) * size).Take(size)` |

## 🔬 Deep Dive: IEnumerable vs IQueryable (naye points)
- **Expression tree**: `x => x.Price > 100` = `LambdaExpression` → `BinaryExpression(GreaterThan)` → `MemberExpression(Price)` (on `ParameterExpression x`) + `ConstantExpression(100)`. Immutable; `Compile()` mehenga (cache karo). `?.`, statement body allowed nahi.
- **IQueryProvider**: `CreateQuery` (Where/Select: tree bada karo) vs `Execute` (Count/First: abhi chalao). Provider `ExpressionVisitor` se tree → SQL. Captured variable → SQL parameter. Tree shape se query cache.
- **Client evaluation**: EF Core 3+ untranslatable = `InvalidOperationException`; sirf top-level `Select` mein client methods allowed. Fix: translatable expression, reusable `Expression<Func<>>`, ya filter ke baad `AsEnumerable`.
- **Include/ThenInclude** (filtered include EF 5+). 2+ collections = cartesian explosion → `AsSplitQuery()` (zyada round-trips, consistency trade-off). Read APIs: `Select` DTO projection (Include ignore hota hai, no over-fetching).
- **N+1 deeper**: lazy loading + serializer, ya loop mein `CountAsync`. Fix: projection mein aggregate, ya `ids.Contains(...)` batch + dictionary.
- **Async**: `ToListAsync` = buffer; `AsAsyncEnumerable()` + `await foreach` = stream (bada export). Plain `AsQueryable()` pe `ToListAsync` fail.
- **Compiled queries**: `EF.CompileAsyncQuery((Db db, int id) => db.Products.FirstOrDefault(p => p.Id == id))` hot path ke liye.
- **Tracking**: default (identity map, same instance), `AsNoTracking` (fast, duplicate instances), `AsNoTrackingWithIdentityResolution` (no tracking + same instance).
- **Pagination**: Skip/Take (simple, deep pages slow, inserts pe unstable) vs keyset `Where(p => p.Id > lastId).OrderBy(p => p.Id).Take(n)` (index seek, stable).
- **Raw SQL**: `FromSql($"... {x}")`, `SqlQuery<T>`, `ExecuteSqlAsync` = parameterized, safe. `FromSqlRaw` + string concat/interpolation = SQL injection.
- **Return types**: input generous (`IEnumerable<T>`), output honest (`IReadOnlyList<T>` / `IAsyncEnumerable<T>`). Entity navs = `ICollection<T>`. Live `IQueryable` bahar mat do.
- **Tricky**: `IEnumerable<T> q = db.Products; q.Count(pred)` = `SELECT *` bina WHERE; har terminal operator = naya round-trip; tracked query bhi DB hit karti hai (sirf `Find` skip karta hai).
