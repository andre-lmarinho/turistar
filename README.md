# Turistar

Plan trips together with a visual itinerary, an interactive map, and shared expenses.

Turistar is an open-source travel planner. Organize activities by day, move them with drag and drop,
find places, and plan with other registered users. Plans are accessible to their owner and members.

**Try Turistar:** [Open the app](https://turistar.me) · [Explore the demo](https://turistar.me/login)

**Explore the project:** [Product](docs/PRODUCT.md) · [Architecture](docs/ARCHITECTURE.md) ·
[Contributing](CONTRIBUTING.md)

![Turistar itinerary, map, and expenses](.github/assets/preview_01.png)

## Features

- **Itineraries:** arrange activities in board and trip views, with changes synchronized between editors.
- **Places and maps:** search destinations and activities, then see stops on an interactive map.
- **Expenses:** track activity costs and additional expenses by category.
- **Collaboration:** add existing users by email and manage admin or member access.
- **Demo:** explore and edit trips through a shared account. Visitors see one another's changes. After at
  least an hour, a best-effort reset restores the curated trips when someone opens the dashboard.
- **Languages:** English and Brazilian Portuguese.

## Run locally

Install Node.js from [`.nvmrc`](.nvmrc), pnpm from [`package.json`](package.json), and a
Docker-compatible container runtime. The Supabase CLI is installed with the project dependencies.
Start the container runtime before continuing.

```sh
git clone https://github.com/andre-lmarinho/turistar.git
cd turistar
pnpm install
cp .env.example .env.local
pnpm exec supabase start
```

Fill in `.env.local` using the [configuration guide](CONTRIBUTING.md#configuration). The local
service-role key supports username availability checks; Geoapify enables search and CARTO enables map
tiles. Keep secrets in `.env.local`.

```sh
pnpm dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000), matching the local Auth configuration. `pnpm dev`
starts or reuses Supabase, applies pending migrations, and starts Next.js. For setup details and common
issues, see [Local development](CONTRIBUTING.md#local-development).

## Understand the project

Turistar is a single Next.js App Router application using React, TypeScript, Tailwind CSS, tRPC,
TanStack Query, and Supabase Auth/PostgreSQL/Realtime. See [`package.json`](package.json) for versions.

| Start here                                 | What it explains                                              |
| ------------------------------------------ | ------------------------------------------------------------- |
| [Product](docs/PRODUCT.md)                      | Vision, product boundaries, principles, and roadmap.          |
| [Architecture](docs/ARCHITECTURE.md)            | Domain concepts, data flows, persistence, and access control. |
| [Infrastructure](docs/INFRASTRUCTURE.md)        | Runtime dependencies, CI, releases, and deployment limits.    |
| [Feature index](src/features/README.md)    | Product capabilities and their code entry points.             |
| [Modules](src/modules/README.md)           | Page composition and interactive views.                       |
| [tRPC](src/trpc/README.md)                 | API context, routers, and procedures.                         |
| [Internationalization](src/i18n/README.md) | Locale selection and translations.                            |
| [Contributing](CONTRIBUTING.md)            | Setup, checks, database workflow, and deployment.             |
| [Agent instructions](AGENTS.md)            | Constraints and workflow for coding agents.                   |

## Contribute

Run `pnpm lint`, `pnpm typecheck:ci`, and the relevant tests before submitting a change. See
[Checks](CONTRIBUTING.md#checks) for focused test commands and [Pull requests](CONTRIBUTING.md#pull-requests)
for review expectations. Report bugs and propose changes through
[GitHub issues](https://github.com/andre-lmarinho/turistar/issues).

## License

[GNU Affero General Public License v3.0](LICENSE). Maintained by [André Marinho](https://andremarinho.me/).
