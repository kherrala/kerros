// The demo ids, named apart from the generators that build them.
//
// The host needs to know which ids belong to the current generation of each sample — to purge stale
// saved copies on startup, and to tell a deep link at an old id from one at a live one. Reading that
// off `createDemo().id` meant building the entire Stockmann model, a thousand objects, to learn a
// string; it also meant every demo generator sat in the eager bundle of a page that mostly shows a
// picker. Generators import their id from here, so there is still exactly one place it is written.
// Keep this published ID stable when the layout changes. Regenerated exports replace the saved
// Stockmann project under the same key.
export const STOCKMANN_ID = 'stockmann';
export const STOCKMANN_DSL_ID = 'demo-stockmann-dsl-1';
export const TAMPERE_STATION_ID = 'demo-tampere-station-1';
export const CENTRAL_HELSINKI_ID = 'demo-central-helsinki-1';
export const SILO_ID = 'demo-silo-5';
export const BACKROOMS_ID = 'sample-backrooms-v9';
export const CASTLE_ID = 'demo-castle-4';
export const BACKROOMS_SEED = 'the-yellow-office';
/** Every id the built-in samples answer for right now. */
export const DEMO_IDS = [
  STOCKMANN_ID,
  STOCKMANN_DSL_ID,
  TAMPERE_STATION_ID,
  CENTRAL_HELSINKI_ID,
  SILO_ID,
  BACKROOMS_ID,
  CASTLE_ID,
];

/** Resolve only fixed sample IDs. Custom seeded plans keep their own saved identity. */
export function currentDemoId(id: string): string | null {
  if (id === STOCKMANN_ID || /^demo-campus-\d+$/.test(id)) return STOCKMANN_ID;
  if (/^demo-stockmann-dsl-\d+$/.test(id)) return STOCKMANN_DSL_ID;
  if (/^demo-tampere-station-\d+$/.test(id)) return TAMPERE_STATION_ID;
  if (/^demo-central-helsinki-\d+$/.test(id)) return CENTRAL_HELSINKI_ID;
  if (/^demo-silo-\d+$/.test(id)) return SILO_ID;
  if (/^sample-backrooms-v\d+$/.test(id)) return BACKROOMS_ID;
  if (/^demo-castle-\d+$/.test(id)) return CASTLE_ID;
  return null;
}
