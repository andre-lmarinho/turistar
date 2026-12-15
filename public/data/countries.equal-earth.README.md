# Dashboard map data

`countries.equal-earth.json` contains projected country geometries from the former `countries.geojson` asset.
The source file contains no attribution or license metadata. The provider and license are unknown.
The conversion does not change the license terms.

The paths use the Equal Earth projection, scale 175, and translation
`(500, 230)`, the same values as the [authentication map](../../src/modules/auth/components/AccessWorldMap/generate.mjs).
The conversion used `d3-geo` for antimeridian clipping, multipart islands, and polygon holes.
The output uses two decimal places and excludes null geometries and Antarctica.
The source has 258 features. The output has 244.
