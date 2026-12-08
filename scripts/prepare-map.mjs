import { geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { mkdir, writeFile } from "node:fs/promises";

// Run deliberately to refresh the vendored, preprojected asset; never at build time.
const url =
  "https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-albers-10m.json";
const response = await fetch(url);
if (!response.ok) throw new Error(`Map download failed: ${response.status}`);
const topology = await response.json();
const collection = feature(topology, topology.objects.states);
const path = geoPath();
const states = collection.features.map((state) => ({
  fips: String(state.id).padStart(2, "0"),
  name: state.properties.name,
  path: path(state),
  bounds: path.bounds(state),
  centroid: path.centroid(state),
  area: path.area(state),
}));
if (states.length !== 51)
  throw new Error(`Expected 50 states and DC, received ${states.length}`);
await mkdir("src/assets", { recursive: true });
await writeFile("src/assets/us-states.json", `${JSON.stringify(states)}\n`);
const license = await fetch(
  "https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/LICENSE",
);
if (!license.ok)
  throw new Error(`Map license download failed: ${license.status}`);
await writeFile("src/assets/us-atlas-LICENSE", await license.text());
console.log(`Vendored ${states.length} state/DC geometries from ${url}`);
