# Access World Map

[AccessShell](../AccessShell.tsx) shows this decorative map on authentication screens.
The map uses a dotted world outline, coordinate labels, and animated routes. The animation uses CSS.

## Implementation

| File                                       | Responsibility                                                  |
| ------------------------------------------ | --------------------------------------------------------------- |
| [AccessWorldMap.tsx](index.tsx)            | SVG composition and rendering.                                  |
| [styles.module.css](styles.module.css)     | Appearance, animations, and responsive behavior.                |
| [generate.mjs](generate.mjs)               | Route definitions, geometry, and animation timing calculations. |
| [routes.generated.ts](routes.generated.ts) | Precomputed paths and animation properties.                     |

Routes use the same Equal Earth projection as
[`world-outline.svg`](../../../../../public/data/world-outline.svg):
scale 175, origin (500, 230).

The generator builds quadratic Bézier curves from route endpoints and estimates their lengths.
It uses one visual speed to calculate travel durations. Routes play one at a time, with a fixed interval between them.
The generator adds the route durations and intervals to calculate the cycle duration.

CSS animations use `linear()` timing functions to synchronize path drawing,
traveler movement, marker visibility, and arrival pulses.

The generator calculates geometry and timing before the app starts. The component reads the output, and the browser plays the animations.

## Making changes

Define routes and adjust animation settings in [generate.mjs](generate.mjs).

| Setting              | Unit        | Controls                                      |
| -------------------- | ----------- | --------------------------------------------- |
| `TRAVEL_SPEED`       | SVG units/s | Travel speed across all routes.               |
| `ROUTE_CURVATURE`    | Ratio       | Curvature relative to endpoint distance.      |
| `DEPARTURE_DURATION` | Seconds     | Origin marker fade-in duration.               |
| `ARRIVAL_DURATION`   | Seconds     | Arrival and departure from the visible scene. |
| `ROUTE_GAP`          | Seconds     | Inactive interval between routes.             |

Travel duration depends on the calculated path length, not a fixed duration
or real-world flight distance.

After you change routes or settings, enter this command from the repository root:

```sh
node src/modules/auth/components/AccessWorldMap/generate.mjs
```

Commit the generator changes together with the regenerated
`routes.generated.ts`. Do not edit generated data directly.

Generation is manual and deterministic. It requires no additional
dependencies and is not part of the build or CI pipeline.

Change visual properties in the CSS module without regenerating routes.

## Accessibility and responsive behavior

Assistive technology ignores the decorative map. The map does not receive pointer events or focus.

- With reduced motion, the map shows static routes and markers.
- Without `linear()` support, the browser shows the static map.
- Without `offset-path` support, the browser hides the traveler.
- At viewport widths of 640 px or less, the map hides routes and coordinates. It also uses lower opacity.

## Verification

After you change geometry, timing, or appearance, make sure that:

- The traveler remains synchronized with the drawn path.
- Routes run sequentially without unintended overlap.
- The interval remains consistent across the cycle boundary.
- Light and dark themes preserve the intended appearance.
- Mobile and reduced-motion behavior remain intact.

Before you submit a change, use the [contribution checks](../../../../../CONTRIBUTING.md#checks).
