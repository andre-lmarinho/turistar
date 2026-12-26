# 0004. Ban `useEffect` outside external-system sync

- **Status:** Accepted
- **Since:** 2026-12-18 ([#660](https://github.com/andre-lmarinho/turistar/pull/660))

## Context

The code had 27 `useEffect` calls. Most of them copied state into other state, loaded data by hand,
or moved focus after a render. Those effects run after paint, add a render, and are a common source
of stale-closure and ordering bugs.

## Decision

A Biome plugin, [`no-use-effect.grit`](../../biome-plugins/no-use-effect.grit), fails lint on
`useEffect` and `React.useEffect`. Each case has a replacement:

| Case                            | Instead                                             |
| ------------------------------- | --------------------------------------------------- |
| Focus or scroll after an action | A ref callback, or `flushSync` in the event handler |
| Loading data                    | `useQuery`                                          |
| Document title                  | `<title>` in the component                          |
| Redirect                        | `redirect()` in the server page                     |
| Reset state when a prop changes | Adjust state during render                          |

An effect stays only to sync with an external system, such as the Realtime channel, Leaflet, or
PostHog. Each one carries a `biome-ignore` comment that says which system.

## Consequences

- Few effects remain, each with its reason written next to it.
- A new effect needs a reviewer to accept the `biome-ignore` and its reason.
- Contributors used to effects for derived state need the table above.
