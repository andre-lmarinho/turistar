# Modules

Modules compose screens from feature logic and [shared UI components](../ui/). [App Router pages](../app/) load initial data and pass it to the modules.

## Areas

| Area        | Responsibilities                                                 | Start here                                        |
| ----------- | ---------------------------------------------------------------- | ------------------------------------------------- |
| `auth`      | Login, signup, password recovery, and language selection         | [LoginView](auth/login-view.tsx)                  |
| `layout`    | App navigation, account settings, and sign-out                   | [AppBar](layout/AppBar.tsx)                       |
| `marketing` | Public navigation, footer, legal-page layout, and SEO markup     | [LegalArticle](marketing/layout/LegalArticle.tsx) |
| `planner`   | Board, trip, map, budget, activity editor, and member controls | [PlanIdView](planner/planid-view.tsx)             |
| `user`      | Dashboard, travel map, upcoming trip, and plan creation          | [DashboardView](user/dashboard-view.tsx)          |

## How screens use data

`DashboardView` and `AppBar` render on the server. Interactive forms and planner views use client components.

- The [planner page](../app/%28webapp%29/p/%5BplanId%5D/page.tsx) requests initial data from `PlanService`. It handles access errors before it renders `PlanIdView`.
- Client components call [tRPC](../trpc/README.md) for plan, member, and budget changes. [CreateTripDialog](user/components/CreateTripDialog.tsx) is the entry point for a new trip.
- [usePlannerDocument](planner/hooks/usePlannerDocument.ts) sends activity and day operations to [usePlanCollaboration](../features/events/hooks/usePlanCollaboration.ts). The feature hook applies local edits and synchronizes them with the server. [useDragHandlers](planner/hooks/useDragHandlers.ts) manages the drag preview.
- Auth screens call feature auth handlers. `AppBar` reads the current profile through a repository, and [AvatarMenu](layout/AvatarMenu.tsx) calls Supabase Auth to sign out.

## Making changes

Keep screen composition and interaction state in the relevant module. Put reusable UI in `src/ui`, shared utilities in `src/lib`, and domain behavior in the appropriate [feature](../features/README.md). Pages remain the entry point for route access decisions.

Tests live next to the code. For examples, use the [planner screen](planner/planid-view.test.tsx), [drag preview](planner/hooks/useDragHandlers.test.ts), and [login form](auth/login-view.test.tsx) tests.
For test commands, read [Checks](../../CONTRIBUTING.md#checks).
