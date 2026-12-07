# Budget

Owns the plan's budget value and manually recorded expense entries.

## How it works

- Each plan has a budget value and can contain categorized expense entries.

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
