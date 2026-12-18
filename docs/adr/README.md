# Architecture decision records

Each record explains one decision that shapes the code: the problem, the choice, and what it costs.
The records were written after the decisions, from the code and the pull requests that made them.

| ADR                                        | Decision                                                      | Since      |
| ------------------------------------------ | ------------------------------------------------------------- | ---------- |
| [0001](0001-itinerary-as-events.md)        | Save itinerary edits as versioned events                      | 2025-09-27 |
| [0002](0002-trpc-services-repositories.md) | Send domain requests through tRPC, services, and repositories | 2026-09-01 |
| [0003](0003-access-in-the-database.md)     | Enforce access in the database with the viewer's session      | 2025-11-28 |
| [0004](0004-ban-use-effect.md)             | Ban `useEffect` outside external-system sync                  | 2026-12-18 |
| [0005](0005-component-folders.md)          | Colocate component files and name them after the component    | 2026-12-18 |

To add a record, copy the shape of an existing one: Status, Context, Decision, Consequences. Number it
after the last one, and add it to this table. A record is not edited once a later one replaces it. The
new record says which one it supersedes.
