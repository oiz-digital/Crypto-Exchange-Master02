---
name: Matching engine architecture
description: How the matching engine lib is structured and wired into the API server
---

The matching engine lives in `lib/matching-engine/` as a composite lib (emitDeclarationOnly).
EngineService (`artifacts/api-server/src/services/engine.service.ts`) is the singleton wrapper
with EventEmitter that dispatches BullMQ jobs for persistence.

WebSocket gateway (`artifacts/api-server/src/ws/gateway.ts`) attaches to the http.Server
(not app.listen) at path `/ws`. Channels: `orderbook:{SYMBOL}`, `trades:{SYMBOL}`, `user:orders`.

**Why:** Separating the pure matching logic into a lib keeps it testable and free of Express/BullMQ deps.
The EventEmitter bridge lets the engine stay ignorant of persistence/WS concerns.

**How to apply:** When adding new order types or execution policies, edit `lib/matching-engine/src/matcher.ts`
and emit new event types; don't add persistence code to the engine itself.

Routes in `orders.ts` do NOT import zod directly — use manual validation interfaces instead,
because `@workspace/api-server` doesn't list zod as a direct dependency (only via `@workspace/api-zod`).
