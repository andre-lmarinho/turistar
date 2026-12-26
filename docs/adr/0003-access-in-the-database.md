# 0003. Enforce access in the database with the viewer's session

- **Status:** Accepted
- **Since:** 2025-11-28 ([#315](https://github.com/andre-lmarinho/turistar/pull/315))

## Context

Trips are shared between owners, admins, and members, and each tier may do different things. A check
that lives only in application code can be skipped by a new route, a new procedure, or a mistake.

## Decision

Most database access runs with the viewer's own Supabase session, so row-level security applies to every query.

- Policies and database functions such as `append_plan_events` check membership and tier.
  Services and procedures check too, but they are not the only guard.
- Everyone on a trip can edit its itinerary, expenses, and details. Owners and admins manage
  membership. Only owners delete a plan.
- `public_slug` names a plan in a URL. It does not grant access, and anonymous plan access was removed.
- The privileged client is a narrow exception: a server-only helper uses it to answer whether a
  username is available, and it returns only a boolean.
  Since [#721](https://github.com/andre-lmarinho/turistar/pull/721), it also deletes the photos of a deleted trip.

## Consequences

- A query that forgets an access check still returns only the rows the viewer may see.
- Access rules live in SQL migrations, and testing them needs a running database. The
  `database-integration` workflow resets a local Supabase, lints the schema, and runs `pnpm test:integration`.
- Some rules exist twice, in a policy and in a service, and both must change together.
