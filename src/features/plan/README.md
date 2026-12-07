# Plan

This feature controls plan access, supplies data to the planner and dashboard, and saves changes to plan details.

## How it works

- A page supplies the viewer to `createPlanService`. `getPlannerExperience` finds the plan by ID or slug. The viewer must own the plan or belong to it.
- The service reads the latest itinerary snapshot and expense entries. If the snapshot has no days, the service builds days from the plan dates.
- The [planner module](../../modules/README.md) receives that initial data. Later activity and day edits use [events](../events/README.md).
- Creation saves the owner, dates and destination metadata. A best-effort Geoapify/Wikidata lookup supplies the cover image.
- The dashboard cards show the latest 50 plans. The destination map uses all plan summaries.
- Members can update plan metadata. Only the owner can delete a plan.

## Main files

| File                                                  | Responsibility                                   |
| ----------------------------------------------------- | ------------------------------------------------ |
| [PlanService.ts](services/PlanService.ts)             | Access checks and plan workflows.                |
| [createPlanService.ts](services/createPlanService.ts) | Wires repositories, snapshot service and viewer. |
| [PlanRepository.ts](repositories/PlanRepository.ts)   | Plan queries and database operations.            |
| [tripNameSuggestion.ts](lib/tripNameSuggestion.ts)    | Pure date-based trip name suggestion rules.      |
| [helpers.ts](lib/helpers.ts)                          | Initial days from stored dates.                  |

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Snapshots](../snapshots/README.md)
- [Members](../members/README.md)
- [Feature guide](../README.md)
