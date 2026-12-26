# Glossary

The words the code, the database, and the interface use for the same things. Where the interface and
the code differ, the entry says both.

| Term                | Meaning                                                                                                        | In code                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Plan**            | A trip: destination, dates, title, cover image, and owner. The interface says "trip".                          | `plans`, `features/plan`, `PlanService`      |
| **Planner**         | The screen that edits one plan, with the board, trip, map, and budget views.                                   | `modules/planner/planner-view.tsx`           |
| **Day**             | One date of the trip. Its ID is the ISO date.                                                                  | `DayPlan` in snapshot `state.days`           |
| **Activity**        | One item on a day, with a start time, duration, address, description, and cost. It keeps its ID when it moves. | `Activity`, `features/activity`              |
| **Idea**            | An activity that has no day yet. Its cost stays out of the budget until it gets one.                           | `Itinerary.ideas`, `IDEAS_ID`                |
| **Vote**            | A person's wish to do an idea. Ideas with more votes come first. It stays when the idea gets a day.            | `Activity.votes`, `useVoting`                |
| **Stay**            | An activity with nights: where people sleep. It shows on every day from check-in to check-out.                 | `Activity.nights`, `splitStays`              |
| **Transport**       | An activity with a kind of transport and two ends. It goes in its day in the order of its time.                | `Activity.transport`, `routeOf`              |
| **Operation**       | One itinerary change, such as `activity.updated`, before the server stores it.                                 | `PlanOperation`                              |
| **Event**           | An operation the server stored, with a version.                                                                | `plan_events`, `EventRecord`                 |
| **Version**         | The count of events stored for a plan. Each event gets the next one.                                           | `version`, `baseVersion`                     |
| **Snapshot**        | The days and activities as of one version, so a reader need not replay every event.                            | `plan_snapshots`, `Snapshot`                 |
| **Confirmed state** | The days as the server last confirmed them.                                                                    | `confirmed` in `usePlanCollaboration`        |
| **Pending edit**    | An operation the browser shows but the server has not confirmed yet. It survives a reload.                     | `pending` in `usePlanCollaboration`          |
| **Expense**         | A cost that is not an activity, for one day or the whole trip. The budget adds activity costs to expenses.     | `budget_entries`, `Entry`, `features/budget` |
| **Member**          | A person a plan is shared with.                                                                                | `plan_members`, `features/members`           |
| **Tier**            | A member's role: `admin` manages members, `member` edits the trip.                                             | `ShareTier`                                  |
| **Owner**           | The creator of the plan, or whoever it passed to when they left. Only the owner deletes it.                    | `plans.user_id`                              |
| **Viewer**          | The signed-in person making a request.                                                                         | `getViewer`, the `viewer` tRPC router        |
| **Profile**         | A person's display name, avatar, and username.                                                                 | `profiles`, `features/profile`               |
| **Slug**            | A URL name. A profile's slug is its username and dashboard address. A plan's slug names it in a URL.           | `profiles.slug`, `plans.public_slug`         |
| **Dashboard**       | A person's list of trips and travel map.                                                                       | `/u/[slug]`, `modules/dashboard`             |
| **Demo**            | The shared account visitors enter without signing up. It resets to a curated baseline.                         | `features/demo`, `maybe_reset_demo`          |
