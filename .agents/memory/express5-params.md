---
name: Express 5 req.params typing
description: req.params values are typed as string | string[] in Express 5, not string
---

In Express 5 (with @types/express), `req.params["key"]` is typed as `string | string[]`,
not `string`. Drizzle `eq()` and most string APIs reject `string[]`.

**Why:** Express 5 changed the ParamsDictionary type to allow array values for wildcard routes.

**How to apply:** Always extract params with `String(req.params["key"])` — it collapses both
cases to `string`. Never use `req.params["key"]!` — that only strips undefined, not string[].
