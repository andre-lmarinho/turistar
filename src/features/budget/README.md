# Budget

A plan can have a stored budget value and separate expense entries. Each expense entry has a category and an optional trip day. Without a day, the expense covers the whole trip.
A database trigger moves the days of expenses when the trip dates change, with the same rule as activities.
The [budget view](../../modules/planner/views/BudgetView/index.tsx) adds activity costs to those entries for its totals.
The stored plan budget does not contribute to these totals.

## Main files

| File                                                    | Responsibility                 |
| ------------------------------------------------------- | ------------------------------ |
| [BudgetService.ts](services/BudgetService.ts)           | Budget and expense operations. |
| [BudgetRepository.ts](repositories/BudgetRepository.ts) | Reads and writes budget data.  |
| [types.ts](types.ts)                                    | Expense and category types.    |

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Activity](../activity/README.md)
- [Feature guide](../README.md)
