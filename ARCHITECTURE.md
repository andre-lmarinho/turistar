# Architecture

Turistar uses one Next.js App Router application. Pages load initial data. Modules compose the screens.
Features own domain rules and data access. The browser sends edits through tRPC and receives itinerary events through Supabase Realtime.

For setup, tests, and deployment, read [Contributing](CONTRIBUTING.md). The reasons behind the main
choices are in the [decision records](docs/adr/README.md), and the domain words are in the [glossary](GLOSSARY.md).

## Domain model

| Concept          | Meaning and storage                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Plan             | Trip owner, destination, dates, title, and cover image in `plans`.                                                        |
| Day and activity | Ordered itinerary content in snapshot `state.days`. A day's ID is its ISO date. Activities keep their IDs when they move. |
| Idea             | An activity without a day, in snapshot `state.ideas`. A day ID of `ideas` in an operation means this list.                |
| Event            | An itinerary operation stored in `plan_events`, with an event ID and a version scoped to the plan.                        |
| Snapshot         | Itinerary state and the version it represents in `plan_snapshots`.                                                        |
| Expense          | A separate record in `budget_entries`. The budget view also includes activity costs.                                      |
| Membership       | A user's `admin` or `member` tier in `plan_members`. The owner, in `plans.user_id`, is always an `admin`.                 |
| Profile          | Display name, avatar, and unique dashboard slug in `profiles`, associated with an Auth user.                              |

Snapshots contain days, activities, and ideas. The database functions read only the days, so an idea never counts in the trip dates, the budget, the dashboard, or an invite. Budget entries, membership, and profiles use separate tables.
A profile keeps the path of its photo, not an address. An activity does the same for a photo that someone added, which shows instead of the photo of its place.
`src/lib/storage` is the only code that knows which service holds the files.
The change that takes a photo out of the itinerary also deletes its file, and a deleted trip deletes its folder.
The database also retains `plans.budget`. It does not contribute to the totals, which add activity costs to budget entries.
`plans.currency` only chooses the symbol of every amount in the trip. A new trip takes it from the language of its creator, and a change converts nothing.
An entry without a day covers the whole trip. When the trip dates change, a database trigger moves entries by the same rule as activities.

## Code map

| Location                       | Responsibility                                                         |
| ------------------------------ | ---------------------------------------------------------------------- |
| [`src/app`](src/app)           | Pages, layouts, and HTTP route handlers.                               |
| [`src/modules`](src/modules)   | Auth, planner, dashboard, shell, and marketing compositions.           |
| [`src/features`](src/features) | Domain types, operations, hooks, services, and repositories.           |
| [`src/trpc`](src/trpc)         | API context, routers, and procedures.                                  |
| [`src/supabase`](src/supabase) | Browser, server, and privileged clients plus generated database types. |
| [`src/ui`](src/ui)             | Reusable UI components and styling.                                    |
| [`src/lib`](src/lib)           | Shared errors, environment configuration, paths, and security headers. |
| [`src/i18n`](src/i18n)         | Locale resolution and translation catalogs.                            |
| [`supabase`](supabase)         | Migrations, local configuration, and the demo account.                 |

Modules can use multiple features. [Biome rules](biome.json) prevent features from importing modules or routes.

Each feature uses the same folders, and only the ones it needs:

| Folder          | Holds                                                                                   |
| --------------- | --------------------------------------------------------------------------------------- |
| `types.ts`      | The feature's schemas, and the domain types inferred from them.                         |
| `lib/`          | Helpers that are neither a service nor a repository: validation, ordering, and session. |
| `repositories/` | The only code that queries tables or calls database functions.                          |
| `services/`     | Domain rules on top of repositories, and calls to Supabase Auth or external APIs.       |
| `hooks/`        | Browser state for the feature, such as the itinerary queue or place search.             |
| `components/`   | A domain widget that several modules share, such as `DestinationField`.                 |

A component used by one module lives in that module.

Server pages can call services directly. The browser sends domain requests through tRPC and uses Supabase Auth to sign in.

## Loading a plan

1. The [planner page](src/app/%28app%29/p/%5BplanId%5D/page.tsx) resolves the viewer and calls
   [`PlanService.getPlannerExperience`](src/features/plan/services/PlanService.ts).
2. The service finds the plan by UUID or slug. It checks ownership or membership before it loads the snapshot and budget entries.
   If the snapshot has no days, the service builds days from the plan dates.
3. [`PlannerView`](src/modules/planner/planner-view.tsx) receives the initial data and composes the board,
   trip, map, budget, and editing dialogs.
4. [`usePlannerDocument`](src/modules/planner/hooks/usePlannerDocument.ts) connects itinerary actions to
   the collaboration hook, which loads current state and subscribes to new events.

The dashboard uses the same service to list the user's trips. The service calls `create_full_plan` for a new trip.
The database function saves the plan, a snapshot with its empty days, and its creator as owner and admin. The columns
and constraints keep every plan complete: it always has a title, a destination, dates, and at least one day. An optional Wikidata lookup can supply a cover image.

## Editing an itinerary

