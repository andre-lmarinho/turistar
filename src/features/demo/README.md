# Demo

The demo signs visitors into one shared account. Visitors can see changes from other visitors.

## How it works

- The login and signup screens call `demoSignIn` with the shared demo credentials.
- [`supabase/seed.sql`](../../../supabase/seed.sql) creates the demo profile, curated plans, expenses, and their saved baseline during a database reset.
- When the demo account opens its dashboard, the page calls `resetDemoIfStale`. If at least one hour passed since the last reset, the database restores the examples. It restores their URLs, itineraries, expenses, and owner membership. Other accounts cannot request the reset. There is no background scheduler.
- Rome started yesterday and Boipeba starts in 30 days. Seed and reset shift the dates and day labels together using `America/Bahia`, while preserving activity IDs and content.
- Visitors cannot read the baseline or the reset records. The database processes one reset at a time. The reset removes demo edits and new demo plans. It leaves trips from other accounts unchanged.
- If a reset returns an error, the dashboard still opens. The reset does not refresh an open session.
- `DemoGuideDialog` displays the intro and explains that the account is shared.

## Main files

| File                                                  | Responsibility                                   |
| ----------------------------------------------------- | ------------------------------------------------ |
| [demo.ts](lib/demo.ts)                                | Demo account identity and detection.             |
| [demoSignIn.ts](lib/demoSignIn.ts)                    | Shared-account sign-in through the auth handler. |
| [resetDemoIfStale.ts](lib/resetDemoIfStale.ts)        | Server-side reset request on dashboard entry.    |
| [DemoRepository.ts](repositories/DemoRepository.ts)   | Calls the `maybe_reset_demo` database function.  |
| [DemoGuideDialog.tsx](components/DemoGuideDialog.tsx) | Shared-account introduction.                     |

The [user dashboard page](../../app/%28webapp%29/u/%5Bslug%5D/page.tsx) requests the reset.

## Verify the examples

1. Open the local demo.
2. Open Rome and Boipeba. Rome includes today. Boipeba starts in the future.
3. Edit or delete an example.
4. After the reset interval, open the dashboard again. The example returns with its original content and URL.

Use a disposable local Supabase instance for the demo tests. The tests restore the examples after each case.

```sh
pnpm test:integration src/features/demo/repositories/DemoRepository.integration-test.ts
```

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Feature index](../README.md)
- [Database workflow](../../../CONTRIBUTING.md#database-workflow)
