# Infrastructure

This guide covers runtime dependencies, local services, and CI. The [architecture guide](ARCHITECTURE.md) explains data flow and access rules.

## Runtime

Turistar uses one Next.js application and a Supabase project. Some features also use external providers.

| Dependency                   | Purpose                                                        | When unavailable                                                                                              |
| ---------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Supabase Auth and PostgreSQL | Sessions, plans, profiles, permissions, events, and snapshots. | Authentication and persistent data operations depend on these services.                                       |
| Supabase Realtime            | Delivers itinerary events to connected editors.                | Reconnect and history recovery are described in [Events](../src/features/events/README.md#realtime-recovery). |
| Geoapify                     | Place search, details, and geocoding through server endpoints. | Place search and related lookups cannot work.                                                                 |
| CARTO                        | Map tiles through the server's tile proxy.                     | The map cannot load those tiles.                                                                              |
| Wikidata                     | Optional image lookup during plan creation.                    | A lookup may not supply a cover image.                                                                        |
| PostHog                      | Optional browser analytics.                                    | Without a project token, the app does not send analytics.                                                     |

The [configuration table](../CONTRIBUTING.md#configuration) lists the variables for each service.

## Local environment

[`supabase/config.toml`](../supabase/config.toml) defines the local stack. Supabase uses containers. Next.js uses a separate process.

| Local service        | Port  |
| -------------------- | ----- |
| Supabase API         | 54321 |
| PostgreSQL 17        | 54322 |
| Supabase Studio      | 54323 |
| Email test interface | 54324 |

The [local setup](../CONTRIBUTING.md#local-development) and [database workflow](../CONTRIBUTING.md#database-workflow) give the commands.

## CI and releases

| Workflow                                                              | Trigger                            | What it checks or changes                                                                            |
| --------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [CI](../.github/workflows/ci.yml)                                     | Pull requests and pushes to `main` | Runs lint, type checking, unit tests, a build, and browser tests in separate jobs.                   |
| [Database Integration](../.github/workflows/database-integration.yml) | Pull requests                      | Rebuilds a disposable local database from migrations and seed, lints it, and runs integration tests. |
| [Release](../.github/workflows/release.yml)                           | Pushes to `main`                   | Uses the version in `package.json` to create or recover a GitHub release when needed.                |

Browser tests use mocked Supabase data. Database Integration rebuilds the database once per job from the current migrations and seed.
The job excludes Studio, Storage, Realtime, and Edge Functions. It does not use database dumps or call analytics.
The [test guide](../CONTRIBUTING.md#checks) gives local commands and explains what each suite covers.

## Deployment and health

The [deployment commands](../CONTRIBUTING.md#deployment) use the Vercel CLI for preview builds.
The repository does not identify the current hosted projects or their credentials.
Before you change a hosted environment, ask a maintainer for the project and domain.

Database Integration does not deploy migrations. The repository does not define a hosted migration or rollback procedure.
Before you apply a hosted migration, agree on the backup and rollback procedure with a maintainer.

`GET /health` reports the app status and version. It does not contact Supabase or other providers.
