# Dashboard map data

`countries.equal-earth.json` is a preprojected copy of the country geometries
from the former `countries.geojson` asset. That source file contains no
attribution or license metadata, so its upstream provider and license are
unknown; do not treat this conversion as changing those terms.

The paths use the Equal Earth projection, scale 175, and translation
`(500, 230)`, matching the authentication map. Conversion used `d3-geo`
temporarily. Its spherical path generator handles antimeridian clipping,
multipart islands, and polygon holes. Coordinates are rounded to two decimal
places. Null geometries and Antarctica are omitted. The source has 258
features; the output has 244.
