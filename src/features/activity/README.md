# Activity

This feature defines itinerary days and activities. It also supplies default values for drafts.

## How it works

- A `DayPlan` uses an ISO date as its ID and contains a label and activities. Activity IDs stay stable when activities move between days.
- Day helpers build the initial empty itinerary from trip dates.
- The [planner module](../../modules/README.md) renders cards and editors.
- The [event reducer](../events/README.md) applies changes to days and activities.

## Main files

| File                                     | Responsibility                                           |
| ---------------------------------------- | -------------------------------------------------------- |
| [types.ts](types.ts)                     | `Activity` and `DayPlan`.                                |
| [dayOperations.ts](lib/dayOperations.ts) | Date labels and initial days.                            |
| [placeholders.ts](lib/placeholders.ts)   | Activity IDs, draft defaults and placeholder detection.  |
| [schedule.ts](lib/schedule.ts)           | Start/end time and duration calculations for activities. |

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Feature guide](../README.md)
