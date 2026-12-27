# Contributing

[Local setup](#local-development) · [Configuration](#configuration) · [Checks](#checks) · [Database workflow](#database-workflow) · [Translations](#translations) · [Pull requests](#pull-requests) · [Deployment](#deployment)

## Local development

### Prerequisites

- The Node.js version in [`.nvmrc`](.nvmrc).
- The pnpm version in the `packageManager` field of [`package.json`](package.json).
- A Docker-compatible container runtime for local Supabase.

`pnpm install` installs the Supabase CLI as a project dependency.

### Setup

1. Start the container runtime.
2. Clone the repository:

   ```sh
   git clone https://github.com/andre-lmarinho/turistar.git
   ```

3. Enter `cd turistar`.
4. Install dependencies with `pnpm install`.
5. Copy the example configuration with `cp .env.example .env.local`.
6. Start local Supabase with `pnpm exec supabase start`.
7. Set the local service-role key in `.env.local` as shown in [Configuration](#configuration).
8. Start Next.js with `pnpm dev`.
9. Open [http://localhost:3000](http://localhost:3000).
10. Register an account or select the demo on the signup page.

`pnpm dev` starts or reuses local Supabase and applies pending migrations before Next.js starts.
The local URL matches the Auth origin in [`supabase/config.toml`](supabase/config.toml).
The local Auth configuration does not use email confirmation.
The seed adds the shared demo account and trips. If a local database lacks demo data, use the [database workflow](#database-workflow).

### Common setup issues

| Symptom                                     | Check                                                                        |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| `supabase` cannot start containers          | Start the Docker-compatible container runtime.                               |
| Username availability lookup gives an error | Set the local `SUPABASE_SERVICE_ROLE_KEY`. Start Next.js again.              |
| Place search or map tiles fail              | Set `GEOAPIFY_KEY` or `CARTO_KEY`, respectively.                             |
| Auth emails return to the wrong origin      | Match the browser origin with Supabase's site URL and allowed redirects.     |
| Database objects are missing                | Enter `pnpm db:migrate`. Reset the database only if you can delete its data. |

## Configuration

To get the values for local Supabase, enter:

```sh
pnpm exec supabase status -o env
```

Copy the `SERVICE_ROLE_KEY` value into `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
The example file already sets the default local API URL and public key.
If these values differ in your local instance, copy `API_URL` and `ANON_KEY` into the corresponding public variables.
Do not copy the output of this command into logs, issues, or commits.

| Variable                            | Used for                                                                                 |
| ----------------------------------- | ---------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`          | Browser and server connection to Supabase.                                               |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`     | Public client key. Row-level security (RLS) uses the viewer's session.                   |
| `SUPABASE_SERVICE_ROLE_KEY`         | Server-only privileged access: username availability, and photos of deleted trips.       |
| `GEOAPIFY_KEY`                      | Server-side destination search, place details, and geocoding.                            |
| `CARTO_KEY`                         | Server-side map tile requests.                                                           |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` | Browser analytics token. A blank token disables analytics.                               |
| `NEXT_PUBLIC_SITE_URL`              | Origin of absolute links. `pnpm build` requires it, over HTTPS unless it is `localhost`. |
| `OFFICIAL_INSTANCE`                 | `true` shows the demo, the terms, and the privacy policy of turistar.me.                 |

After you edit environment variables, start Next.js again. Keep the service-role key in server-only configuration.
For local work, leave the analytics token blank unless you need to examine analytics.

## Checks

The scripts in [`package.json`](package.json) are the command reference. The usual checks are:

```sh
pnpm lint
pnpm typecheck:ci
pnpm test
```

`typecheck:ci` generates Next.js route types and checks the whole TypeScript project. Review Markdown links and examples separately from Biome.

For a focused unit suite or source-file check:

```sh
pnpm exec vitest run src/features/plan/services/PlanService.test.ts
pnpm exec biome check src/features/plan/services/PlanService.ts
```

Use `pnpm exec vitest run <path>` for file selection. Unit and component tests live alongside source as
`.test.ts` or `.test.tsx`. [`vitest.config.ts`](vitest.config.ts) enables coverage when `CI=true` and
sets the enforced thresholds. The [CI workflow](.github/workflows/ci.yml) runs lint, types, unit tests,
a production build, and browser tests. The [Docker workflow](.github/workflows/docker.yml) builds the
self-hosting images and waits for the app to become healthy.

Shared helpers live in `tests/utils`. `supabase.ts` mocks the Supabase client for repository tests.
`trpcClient.tsx` is the fake tRPC client that component tests and stories share.
`trpc.tsx` answers calls in component tests: `mockTRPC({ "viewer.plan.update": fn })` registers one
procedure, and `createTRPCWrapper()` gives a test its own query cache to seed or read.

### Integration tests

```sh
pnpm exec supabase start
pnpm db:migrate
pnpm test:integration
```

Integration mode selects `.integration-test.ts` files. It uses real local Supabase clients and skips the unit-test setup.
The test helper reads local credentials from `pnpm exec supabase status`. It keeps the credentials in memory.
Use the local Auth configuration with email confirmation disabled.

Fixtures use unique usernames and email addresses. They delete only the records they make, in foreign-key order.
Vitest processes files in sequence to avoid interference from Auth rate limits.
`pnpm test` does not use Docker. Integration tests stop with an error if Supabase is unavailable or the suite has no tests.

On pull requests, CI rebuilds a local database from the migrations and seed before it runs this suite. That job excludes Studio, Realtime, and Edge Functions.

### Browser tests

Install the browser once, then select the relevant suite:

```sh
pnpm exec playwright install chromium
pnpm exec playwright test tests/e2e/planner-core.spec.ts
```

[`playwright.config.ts`](playwright.config.ts) starts `pnpm dev:e2e` on port 3100 by default. This mode
uses mocked Supabase data and does not start the local database. It covers UI flows.
It does not cover real RLS policies, RPC behavior, or Realtime delivery. For those changes, use a local database or a preview.
`pnpm e2e` starts the full browser suite.

Coding agents must follow the [execution boundaries](AGENTS.md#boundaries) before running a full build
or E2E suite.

### Storybook

```sh
pnpm storybook
pnpm build-storybook
pnpm test:storybook
```

Stories live next to their component as `*.stories.tsx` under `src/`. `.storybook/main.ts` loads them
with `@storybook/nextjs-vite`, and `.storybook/preview.tsx` adds the theme, the English catalog, and a docs
page for every component.

`pnpm test:storybook` runs every story's `play` function in headless Chromium through
`@storybook/addon-vitest`, and CI runs it on each pull request. It needs the Playwright browser:
`pnpm exec playwright install chromium`.

A docs page renders all the stories of a component at once. If a story opens a dialog, set
`parameters.docs.story.inline` to `false` and give it a `height`. Each story then gets its own frame, and the
dialogs do not cover the page.

Async server components cannot render in the browser. Await them in a loader and render the resolved
tree in `render`, as `HighlightedTrip.stories.tsx` does. If they contain other async components, wrap them in
`Suspense` instead, as `dashboard-view.stories.tsx` does. `.storybook/nextIntlServer.ts` replaces
`next-intl/server` with a request-free translator, so components that call `getTranslations` and
`getFormatter` work in stories. Stories render the English catalog only.

### Screenshots

Update the README screenshots when the planner's appearance changes. Keep `pnpm dev` running with `CARTO_KEY` set, then enter:

```sh
pnpm screenshots
```

The script signs in to the local demo and captures the Rome trip in both themes, on a desktop and on a phone. It uses the same Chromium as the [browser tests](#browser-tests).

The two animations have their own script. It also needs `GEOAPIFY_KEY`, and an `ffmpeg` with WebP support on your `PATH`:

```sh
pnpm record demo
pnpm record collaboration
```

Each recording copies the seeded Rome trip into temporary local accounts and deletes them at the end. `demo` fails if the dinner is missing from the day, the map, or the total. `collaboration` fails if the windows don't converge, if one of them reloads, or if Postgres didn't keep both edits.

## Database workflow

The executable schema lives in [`supabase/migrations`](supabase/migrations).
[`supabase/schema.supabase.sql`](supabase/schema.supabase.sql) is a context-only table reference.

| Command           | Effect                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `pnpm db:migrate` | Apply pending migrations without resetting the local database. Review migrations for changes to existing data. |
| `pnpm db:reset`   | Recreate the local database, apply migrations, and run `supabase/seed.sql`. Deletes local data.                |
| `pnpm db:stop`    | Stop local Supabase while preserving its data.                                                                 |

Before you change the schema, read the [approval rules](AGENTS.md#boundaries).
Make a versioned migration with the Supabase CLI. Apply the migration to local Supabase.
Use the [integration tests](#integration-tests) to examine the database behavior.

After an approved schema change, regenerate the public types from the intended database. For local
Supabase:

```sh
pnpm gen:types
pnpm typecheck:ci
```

Use the generator to change these types. The script uses the CLI's default target: the local database.

## Translations

The UI supports English and Brazilian Portuguese through `next-intl`. A `turistar_locale` cookie stores the choice, and the URL stays the same.

- Add each key to both [`en.json`](src/i18n/locales/en.json) and [`pt-BR.json`](src/i18n/locales/pt-BR.json). The tests compare the two.
- Keep complete sentences in messages. Use parameters and plurals to avoid joining translated fragments.
- For a new locale, update [`config.ts`](src/i18n/config.ts), add its catalog to `locales`, and update the catalog tests.

## Pull requests

- Discuss new features in a [GitHub issue](https://github.com/andre-lmarinho/turistar/issues) before you build them.
- Use a conventional title, such as `docs: clarify planner synchronization`.
- Open pull requests as drafts. Limit each pull request to 500 changed lines and 10 files.
- Keep secrets, `.env` files, generated build artifacts, and unrelated changes out of the diff.
- Update documentation when changing a workflow, command, or public behavior.

When you switch branches, a [Git hook](.husky/post-checkout) deletes the local branches that are finished: the remote one is gone, and `main` has the same changes. It keeps a branch with any other work, and prints how to bring back what it deleted. It needs Git to notice deleted remote branches, which `git config --global fetch.prune true` turns on.

### Documentation style

Write repository documentation in English. Use the root README to introduce the product.
Put shared procedures in this guide and system behavior in the architecture guide.
Document what the code cannot show: protocols, limits, and the reasons behind a decision. Do not list files or restate functions.
Add a README to a folder only when its behavior needs more than a few paragraphs, as [itinerary sync](src/features/events/README.md) does.

## Deployment

`pnpm build` creates the production application and `pnpm start` serves it locally. The existing
`pnpm vercel:pull` and `pnpm vercel:build` scripts use the Vercel CLI for preview settings and builds.
These commands require access to the linked Vercel project. Use `VERCEL_TOKEN` for non-interactive authentication.

Configure hosted Supabase, provider keys, and Auth redirect URLs for the target environment.
A merge to `main` deploys turistar.me: Vercel builds the app, and the Supabase integration applies new migrations to the production database. The integration reports as the `Supabase Preview` check on the commit in `main`, and skips pull requests.
The two finish at different times, so a migration must also work with the app that is already live. There is no automatic way back: to undo a migration, merge another one.
turistar.me sets `NEXT_PUBLIC_SITE_URL` and `OFFICIAL_INSTANCE` in its Vercel project, for production and previews.

The [`Dockerfile`](Dockerfile) and [`compose.yaml`](compose.yaml) run the app on another domain. [Self-hosting](docs/self-hosting.md) has the steps.

A push to `main` runs the [release workflow](.github/workflows/release.yml), which creates a GitHub release when the version in `package.json` is new.
