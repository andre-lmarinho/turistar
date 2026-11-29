# Contributing

Start with the [README](README.md) for the current product, [Product](PRODUCT.md) for product direction,
[Architecture](ARCHITECTURE.md) for the system model, and [Infrastructure](INFRASTRUCTURE.md) for
runtime dependencies and delivery. This guide covers development, checks, and repository maintenance.

## Local development

### Prerequisites

- Node.js matching [`.nvmrc`](.nvmrc); supported versions are declared in [`package.json`](package.json).
- pnpm matching `packageManager` in `package.json`.
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), installed
  as a project dependency by `pnpm install`. The CLI version is pinned in `package.json` so all
  developers use the same version.
- A running Docker-compatible container runtime for local Supabase.

### Setup

From the repository root:

```sh
pnpm install
cp .env.example .env.local
pnpm exec supabase start
```

Complete [Configuration](#configuration), then run:

```sh
pnpm dev
```

This starts or reuses Supabase, applies pending local migrations, and starts Next.js. Use
[http://127.0.0.1:3000](http://127.0.0.1:3000) to match the Auth origin in
[`supabase/config.toml`](supabase/config.toml). Local Studio runs on port 54323; captured emails are
available on port 54324. Local email confirmation is disabled in the checked-in configuration.

Create an account or use the demo entry on the auth screens. The seed creates the shared demo account
and trips. If an existing local database lacks seed data, the [reset command](#database-workflow)
recreates it and removes local changes.

### Common setup issues

| Symptom                                | Check                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------ |
| `supabase` cannot start containers     | Start the Docker-compatible container runtime.                           |
| Username availability fails            | Set the local `SUPABASE_SERVICE_ROLE_KEY` and restart Next.js.           |
| Place search or map tiles fail         | Set `GEOAPIFY_KEY` or `CARTO_KEY`, respectively.                         |
| Auth emails return to the wrong origin | Match the browser origin with Supabase's site URL and allowed redirects. |
| Database objects are missing           | Run `pnpm db:migrate`; use a reset only if local data can be discarded.  |

## Configuration

Copy [`.env.example`](.env.example) and edit `.env.local`. Obtain local Supabase values with:

```sh
pnpm exec supabase status -o env
```

This command includes credentials. Copy the needed values into `.env.local`; keep the output out of
logs, issues, and commits. Use the key from your running local stack, not a hosted project's key.

| Variable                            | Used for                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`          | Browser and server connection to Supabase.                                         |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`     | Public client key; row access is controlled by the viewer's session and RLS.       |
| `SUPABASE_SERVICE_ROLE_KEY`         | Server-only username availability lookup with privileged access.                   |
| `GEOAPIFY_KEY`                      | Server-side destination search, place details, and geocoding.                      |
| `CARTO_KEY`                         | Server-side map tile requests.                                                     |
| `NEXT_PUBLIC_POSTHUG_PROJECT_TOKEN` | Optional browser analytics; leave blank to disable. The spelling matches the code. |
| `NEXT_PUBLIC_POSTHUG_HOST`          | Optional analytics endpoint read by the current provider.                          |
| `NEXT_PUBLIC_SITE_URL`              | Explicit server-side URL origin for absolute links where the URL helper is used.   |

The example file lists `NEXT_PUBLIC_POSTHOG_HOST`, but the current
[provider](src/lib/analytics/PostHogProvider.tsx) reads `NEXT_PUBLIC_POSTHUG_HOST`; use the latter when
configuring a host. Production SEO metadata uses a separate fixed origin in
[`siteUrl.ts`](src/lib/urls/siteUrl.ts). Changing `NEXT_PUBLIC_SITE_URL` alone does not replace it.

Restart Next.js after changing environment variables. Never expose the service-role key through a
`NEXT_PUBLIC_` variable. Keep analytics disabled for local work unless you need to verify it.

## Checks

The scripts in [`package.json`](package.json) are the command reference. The usual checks are:

```sh
pnpm lint
pnpm typecheck:ci
pnpm test
```

`typecheck:ci` generates Next.js route types and checks the whole TypeScript project. Biome handles
supported source formats; Markdown still needs a review of links, examples, and factual accuracy.

For a focused unit suite or source-file check:

```sh
pnpm exec vitest run src/features/plan/services/PlanService.test.ts
pnpm exec biome check src/features/plan/services/PlanService.ts
```

Use `pnpm exec vitest run <path>` for file selection. Unit and component tests live alongside source as
`.test.ts` or `.test.tsx`. [`vitest.config.ts`](vitest.config.ts) enables coverage when `CI=true` and
sets the enforced thresholds. The [CI workflow](.github/workflows/ci.yml) runs lint, types, unit tests,
a production build, and browser tests.

### Integration tests

```sh
pnpm exec supabase start
pnpm db:migrate
pnpm test:integration
```

Like cal.diy's `VITEST_MODE=integration`, this mode selects `.integration-test.ts` files separately
from unit tests. It uses Node and real Supabase clients without the unit-test setup or SSR mock.
Local credentials are read from `pnpm exec supabase status` in memory; hosted URLs and credentials are
not used.
Email confirmation must be disabled, as in the checked-in local configuration.

Fixtures use unique usernames/emails and delete only their own plans, profiles, and Auth users in FK
order. Tests run sequentially across files to avoid Auth rate-limit interference. Ordinary `pnpm test`
does not require Docker; integration tests fail if Supabase is unavailable or no tests are selected.

The [Database Integration workflow](.github/workflows/database-integration.yml) runs integration tests
after its migration/seed rebuild and `pnpm exec supabase db lint`. Its disposable database is reset
once per job, not before each test. Database Integration runs on every pull request, so new features
and shared dependencies need no path-filter maintenance.
Replaced PR runs are cancelled.
Studio, Storage, Realtime, Edge Functions, and analytics are excluded from this job; these tests do
not cover those services. Database dumps are not cached, so each CI run validates current migrations.

### Browser tests

Install the browser once, then select the relevant suite:

```sh
pnpm exec playwright install chromium
pnpm exec playwright test tests/e2e/planner-core.spec.ts
```

[`playwright.config.ts`](playwright.config.ts) starts `pnpm dev:e2e` on port 3100 by default. This mode
uses mocked Supabase data and does not start the local database. It verifies UI flows; it does not
validate real RLS policies, RPC behavior, or Realtime delivery. Those changes also need verification
against a local database or preview. `pnpm e2e` runs the full browser suite.

Coding agents must follow the [execution boundaries](AGENTS.md#boundaries) before running a full build
or E2E suite.

### Storybook

```sh
pnpm storybook
pnpm build-storybook
```

Stories live next to their component as `*.stories.tsx` under `src/`. `.storybook/main.ts` loads them
with `@storybook/nextjs-vite`, and `.storybook/preview.ts` imports the theme stylesheet.

Async server components cannot render in the browser. Await them in a loader and render the resolved
tree in `render`, as `HighlightedTrip.stories.tsx` does. `.storybook/nextIntlServer.ts` replaces
`next-intl/server` with a request-free translator, so components that call `getTranslations` and
`getFormatter` work in stories. Stories render the English catalog only.

## Database workflow

The executable schema lives in [`supabase/migrations`](supabase/migrations).
[`supabase/schema.supabase.sql`](supabase/schema.supabase.sql) is a context-only table reference.

| Command           | Effect                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `pnpm db:migrate` | Apply pending migrations without resetting the local database. Review migrations for changes to existing data. |
| `pnpm db:reset`   | Recreate the local database, apply migrations, and run `supabase/seed.sql`. Deletes local data.                |
| `pnpm db:stop`    | Stop local Supabase while preserving its data.                                                                 |

For database changes, follow the repository's [approval boundaries](AGENTS.md#boundaries), create a
versioned migration with the Supabase CLI, and verify it locally. The
[database integration workflow](.github/workflows/database-integration.yml) checks that migrations and seed data
can rebuild the database, pass `supabase db lint`, and run the integration suite.

After an approved schema change, regenerate the public types from the intended database. For local
Supabase:

```sh
pnpm exec supabase gen types --lang typescript --schema public > src/supabase/types.ts
pnpm typecheck:ci
```

Do not edit generated types by hand. The existing `pnpm gen:types` script does not specify a database
target; the CLI uses the local database by default.

## Pull requests

- For product changes, confirm that the proposal fits the [product scope and roadmap](PRODUCT.md).
  Discuss features outside the planned roadmap in a GitHub issue before implementation.
- Use a conventional title, such as `docs: clarify planner synchronization`.
- Open PRs as drafts and keep each within 500 changed lines and 10 files; split larger work into
  reviewable parts.
- Explain the resulting behavior and report the checks actually run, using the
  [PR template](.github/PULL_REQUEST_TEMPLATE.md).
- Keep secrets, `.env` files, generated build artifacts, and unrelated changes out of the diff.
- Update documentation when changing a workflow, command, or public behavior.

### Documentation style

Write repository documentation in English. Keep the root README focused on orientation, and place
shared explanations in this guide or the architecture guide. Local READMEs should describe their
responsibility, important behavior, and a few linked entry points. Use relative links, preserve useful
limitations and design decisions, and avoid copying function catalogs or version lists from source.

## Deployment

`pnpm build` creates the production application and `pnpm start` serves it locally. The existing
`pnpm vercel:pull` and `pnpm vercel:build` scripts fetch preview project settings and build through the
Vercel CLI; they require access to the linked Vercel project. `VERCEL_TOKEN` is only needed when using
non-interactive Vercel authentication.

Configure hosted Supabase, provider keys, and Auth redirect URLs for the target environment. Apply
required migrations through the chosen deployment process; the migration CI job validates a local
rebuild and does not deploy the hosted database. For another public domain, review both the URL helper
and the fixed production SEO origin described under [Configuration](#configuration).

`GET /health` returns an application status and version. It is a process health check and does not
probe the database or external services.
