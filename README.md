# Turistar

**Plan a trip together, from the first stop to the last expense.**

Turistar is an open-source travel planner. A trip brings together a day-by-day itinerary, a map, and a shared budget.

[Open Turistar](https://turistar.me) · [Try the demo](https://turistar.me) · [Report a bug](https://github.com/andre-lmarinho/turistar/issues)

![Turistar itinerary, map, and expenses](.github/assets/preview_01.png)

## Features

- **Itinerary:** Move activities between days in the board or trip view. Other editors receive the changes in real time.
- **Places and map:** Find a destination, add stops, and locate them on the map.
- **Expenses:** Record expenses by category. The budget view also includes costs from activities.
- **Shared trips:** Add someone who has a Turistar account by email. The owner and members can open the trip.
- **Languages:** Use Turistar in English or Brazilian Portuguese.

The demo uses one shared account. Other visitors can see your edits, and periodic resets remove them.

## Run locally

The [local setup guide](CONTRIBUTING.md#local-development) lists the prerequisites, commands, and configuration for Next.js and local Supabase.

## Documentation

| Guide                                    | Purpose                                                    |
| ---------------------------------------- | ---------------------------------------------------------- |
| [Product](docs/PRODUCT.md)               | Find the product scope and roadmap.                        |
| [Architecture](docs/ARCHITECTURE.md)     | Trace a request from the browser to the database.          |
| [Infrastructure](docs/INFRASTRUCTURE.md) | Find service dependencies, CI jobs, and deployment limits. |
| [Feature index](src/features/README.md)  | Find the code and guides for each feature.                 |
| [Contributing](CONTRIBUTING.md)          | Configure the app, select tests, and submit a change.      |
| [Agent instructions](AGENTS.md)          | Find the rules for coding agents.                          |

## License

[GNU Affero General Public License v3.0](LICENSE). Maintained by [André Marinho](https://andremarinho.me/).
