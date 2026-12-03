# Access World Map

Decorative world map rendered by [AccessShell](../AccessShell.tsx) on
authentication screens. It combines a dotted world outline, geographic
coordinates, and sequential travel animations without client-side JavaScript.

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

The generator derives quadratic Bézier curves from the route endpoints,
approximates their lengths, and calculates travel durations using a constant
visual speed. Routes run sequentially, with a fixed interval between them.
The total cycle duration is derived from their combined timings.

CSS animations use `linear()` timing functions to synchronize path drawing,
traveler movement, marker visibility, and arrival pulses.

Geometry and timing calculations happen during generation, not during
application rendering. The component consumes the generated data, while
the browser runs the animations natively.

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

After changing routes or settings, run from the repository root:

```sh
node src/modules/auth/components/AccessWorldMap/generate.mjs
```

Commit the generator changes together with the regenerated
`routes.generated.ts`. Do not edit generated data directly.

Generation is manual and deterministic. It requires no additional
dependencies and is not part of the build or CI pipeline.

Change visual properties in the CSS module without regenerating routes.

## Accessibility and responsive behavior

The map is decorative, hidden from assistive technology, and does not
receive pointer events or focus.

- Reduced motion: display static routes and markers.
- Browsers without `linear()` support: display the static map.
- Browsers without `offset-path` support: omit the moving traveler.
- Viewports up to 640px: hide routes and coordinates and reduce map opacity.

## Verification

After changing geometry, timing, or appearance, verify that:

- The traveler remains synchronized with the drawn path.
- Routes run sequentially without unintended overlap.
- The interval remains consistent across the cycle boundary.
- Light and dark themes preserve the intended appearance.
- Mobile and reduced-motion behavior remain intact.

Follow the [contribution checks](../../../../../CONTRIBUTING.md#checks)
before submitting changes.