```mermaid
flowchart TD
    UI[Planner views and dialogs] --> Document[usePlannerDocument]
    Document --> Queue[usePlanCollaboration: confirmed state and pending edits]
    Queue --> API[tRPC viewer.events.append]
    API --> Service[appendEvents]
    Service --> Repository[EventsRepository]
    Repository --> RPC[append_plan_events RPC]
    RPC --> DB[(plan_events and plan_snapshots)]
    DB --> Realtime[Supabase Realtime]
    Realtime --> Queue
    API -->|confirmed events| Queue
    Queue -->|projected days| UI
```

An activity edit becomes an operation such as `activity.updated`. The browser assigns an ID and adds the operation to the queue.
The browser applies pending operations to confirmed state for display. The server builds the next snapshot.
The append RPC checks access and the base version. It saves the events and snapshot in one transaction.

The browser processes events from HTTP and Realtime in version order. For conflicts or gaps, the browser requests missing events.
If a write returns an error, the edit remains pending. The user can retry or discard it.
The browser also stores pending edits on the device, so a reload does not remove them.

These rules apply to itinerary days, activities, and ideas. Plan metadata, expenses, and members use their own
tRPC procedures and repositories. See [Events](src/features/events/README.md) for ordering, retries,
recovery, and known limits.

## Opening a trip without internet

The trip in progress opens without internet, and nobody has to ask for it. The planner and the dashboard tell
[`sw.js`](public/sw.js) which trip that is, and the service worker keeps its page and code. It runs only in production.
It prefers the network and shows the kept page when a request fails, the server returns an error, or 4 seconds pass.
Other addresses lead to the kept trip. A page that redirects or returns 4xx removes it, because the person lost access.
The itinerary has a newer copy in `localStorage`, described in [Events](src/features/events/README.md#without-internet).
Photos and map tiles come from the browser's own cache, so some can be missing.

## Authentication and permissions

- [`proxy.ts`](src/proxy.ts) refreshes session cookies and sets a Content Security Policy nonce.
- Pages resolve the viewer and enforce route access. The planner page redirects visitors without a session to login.
  The planner service checks that the viewer owns the plan or belongs to it.
- Authenticated tRPC procedures check the viewer. Services, database RPCs, and row-level security
  enforce access to the requested resources.
- Everyone on a trip can edit its itinerary, expenses, and details. Owners and admins manage membership. Only owners can delete a plan.
- An invite link lets anyone who has it see the itinerary and join as a member. The token is the credential: `get_plan_invite` returns only the fields that a visitor may see, without costs or notes. Admins create the link and turn it off, and removing a member turns it off too.
- An email address adds an existing account. When an owner leaves, ownership passes to the oldest remaining admin. Without one, the owner cannot leave.
- A database trigger creates the profile in the signup transaction. Signup fails if the username is invalid or taken.
- `public_slug` identifies a plan in a URL. It does not grant access.
  The [visibility migration](supabase/migrations/20260904213539_remove_is_public_from_plans.sql) removed anonymous plan access.

Most database access uses the viewer's Supabase session. The server uses the privileged client
in two cases only: to answer whether a username is available, and to delete the photos of a trip that was deleted.

## External services and demo

- **Search:** Browser hooks call `/api/places/*`. Destinations come from Geoapify. Places in a trip come from Geoapify and
  from the Wikipedia of the visitor's language, which adds well-known names and photos. The search stays within 40 km of the
  destination, and looks further only when nothing there matches. Wikipedia needs no key, but allows 200 requests a minute
  only to an app that names its address, so the requests carry `NEXT_PUBLIC_SITE_URL`. Without Wikipedia, the search uses
  Geoapify alone. Plan cover lookup can also request an image from Wikidata.
- **Highlights:** `/api/places/highlights` suggests what to see, do and eat within 15 km of a destination. The guides of the
  English Wikivoyage choose the places. Wikipedia puts the famous ones first, with a photo and a translated name, and Wikidata
  translates other names. Geoapify adds the closest places where the guides have few. Each source can fail without the others.
  The planner shows them in `ExploreDialog`.
- **Maps:** Leaflet shows the activities. `/api/tiles/*` requests CARTO tiles with a server-side key.
- **Analytics:** the optional [PostHog provider](src/app/PostHogProvider.tsx) records page views,
  duration, and signed-in account IDs. Configuration is listed in [Contributing](CONTRIBUTING.md#configuration).
- **Demo:** [`src/features/demo`](src/features/demo) signs visitors into a shared account that plans
  with three companions, who are accounts without a sign-in. Migrations hold the trips in `demo_baseline`, which is the only
  copy of the content. [`/demo`](src/app/(auth)/demo/page.tsx) is the public link:
  it enters the account and opens the Rome trip. On `/demo` and demo dashboard entry, `maybe_reset_demo` restores it
  when at least an hour has elapsed since the last reset. The reset is best-effort on entry, with no
  background scheduler. It also shifts the trip dates, which puts Rome in progress, Boipeba in the future, and Lisbon in the past.

## Working with the database

[`supabase/migrations`](supabase/migrations) contains the database history, including RPCs and access policies.
[`schema.supabase.sql`](supabase/schema.supabase.sql) is a reference. Do not use it to install the schema.
[`seed.sql`](supabase/seed.sql) creates the local demo account. The Supabase CLI generates [`src/supabase/types.ts`](src/supabase/types.ts).

The [database workflow](CONTRIBUTING.md#database-workflow) gives commands for migrations, resets, and type generation.
