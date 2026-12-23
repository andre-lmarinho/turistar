# 0002. Send domain requests through tRPC, services, and repositories

- **Status:** Accepted
- **Since:** 2026-09-01 ([#492](https://github.com/andre-lmarinho/turistar/pull/492), [#495](https://github.com/andre-lmarinho/turistar/pull/495))

## Context

Budget, events, and snapshots each had their own API routes and client adapters, and the browser
reached data through more than one path. The goal was one transport boundary for every domain request.

## Decision

Domain requests from the browser go through one same-origin tRPC endpoint, `/api/trpc`, in layers:

```text
procedure (trpc/server/routers)  validates input with a schema and checks the viewer
  └─ service (features/*/services)  applies domain rules
       └─ repository (features/*/repositories)  is the only code that queries tables or calls RPCs
```

- Each feature has one router file, grouped under `public` for anonymous calls and `viewer` for signed-in
  calls. The input schemas live in the feature's `types.ts`, and its types are inferred from them.
- A service exists only where there are domain rules. Other procedures call the repository directly.
- The error formatter sends only the error code, so IDs and database details stay on the server.
- Server pages call services directly. They need no HTTP round trip.
- The browser uses `@trpc/tanstack-react-query`, so queries and mutations share the TanStack Query cache.

Route handlers under `/api` remain for the calls that proxy another service: Geoapify search and CARTO tiles.
Supabase Realtime stays a browser concern.

## Consequences

- Server and browser share types inferred from the router, without code generation.
- Biome forbids `features/` from importing `modules/` or `app/`, so the domain layer cannot depend on screens.
- A new domain request needs a procedure in the router of its feature, and a schema for its input.
