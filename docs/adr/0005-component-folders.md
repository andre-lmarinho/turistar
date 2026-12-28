# 0005. Colocate component files and name them after the component

- **Status:** Accepted
- **Since:** 2026-12-18 ([#661](https://github.com/andre-lmarinho/turistar/pull/661))

## Context

Two layouts lived side by side: folders with an `index.tsx`, and loose files. With `index.tsx`, editor
tabs, stack traces, and search results all show the same file name, and barrels hide where code lives.

## Decision

Files that change together sit together, and every file carries the component's name.

1. A one-file component stays loose, with its neighbors named the same:
   `TripView.tsx`, `TripView.test.tsx`, `TripView.stories.tsx`, `TripView.module.css`.
2. It becomes a folder only when it has a private piece that nothing outside imports: a
   subcomponent, hook, lib, asset, or generated file.
3. Inside the folder, the main file is named after the component (`BudgetView/BudgetView.tsx`).
   There is no `index.tsx` and no barrel. Imports name the file: `views/BudgetView/BudgetView`.
4. A folder stays flat up to about 6 to 8 files. Past that, it uses `components/`, `hooks/`, and `lib/`.
5. CSS Modules carry the component's name, not `styles.module.css`.
6. A piece that makes sense only inside one component lives in that component's folder. A piece that several
   use, or a component that stands on its own, such as `AvatarMenu`, lives in the `components/`, `hooks/`,
   or `lib/` of the module.
7. A module imports its own files and `shell`, never another module. `src/app` puts modules together.
8. Imports use `./` inside the folder of the file and `@/` for everything else.

Route screens are the exception. They are `<name>-view.tsx` at the module root, as in Cal.com.

## Consequences

- A file's name says what it is, wherever it shows up.
- Moving a piece from private to shared means moving the file out of the folder and updating its imports.
- Biome fails lint on `../` in a module and, with [`module-imports.grit`](../../biome-plugins/module-imports.grit),
  on an import from another module.
- The rule covers `src/modules`. `src/ui` still exports each group through a barrel, such as `@/ui/components/inputs`.
