---
name: tsconfig types node
description: libs using Node builtins need explicit "types":["node"] in their own tsconfig
---

`tsconfig.base.json` has `"types": []` which suppresses auto-discovery of @types/* packages.
Any lib that uses Node.js builtins (e.g. `node:crypto`, `node:events`) must explicitly add:

```json
"types": ["node"]
```

to its own `tsconfig.json` compilerOptions, AND must have `@types/node` in its devDependencies.

**Why:** The empty types array in the base prevents accidental global pollution across the monorepo.
**How to apply:** Check this whenever a lib gets "Cannot find module 'node:*'" errors.
