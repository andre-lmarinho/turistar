# Turistar

[![CI](https://github.com/andre-lmarinho/turistar/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/andre-lmarinho/turistar/actions/workflows/ci.yml)
[![Database](https://github.com/andre-lmarinho/turistar/actions/workflows/database-integration.yml/badge.svg?branch=main)](https://github.com/andre-lmarinho/turistar/actions/workflows/database-integration.yml)
[![codecov](https://codecov.io/gh/andre-lmarinho/turistar/branch/main/graph/badge.svg)](https://codecov.io/gh/andre-lmarinho/turistar)
[![Architecture: explore](https://img.shields.io/badge/architecture-explore-blue.svg)](https://planner.andremarinho.me/#gh=andre-lmarinho/turistar)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

Turistar is an open-source travel planner for people who travel together. The itinerary, the map, and the budget all read from the same trip. Add dinner to Tuesday with an address and a price, and it appears on the map and in the total.

[Try the demo](https://turistar.me/demo) without an account, [host it yourself](#host-it-yourself), or [run it locally](#run-it-locally). The demo is shared, so other visitors can see your edits until it resets.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/itinerary-dark.webp">
  <img src=".github/assets/itinerary-light.webp" alt="A trip to Rome in Turistar. A dinner is added to Saturday with an address, a time, and a price. It appears in the day, on the map, and in the trip total.">
</picture>

## What it does

Each day holds its activities, with times, addresses, notes, photos, and costs. Lodging shows on every day of the stay, and a flight or a train goes in its place by time. Drag an activity to another day in the itinerary or on the board. If the trip dates change, everything moves with them.

Send an invite link, and people see the trip before they sign up to join it. When one of them edits the itinerary, the others see the change without reloading.

Explore suggests what to see, do, and eat at the destination. What has no day yet stays in Ideas, where everyone votes. One tap then puts the ideas in the days that have room, close to what is already there.

During the trip, today's plan points to the next activity and opens directions to it. The trip in progress also opens without internet, and edits made offline are sent later.

The budget adds the cost of activities, lodging, and transport to other expenses, then breaks the total down by day and category.

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/board-dark.webp">
    <img src=".github/assets/board-light.webp" width="49%" alt="The board view, with one column of activities for each day.">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/budget-dark.webp">
    <img src=".github/assets/budget-light.webp" width="49%" alt="The budget view, with the trip total, a list of expenses, and spending by category.">
  </picture>
</p>

It works on a phone too, with the itinerary, the map, and the budget one tap apart.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/mobile-dark.webp">
  <img src=".github/assets/mobile-light.webp" alt="Four phone screens: the dashboard with a trip in progress, today's itinerary, the ideas with the votes of the group, and the budget.">
</picture>

The app is available in English and Brazilian Portuguese. It doesn't book flights or hotels, and it doesn't split expenses. Each trip has one currency.

## How it works

[Explore the architecture](https://planner.andremarinho.me/#gh=andre-lmarinho/turistar) to see the services, how they connect, and why each one is there.

Turistar is a TypeScript app built with Next.js, tRPC, and Supabase. Two people can rearrange the same day at once, so it stores itinerary changes as a log of events.

The browser shows an edit immediately and queues it. Postgres checks which version the edit was based on, then saves the event and the new itinerary in one transaction. Supabase Realtime sends the event to the other open browsers. If another edit was saved first, the browser fetches what it missed and reapplies its own changes on top. Edits to different fields are both kept. For the same field, the later one wins.

Edits that are not saved yet also stay on the device, so a reload or a lost connection does not lose them. [Itinerary sync](src/features/events/README.md#limits) lists the limits.

### What happens when two people edit the same itinerary?

![Two browser windows on the same Rome trip. Ana drags a walking tour from Friday to Saturday while Bruno changes its start time from 13:00 to 07:00. Both windows end up with the tour on Saturday at 07:00.](.github/assets/collaboration.webp)

Two accounts, each in its own browser session, have the same trip open. Ana moves the tour while Bruno changes its start time, and both windows end up with both edits without a reload. If they had changed the same field, the later edit would have won.

[Try the demo](https://turistar.me/demo) · [How sync works](src/features/events/README.md) · [Read the write-up on drag and drop with realtime](https://andremarinho.me/posts/drag-and-drop-with-realtime)

## Host it yourself

Turistar runs on your own server with Docker Compose, connected to a Supabase project that you host or keep on supabase.com. You also need a domain with HTTPS, an SMTP account, and Geoapify and CARTO keys.

The [self-hosting guide](docs/self-hosting.md) covers the setup, updates, and backups.

## Run it locally

You need Node.js 24, pnpm 10, and a running Docker-compatible container runtime.

```sh
git clone https://github.com/andre-lmarinho/turistar.git
cd turistar
pnpm install
cp .env.example .env.local
pnpm dev
```

`pnpm dev` starts Supabase in containers, applies the migrations, and serves the app at [localhost:3000](http://localhost:3000). It includes the demo trips, so you can look around before you add any keys.

Creating an account needs the local service-role key. Place search needs a Geoapify key, and map tiles need a CARTO key. [Configuration](CONTRIBUTING.md#configuration) explains where each one goes.

## Documentation

- [Self-hosting](docs/self-hosting.md): run Turistar on your own domain.
- [Contributing](CONTRIBUTING.md): setup, configuration, tests, and database changes.
- [Architecture](ARCHITECTURE.md): where the code lives, how data moves, and who can access it.
- [Itinerary sync](src/features/events/README.md): conflicts, retries, and recovery after a lost connection.
- [Decisions](docs/adr/README.md): why the itinerary is saved as events, why tRPC, where access is enforced, and more.
- [Glossary](GLOSSARY.md): what plan, snapshot, event, tier, and the other domain words mean in the code.

## Contributing

Bug reports and pull requests are welcome. Start with the [contributing guide](CONTRIBUTING.md). Before you build a new feature, open an [issue](https://github.com/andre-lmarinho/turistar/issues) to agree on its scope.

## License

[AGPL-3.0](LICENSE). Made by [André Marinho](https://andremarinho.me/).

[![As seen on Open Source Alternatives](https://www.opensourcealternatives.to/badge-osa.svg)](https://www.opensourcealternatives.to)
