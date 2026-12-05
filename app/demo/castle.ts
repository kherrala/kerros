import { compileDsl } from '../../src/dsl';
import type { ProjectDocument } from '../../src/model/types';
import { CASTLE_ID } from './ids';

/**
 * Code-first architectural model of **Olavinlinna** (founded 1475, Savonlinna, Finland),
 * aligned directly to the real surveyed rocky island footprint in Lake Saimaa (Kyrönsalmi strait)
 * at WGS84 (28.9011, 61.8639) with site bearing -21.38° so the medieval north curtain wall sits
 * cleanly on the island's true axis while Lake Saimaa surrounds the fortress on the map.
 *
 * Highlights:
 * - Three 4-storey smooth 32-segment round medieval stone towers (`arc ... major segments 32`)
 *   with steep overhanging 32-segment slate cones (Kijlin torni, Kellotorni, Kirkkotorni) —
 *   eave elevations sit cleanly above wall tops with zero wall/roof clipping
 * - Open-topped two-storey ruin of Pyhän Eerikin torni (St. Eric's Tower) projecting into Iso linnanpiha
 * - Authentic non-orthogonal wings & bastions with full exterior cannon embrasures and tall arched hall
 *   windows: Linnantupa / Kuninkaansali (King's Hall), Ritarisali (Knight's Hall), Kirkkosali (Chapel),
 *   Kongressisali, Kommendantin koti, Paksu bastioni (Thick Bastion), and Pikkuportin bastioni
 * - Open-air stone courtyards (`Iso linnanpiha`, `Linnanpiha`, `Suvorovin esilinna`, `Vesiportin bastioni`),
 *   wooden approach pier (`Olavinlinna laituri`) with lanterns & bollards, and Finnish shoreline birches/pines
 * - Stored code-first inside `project.dsl` with `viewDefaults` (`city-buildings off`, `cadastre off`,
 *   `basemap map`, `lighting day`, `view 3d`) so MML's raw extrusion is hidden beneath the island footprint.
 */
export const CASTLE_DSL = `project "Olavinlinna · Savonlinna (1475)" {
  origin (28.9011, 61.8639, -21.38)
  basemap map
  city-buildings off
  cadastre off
  lighting day
  view 3d
  datum "Iso linnanpiha courtyard = 0 m"
  description "Code-first Olavinlinna castle aligned to its real Savonlinna island footprint: three 4-storey 32-segment round towers with slate spires, St. Eric's ruin, medieval halls, embrasured star bastions & lantern-lit courtyards"
  initial site
}

let wall_t = 1.1m

building olavinlinna "Olavinlinna" exterior limestone

# Three famous round towers of Olavinlinna (15.6 m diameter, smooth 28-segment 240-deg stone drums)
template kijl_tower(prefix, label) {
  wall "{prefix}_kijl_chord" (-58.5, 25.5) (-44.5, 25.5) thickness wall_t material stone
  wall "{prefix}_kijl_arc" (-58.5, 25.5) arc (-44.5, 25.5) radius 7.8m cw major segments 28 thickness wall_t material stone
  room "{prefix}_kijl_tower" "{label}" enclose (-51.5, 29.0) material stone
  door on "{prefix}_kijl_chord" at 50% width 1.3m
  window on "{prefix}_kijl_arc" at 16% width 0.85m sill 1.4m
  window on "{prefix}_kijl_arc" at 33% width 0.85m sill 1.4m
  window on "{prefix}_kijl_arc" at 50% width 0.9m sill 1.4m
  window on "{prefix}_kijl_arc" at 67% width 0.85m sill 1.4m
  window on "{prefix}_kijl_arc" at 84% width 0.85m sill 1.4m
}

template bell_tower(prefix, label) {
  wall "{prefix}_bell_chord" (-28.5, 23.0) (-14.5, 23.0) thickness wall_t material stone
  wall "{prefix}_bell_arc" (-28.5, 23.0) arc (-14.5, 23.0) radius 7.8m cw major segments 28 thickness wall_t material stone
  room "{prefix}_bell_tower" "{label}" enclose (-21.5, 26.4) material stone
  door on "{prefix}_bell_chord" at 50% width 1.3m
  window on "{prefix}_bell_arc" at 16% width 0.85m sill 1.4m
  window on "{prefix}_bell_arc" at 33% width 0.85m sill 1.4m
  window on "{prefix}_bell_arc" at 50% width 0.9m sill 1.4m
  window on "{prefix}_bell_arc" at 67% width 0.85m sill 1.4m
  window on "{prefix}_bell_arc" at 84% width 0.85m sill 1.4m
}

template church_tower(prefix, label) {
  wall "{prefix}_church_chord" (40.5, 22.5) (54.5, 22.5) thickness wall_t material stone
  wall "{prefix}_church_arc" (40.5, 22.5) arc (54.5, 22.5) radius 7.8m cw major segments 28 thickness wall_t material stone
  room "{prefix}_church_tower" "{label}" enclose (47.5, 26.0) material stone
  door on "{prefix}_church_chord" at 50% width 1.3m
  window on "{prefix}_church_arc" at 16% width 0.85m sill 1.3m
  window on "{prefix}_church_arc" at 33% width 0.85m sill 1.3m
  window on "{prefix}_church_arc" at 50% width 0.95m sill 1.3m
  window on "{prefix}_church_arc" at 67% width 0.85m sill 1.3m
  window on "{prefix}_church_arc" at 84% width 0.85m sill 1.3m
}

# =====================================================================
# LEVEL 0 — VAULTED CELLARS, CASEMATES, LINNANTUPA & OUTER BASTIONS
# =====================================================================
floor ground "Courtyard & Casemate Level" elevation 0m height 5.0m code "0" {
  # Outer curtain walls enclosing Suvorov's East Bailey & West Water Bastion
  wall g_suvorov_curtain (54.5, 22.5) (68, 23) (71, -6) (76, -9) (74, -21) (58, -21) (52.5, -27) thickness wall_t material stone
  wall g_water_curtain (-71, 21) (-74, 27) (-80, 35) (-74, 41) (-58.5, 33) (-58.5, 25.5) thickness wall_t material stone
  wall g_sw_curtain (-69, 6) (-75, 2) (-76, -17) (-51, -18) (-39, -10) (-33, -17) (-16, -23) thickness wall_t material stone

  # Central-West Bell Tower Core & Medieval Spine dividing the two inner courtyards
  room g_bell_core "Bell Tower Vestibule" at (-29, 13) size 16.5m x 10m material stone thickness wall_t
  use bell_tower("g", "Kellotorni (Ground)")
  stair bell_stair "Bell Tower Spiral" at (-21.5, 27.5) size 3.4m x 3.4m model spiral serves [ground, upper, high, towers]

  wall g_spine_e (-17, -5) (-17, 13) thickness wall_t material stone
  wall g_spine_w (-29, 13) (-31.5, -5) thickness wall_t material stone
  room g_west_spine "Inner Keep Vaults" polygon (-31.5, -5) (-17, -5) (-17, 13) (-29, 13) material stone thickness wall_t
  door between g_bell_core and g_west_spine width 1.4m swing into g_west_spine
  window on g_spine_e at 35% width 1.0m sill 1.5m
  window on g_spine_e at 68% width 1.0m sill 1.5m
  window on g_spine_w at 50% width 0.9m sill 1.5m

  # St. Eric's Round Tower Ruins (Pyhän Eerikin torni) projecting into Iso linnanpiha
  wall g_eric_chord (-24, -5) (-18, -5) thickness wall_t material stone
  wall g_eric_arc (-24, -5) arc (-18, -5) radius 4.2m ccw major segments 20 thickness wall_t material stone
  room g_eric_ruin "Pyhän Eerikin torni" enclose (-21.0, -8.5) material paving
  door on g_eric_chord at 50% width 1.2m
  window on g_eric_arc at 30% width 0.85m sill 1.5m
  window on g_eric_arc at 70% width 0.85m sill 1.5m

  # Commandant's Wing (Kommendantin koti) & Kijl's Tower (West)
  wall g_cmd_s (-46, 12) (-32, 12) thickness wall_t material stone
  room g_commandant "Kommendantin koti (Ground)" polygon (-46, 12) (-32, 12) (-29, 13) (-29, 23) (-44.5, 23) (-46, 20) material stone thickness wall_t
  door between g_bell_core and g_commandant width 1.4m swing into g_commandant
  window on g_cmd_s at 35% width 1.1m sill 1.4m
  window on g_cmd_s at 68% width 1.1m sill 1.4m
  fixture dining "Guardroom Table" at (-38, 17.5) size 3.6m x 1.2m

  wall g_nw_s (-57, 6) (-69, 6) thickness wall_t material stone
  wall g_nw_w (-69, 6) (-71, 21) thickness wall_t material stone
  room g_nw_bastion "West Bastion Casemate" polygon (-58.5, 25.5) (-44.5, 25.5) (-44.5, 23) (-46, 20) (-46, 12) (-57, 6) (-69, 6) (-71, 21) material stone thickness wall_t
  door between g_commandant and g_nw_bastion width 1.4m swing into g_nw_bastion
  window on g_nw_s at 50% width 0.9m sill 1.5m
  window on g_nw_w at 35% width 0.9m sill 1.5m
  window on g_nw_w at 68% width 0.9m sill 1.5m
  use kijl_tower("g", "Kijlin torni (Ground)")
  stair kijl_stair "Kijl Tower Spiral" at (-51.5, 29.8) size 3.4m x 3.4m model spiral serves [ground, upper, high, towers]

  # North Royal Palace Wing (Linnantupa Vaulted Hall)
  wall g_palace_s (-12.5, 9.5) (8, 9.5) thickness wall_t material stone
  room g_palace "Linnantupa (Vaulted Hall)" at (-12.5, 9.5) size 20.5m x 20m material stone thickness wall_t
  door between g_bell_core and g_palace width 1.6m swing into g_palace
  door d_palace_court "Palace Courtyard Portal" on g_palace_s at 50% width 2.2m type double swing into g_palace
  window on g_palace_s at 22% width 1.2m sill 1.4m
  window on g_palace_s at 78% width 1.2m sill 1.4m
  window on g_palace.north at 25% width 1.1m sill 1.5m
  window on g_palace.north at 50% width 1.1m sill 1.5m
  window on g_palace.north at 75% width 1.1m sill 1.5m
  fixture dining "Banquet Long Table West" at (-5.8, 19.5) size 6.5m x 1.5m
  fixture dining "Banquet Long Table East" at (2.2, 19.5) size 6.0m x 1.5m
  fixture counter "Medieval Stone Hearth" at (-2.0, 27.6) size 4.2m x 1.0m

  # North Curtain Gallery (Ground Armoury) & Church Tower (East)
  room g_north_curtain "North Curtain Armoury" at (8, 20.5) size 31.5m x 9m material stone thickness wall_t
  door between g_palace and g_north_curtain width 1.6m swing into g_north_curtain
  window on g_north_curtain.north at 20% width 1.1m sill 1.4m
  window on g_north_curtain.north at 40% width 1.1m sill 1.4m
  window on g_north_curtain.north at 60% width 1.1m sill 1.4m
  window on g_north_curtain.north at 80% width 1.1m sill 1.4m
  window on g_north_curtain.south at 30% width 1.2m sill 1.4m
  window on g_north_curtain.south at 70% width 1.2m sill 1.4m
  fixture cabinet "Armoury Rack West" at (17, 27.8) size 3.4m x 0.7m
  fixture cabinet "Armoury Rack East" at (30, 27.8) size 3.4m x 0.7m

  room g_church_vest "Church Tower Vestibule" at (39.5, 13) size 15m x 9.5m material stone thickness wall_t
  door between g_north_curtain and g_church_vest width 1.5m swing into g_church_vest
  window on g_church_vest.east at 50% width 1.0m sill 1.4m
  use church_tower("g", "Kirkkotorni (Ground)")
  stair church_stair "Church Tower Spiral" at (47.5, 27.0) size 3.4m x 3.4m model spiral serves [ground, upper, high, towers]

  # East Curtain Wing & Paksu Bastioni (Thick Bastion — Pentagonal Artillery Stronghold)
  wall g_east_w (35.5, -11) (39.5, 13) thickness wall_t material stone
  wall g_east_e (47, -11) (49, 13) thickness wall_t material stone
  room g_east_wing "East Curtain Passage" polygon (35.5, -11) (47, -11) (49, 13) (39.5, 13) material stone thickness wall_t
  door between g_church_vest and g_east_wing width 1.5m swing into g_east_wing
  door d_east_court "East Courtyard Arch" on g_east_w at 50% width 2.0m type double swing into g_east_wing
  window on g_east_w at 22% width 1.1m sill 1.4m
  window on g_east_w at 78% width 1.1m sill 1.4m
  window on g_east_e at 35% width 0.95m sill 1.5m
  window on g_east_e at 68% width 0.95m sill 1.5m

  wall g_thick_sw (32.5, -24.5) (39.5, -31) thickness wall_t material stone
  wall g_thick_se (39.5, -31) (52.5, -27) thickness wall_t material stone
  wall g_thick_e (52.5, -27) (52, -14.5) thickness wall_t material stone
  room g_thick_bastion "Paksu bastioni (Thick Bastion)" polygon (32.5, -24.5) (39.5, -31) (52.5, -27) (52, -14.5) (47, -11) (35.5, -11) (34, -18.5) material stone thickness wall_t
  door between g_east_wing and g_thick_bastion width 1.6m swing into g_thick_bastion
  door d_main_pier "Main Pier Gate" on g_thick_se at 50% width 2.4m type double swing into g_thick_bastion
  window on g_thick_sw at 50% width 0.95m sill 1.5m
  window on g_thick_e at 35% width 0.95m sill 1.5m
  window on g_thick_e at 70% width 0.95m sill 1.5m
  fixture dining "Bastion Garrison Table" at (43.0, -20.0) size 4.0m x 1.3m

  # South Gate Wing & Pikkuportin Bastioni (Angular Southern Star Bastion)
  wall g_south_n (8.5, -18.5) (34, -18.5) thickness wall_t material stone
  wall g_south_se (32.5, -24.5) (18.5, -34) thickness wall_t material stone
  wall g_south_sw (18.5, -34) (8.5, -31) thickness wall_t material stone
  room g_south_wing "South Gatehouse Wing" polygon (8.5, -18.5) (34, -18.5) (32.5, -24.5) (18.5, -34) (8.5, -31) material stone thickness wall_t
  door between g_thick_bastion and g_south_wing width 1.6m swing into g_south_wing
  door d_south_court "South Bailey Arch" on g_south_n at 50% width 2.2m type double swing into g_south_wing
  window on g_south_n at 22% width 1.2m sill 1.4m
  window on g_south_n at 78% width 1.2m sill 1.4m
  window on g_south_se at 35% width 0.95m sill 1.5m
  window on g_south_se at 70% width 0.95m sill 1.5m
  window on g_south_sw at 50% width 0.95m sill 1.5m

  wall g_sb_sw (-16, -29) (-6.5, -46) thickness wall_t material stone
  wall g_sb_se (-6.5, -46) (8.5, -38) thickness wall_t material stone
  wall g_sb_n (8.5, -18.5) (-10, -18.5) thickness wall_t material stone
  room g_south_bastion "Pikkuportin bastioni" polygon (-16, -29) (-6.5, -46) (8.5, -38) (8.5, -18.5) (-10, -18.5) (-16, -23) material stone thickness wall_t
  door between g_south_wing and g_south_bastion width 1.6m swing into g_south_bastion
  window on g_sb_sw at 33% width 0.95m sill 1.5m
  window on g_sb_sw at 67% width 0.95m sill 1.5m
  window on g_sb_se at 33% width 0.95m sill 1.5m
  window on g_sb_se at 67% width 0.95m sill 1.5m
  window on g_sb_n at 50% width 1.1m sill 1.4m
  fixture dining "Garrison Mess Table" at (-3.5, -30.5) size 4.6m x 1.4m
}

# =====================================================================
# LEVEL 1 — KUNINKAANSALI (KING'S HALL), RITARISALI & KIRKKOSALI
# =====================================================================
floor upper "Royal Halls & Ramparts" elevation 5.0m height 4.6m code "1" {
  room u_bell_core "Upper Bell Vestibule" at (-29, 13) size 16.5m x 10m material oak thickness wall_t
  use bell_tower("u", "Kellotorni (Level 1)")

  wall u_spine_e (-17, -5) (-17, 13) thickness wall_t material stone
  wall u_spine_w (-29, 13) (-31.5, -5) thickness wall_t material stone
  room u_west_spine "Inner Keep Gallery" polygon (-31.5, -5) (-17, -5) (-17, 13) (-29, 13) material oak thickness wall_t
  door between u_bell_core and u_west_spine width 1.4m swing into u_west_spine
  window on u_spine_e at 35% width 1.3m sill 1.2m
  window on u_spine_e at 68% width 1.3m sill 1.2m
  window on u_spine_w at 50% width 1.2m sill 1.2m

  # Upper open stone parapet of St. Eric's Tower Ruins (Pyhän Eerikin torni)
  wall u_eric_chord (-24, -5) (-18, -5) thickness wall_t material stone
  wall u_eric_arc (-24, -5) arc (-18, -5) radius 4.2m ccw major segments 20 thickness wall_t material stone
  room u_eric_ruin "Pyhän Eerikin torni (Ruins)" enclose (-21.0, -8.5) material paving
  door on u_eric_chord at 50% width 1.2m
  window on u_eric_arc at 30% width 0.9m sill 1.2m
  window on u_eric_arc at 70% width 0.9m sill 1.2m

  wall u_cmd_s (-46, 12) (-32, 12) thickness wall_t material stone
  room u_commandant "Kommendantin koti" polygon (-46, 12) (-32, 12) (-29, 13) (-29, 23) (-44.5, 23) (-46, 20) material carpet thickness wall_t
  door between u_bell_core and u_commandant width 1.4m swing into u_commandant
  window on u_cmd_s at 33% width 1.3m sill 1.1m
  window on u_cmd_s at 67% width 1.3m sill 1.1m
  fixture bed "Commandant Four-Poster" at (-41.5, 19.5) size 2.2m x 2.4m
  fixture sofa "Drawing Room Settee" at (-34.0, 15.5) size 2.6m x 1.0m
  fixture counter "Writing Desk" at (-35.5, 21.4) size 2.2m x 0.8m

  wall u_nw_s (-57, 6) (-69, 6) thickness wall_t material stone
  wall u_nw_w (-69, 6) (-71, 21) thickness wall_t material stone
  room u_nw_bastion "West Artillery Deck" polygon (-58.5, 25.5) (-44.5, 25.5) (-44.5, 23) (-46, 20) (-46, 12) (-57, 6) (-69, 6) (-71, 21) material stone thickness wall_t
  door between u_commandant and u_nw_bastion width 1.4m swing into u_nw_bastion
  window on u_nw_s at 50% width 1.0m sill 1.2m
  window on u_nw_w at 33% width 1.0m sill 1.2m
  window on u_nw_w at 67% width 1.0m sill 1.2m
  use kijl_tower("u", "Kijlin torni (Level 1)")

  # King's Hall (Kuninkaansali) — grand ceremonial hall in the North Royal Palace
  room u_palace "Kuninkaansali (King's Hall)" at (-12.5, 9.5) size 20.5m x 20m material oak thickness wall_t
  door between u_bell_core and u_palace width 1.6m swing into u_palace
  window on u_palace.north at 20% width 1.6m sill 1.1m
  window on u_palace.north at 40% width 1.6m sill 1.1m
  window on u_palace.north at 60% width 1.6m sill 1.1m
  window on u_palace.north at 80% width 1.6m sill 1.1m
  window on u_palace.south at 25% width 1.6m sill 1.1m
  window on u_palace.south at 50% width 1.6m sill 1.1m
  window on u_palace.south at 75% width 1.6m sill 1.1m
  fixture dining "King's Ceremonial Table" at (-2.2, 19.5) size 10.0m x 1.9m
  fixture counter "Royal High Dais" at (-2.2, 26.8) size 5.0m x 1.2m
  fixture cabinet "Credenza West" at (-10.6, 14.5) size 2.2m x 0.7m

  # Knight's Hall (Ritarisali) along the North Curtain
  room u_north_curtain "Ritarisali (Knight's Hall)" at (8, 20.5) size 31.5m x 9m material oak thickness wall_t
  door between u_palace and u_north_curtain width 1.6m swing into u_north_curtain
  window on u_north_curtain.north at 20% width 1.5m sill 1.1m
  window on u_north_curtain.north at 40% width 1.5m sill 1.1m
  window on u_north_curtain.north at 60% width 1.5m sill 1.1m
  window on u_north_curtain.north at 80% width 1.5m sill 1.1m
  window on u_north_curtain.south at 25% width 1.5m sill 1.1m
  window on u_north_curtain.south at 50% width 1.5m sill 1.1m
  window on u_north_curtain.south at 75% width 1.5m sill 1.1m
  fixture dining "Knights Table West" at (17.5, 25.0) size 7.0m x 1.5m
  fixture dining "Knights Table East" at (30.5, 25.0) size 7.0m x 1.5m

  # Chapel Hall (Kirkkosali) & Church Tower Apse
  room u_church_vest "Kirkkosali (Castle Chapel)" at (39.5, 13) size 15m x 9.5m material stone thickness wall_t
  door between u_north_curtain and u_church_vest width 1.5m swing into u_church_vest
  window on u_church_vest.east at 35% width 1.2m sill 1.1m
  window on u_church_vest.east at 70% width 1.2m sill 1.1m
  window on u_church_vest.west at 50% width 1.3m sill 1.1m
  fixture counter "Chapel Chancel Altar" at (47.0, 20.8) size 3.0m x 0.9m
  fixture sofa "Chapel Pews North" at (47.0, 17.6) size 5.5m x 0.9m
  fixture sofa "Chapel Pews South" at (47.0, 15.2) size 5.5m x 0.9m
  use church_tower("u", "Kirkkotorni (Chapel)")

  # East Rampart & Thick Bastion Artillery Deck
  wall u_east_w (35.5, -11) (39.5, 13) thickness wall_t material stone
  wall u_east_e (47, -11) (49, 13) thickness wall_t material stone
  room u_east_wing "East Rampart Gallery" polygon (35.5, -11) (47, -11) (49, 13) (39.5, 13) material stone thickness wall_t
  door between u_church_vest and u_east_wing width 1.5m swing into u_east_wing
  window on u_east_w at 25% width 1.2m sill 1.2m
  window on u_east_w at 50% width 1.2m sill 1.2m
  window on u_east_w at 75% width 1.2m sill 1.2m
  window on u_east_e at 30% width 1.0m sill 1.2m
  window on u_east_e at 70% width 1.0m sill 1.2m

  wall u_thick_sw (32.5, -24.5) (39.5, -31) thickness wall_t material stone
  wall u_thick_se (39.5, -31) (52.5, -27) thickness wall_t material stone
  wall u_thick_e (52.5, -27) (52, -14.5) thickness wall_t material stone
  room u_thick_bastion "Paksu bastioni (Battery)" polygon (32.5, -24.5) (39.5, -31) (52.5, -27) (52, -14.5) (47, -11) (35.5, -11) (34, -18.5) material stone thickness wall_t
  door between u_east_wing and u_thick_bastion width 1.6m swing into u_thick_bastion
  window on u_thick_sw at 50% width 1.0m sill 1.2m
  window on u_thick_se at 33% width 1.0m sill 1.2m
  window on u_thick_se at 67% width 1.0m sill 1.2m
  window on u_thick_e at 33% width 1.0m sill 1.2m
  window on u_thick_e at 67% width 1.0m sill 1.2m

  wall u_south_n (8.5, -18.5) (34, -18.5) thickness wall_t material stone
  wall u_south_se (32.5, -24.5) (18.5, -34) thickness wall_t material stone
  wall u_south_sw (18.5, -34) (8.5, -31) thickness wall_t material stone
  room u_south_wing "South Rampart Hall" polygon (8.5, -18.5) (34, -18.5) (32.5, -24.5) (18.5, -34) (8.5, -31) material stone thickness wall_t
  door between u_thick_bastion and u_south_wing width 1.6m swing into u_south_wing
  window on u_south_n at 25% width 1.3m sill 1.2m
  window on u_south_n at 50% width 1.3m sill 1.2m
  window on u_south_n at 75% width 1.3m sill 1.2m
  window on u_south_se at 35% width 1.0m sill 1.2m
  window on u_south_se at 70% width 1.0m sill 1.2m
  window on u_south_sw at 50% width 1.0m sill 1.2m

  wall u_sb_sw (-16, -29) (-6.5, -46) thickness wall_t material stone
  wall u_sb_se (-6.5, -46) (8.5, -38) thickness wall_t material stone
  wall u_sb_n (8.5, -18.5) (-10, -18.5) thickness wall_t material stone
  room u_south_bastion "Pikkuportin Battery" polygon (-16, -29) (-6.5, -46) (8.5, -38) (8.5, -18.5) (-10, -18.5) (-16, -23) material stone thickness wall_t
  door between u_south_wing and u_south_bastion width 1.6m swing into u_south_bastion
  window on u_sb_sw at 30% width 1.0m sill 1.2m
  window on u_sb_sw at 70% width 1.0m sill 1.2m
  window on u_sb_se at 30% width 1.0m sill 1.2m
  window on u_sb_se at 70% width 1.0m sill 1.2m
  window on u_sb_n at 50% width 1.2m sill 1.2m
}

# =====================================================================
# LEVEL 2 — KONGRESSISALI (CONGRESS HALL) & UPPER TOWER CHAMBERS
# =====================================================================
floor high "Congress Hall & Upper Towers" elevation 9.6m height 4.4m code "2" {
  room h_bell_core "High Bell Landing" at (-29, 13) size 16.5m x 10m material oak thickness wall_t
  window on h_bell_core.south at 50% width 1.2m sill 1.2m
  use bell_tower("h", "Kellotorni (Level 2)")

  room h_palace "Kongressisali (Congress Hall)" at (-12.5, 9.5) size 20.5m x 20m material oak thickness wall_t
  door between h_bell_core and h_palace width 1.6m swing into h_palace
  window on h_palace.north at 20% width 1.6m sill 1.1m
  window on h_palace.north at 40% width 1.6m sill 1.1m
  window on h_palace.north at 60% width 1.6m sill 1.1m
  window on h_palace.north at 80% width 1.6m sill 1.1m
  window on h_palace.south at 25% width 1.5m sill 1.1m
  window on h_palace.south at 50% width 1.5m sill 1.1m
  window on h_palace.south at 75% width 1.5m sill 1.1m
  fixture dining "Congress Council Table" at (-2.2, 19.5) size 9.0m x 2.0m
  fixture chimney "Palace Great Chimney" at (-10.0, 27.6) size 1.3m x 1.3m height 7.5m

  room h_north_curtain "Upper Curtain Gallery" at (8, 20.5) size 31.5m x 9m material oak thickness wall_t
  door between h_palace and h_north_curtain width 1.6m swing into h_north_curtain
  window on h_north_curtain.north at 22% width 1.4m sill 1.1m
  window on h_north_curtain.north at 50% width 1.4m sill 1.1m
  window on h_north_curtain.north at 78% width 1.4m sill 1.1m
  window on h_north_curtain.south at 33% width 1.3m sill 1.1m
  window on h_north_curtain.south at 67% width 1.3m sill 1.1m

  room h_church_vest "Upper Chapel Gallery" at (39.5, 13) size 15m x 9.5m material stone thickness wall_t
  door between h_north_curtain and h_church_vest width 1.5m swing into h_church_vest
  window on h_church_vest.east at 50% width 1.2m sill 1.2m
  window on h_church_vest.south at 50% width 1.2m sill 1.2m
  use church_tower("h", "Kirkkotorni (Level 2)")

  # Kijl's Tower rises independently on Level 2 via Kijl Spiral
  wall h_kijl_shell (-58.5, 25.5) arc (-44.5, 25.5) radius 7.8m cw major segments 28 (-58.5, 25.5) thickness wall_t material stone
  room h_kijl_tower "Kijlin torni (Level 2)" enclose (-51.5, 29.0) material stone
  window on h_kijl_shell at 14% width 0.85m sill 1.2m
  window on h_kijl_shell at 32% width 0.85m sill 1.2m
  window on h_kijl_shell at 50% width 0.9m sill 1.2m
  window on h_kijl_shell at 68% width 0.85m sill 1.2m
}

# =====================================================================
# LEVEL 3 — THREE SOARING 28-SEGMENT MEDIEVAL ROUND TOWER BELFRIES
# =====================================================================
floor towers "Round Tower Belfries" elevation 14.0m height 4.2m code "3" {
  wall t_kijl_shell (-58.5, 25.5) arc (-44.5, 25.5) radius 7.8m cw major segments 28 (-58.5, 25.5) thickness wall_t material stone
  room t_kijl_tower "Kijlin torni (Belfry)" enclose (-51.5, 29.0) material stone
  window on t_kijl_shell at 14% width 0.85m sill 1.2m
  window on t_kijl_shell at 30% width 0.85m sill 1.2m
  window on t_kijl_shell at 46% width 0.85m sill 1.2m
  window on t_kijl_shell at 62% width 0.85m sill 1.2m
  window on t_kijl_shell at 78% width 0.85m sill 1.2m

  wall t_bell_shell (-28.5, 23.0) arc (-14.5, 23.0) radius 7.8m cw major segments 28 (-28.5, 23.0) thickness wall_t material stone
  room t_bell_tower "Kellotorni (Belfry)" enclose (-21.5, 26.4) material stone
  window on t_bell_shell at 14% width 0.85m sill 1.2m
  window on t_bell_shell at 30% width 0.85m sill 1.2m
  window on t_bell_shell at 46% width 0.85m sill 1.2m
  window on t_bell_shell at 62% width 0.85m sill 1.2m
  window on t_bell_shell at 78% width 0.85m sill 1.2m

  wall t_church_shell (40.5, 22.5) arc (54.5, 22.5) radius 7.8m cw major segments 28 (40.5, 22.5) thickness wall_t material stone
  room t_church_tower "Kirkkotorni (Belfry)" enclose (47.5, 26.0) material stone
  window on t_church_shell at 14% width 0.85m sill 1.2m
  window on t_church_shell at 30% width 0.85m sill 1.2m
  window on t_church_shell at 46% width 0.85m sill 1.2m
  window on t_church_shell at 62% width 0.85m sill 1.2m
  window on t_church_shell at 78% width 0.85m sill 1.2m
}

# =====================================================================
# 3D DARK SLATE ROOFS — SITTING CLEANLY ABOVE WALL TOPS WITH PROPER EAVES
# (Wall tops: Level 1 = 9.68 m, Level 2 = 14.08 m, Level 3 Towers = 18.28 m)
# =====================================================================
roof on olavinlinna floor towers color "#2e3844" {
  # Three Iconic Conical Round Tower Spires (32 segments, +0.85m overhang beyond outer stone face, eave 18.35m > 18.28m)
  cone at (-51.5, 28.94) radius 9.2m eave 18.35m peak 27.6m segments 32
  cone at (-21.5, 26.44) radius 9.2m eave 18.35m peak 28.8m segments 32
  cone at (47.5, 25.94) radius 9.2m eave 18.35m peak 29.5m segments 32

  # 3-Storey North Palace & Curtain Hall Gabled Roofs (eave 14.15m > 14.08m wall top)
  section at (-29.9, 12.1) size 18.2m x 11.7m ridge (-28.5, 17.9) (-13.5, 17.9) eave 14.15m peak 17.8m
  section at (-13.4, 8.6) size 22.3m x 21.8m ridge (-10.5, 19.5) (6.5, 19.5) eave 14.15m peak 20.2m
  section at (7.1, 19.6) size 33.3m x 10.8m ridge (9.0, 25.0) (38.5, 25.0) eave 14.15m peak 18.0m
  section at (38.6, 12.1) size 16.8m x 11.3m ridge (40.5, 17.7) (53.5, 17.7) eave 14.15m peak 17.6m

  # 2-Storey Medieval Wings & Bastion Roofs (eave 9.75m > 9.68m wall top)
  section polygon (-32.4, -5.8) (-16.2, -5.8) (-16.2, 13.6) (-29.8, 13.6) ridge (-24.0, -3.5) (-23.5, 12.0) eave 9.75m peak 13.5m
  section polygon (-46.8, 11.2) (-31.5, 11.2) (-28.4, 12.4) (-28.4, 23.6) (-45.0, 23.6) (-46.8, 20.5) ridge (-44.0, 17.5) (-30.5, 17.5) eave 9.75m peak 13.4m
  section polygon (-59.0, 26.2) (-44.0, 26.2) (-46.5, 11.4) (-57.5, 5.2) (-69.8, 5.2) (-71.8, 21.5) apex (-58.0, 16.0) eave 9.75m peak 13.2m
  section polygon (34.7, -11.6) (47.8, -11.6) (49.8, 13.6) (38.7, 13.6) ridge (41.5, -9.5) (44.0, 12.0) eave 9.75m peak 13.4m
  section polygon (31.8, -24.8) (39.5, -31.9) (53.4, -27.5) (52.9, -14.1) (47.4, -10.2) (34.8, -10.2) apex (43.0, -20.5) eave 9.75m peak 13.6m
  section polygon (7.8, -17.7) (34.8, -17.7) (33.2, -25.1) (18.6, -34.9) (7.8, -31.8) ridge (10.5, -24.5) (31.0, -23.0) eave 9.75m peak 13.4m
  section polygon (-16.8, -29.5) (-6.5, -47.0) (9.3, -38.5) (9.3, -17.7) (-10.6, -17.7) (-16.8, -22.8) apex (-3.5, -31.0) eave 9.75m peak 13.8m
}

# =====================================================================
# OUTDOOR SITE — REAL OPEN-AIR COURTYARDS OF OLAVINLINNA & WOODEN PIER
# =====================================================================
site {
  # Great Inner Courtyard (Iso linnanpiha) — famous Savonlinna Opera Festival stage court
  room iso_linnanpiha "Iso linnanpiha (Great Courtyard)" polygon (-16, -18.5) (34, -18.5) (35.5, -11) (39.5, 13) (39.5, 20.5) (8, 20.5) (8, 9.5) (-17, 9.5) (-17, -5) material paving independent

  # Small Inner Courtyard (Linnanpiha) tucked between West Spine & Commandant's House
  room linnanpiha "Linnanpiha (Inner Court)" polygon (-45, 12) (-32, 12) (-31.5, -5) (-43, 5) material paving independent

  # Eastern Outer Bailey (Suvorovin esilinna)
  room suvorov_bailey "Suvorovin esilinna (Outer Bailey)" polygon (47, -11) (52, -14.5) (58, -21) (74, -21) (71, -6) (68, 23) (54.5, 22.5) (54.5, 13) (49, 13) material paving independent

  # South-West Water Gate Bastion Court (Vesiportin bastioni)
  room water_court "Vesiportin bastioni" polygon (-68, -11) (-68, -2) (-57, 5) (-48, -6) (-55, -11) material paving independent

  # Olavinlinna Pier (Olavinlinna laituri — wooden footbridge approach from Savonlinna)
  room pier "Olavinlinna laituri (Pier)" polygon (43.8, -41.5) (61.7, -39) (62.6, -45) (48, -47) (45.1, -51.2) material timber independent

  # Historic lanterns framing courtyard portals and wooden approach pier
  fixture lamp "Palace Portal Lantern West" at (-5.5, 7.8) size 0.6m x 0.6m height 3.4m
  fixture lamp "Palace Portal Lantern East" at (1.5, 7.8) size 0.6m x 0.6m height 3.4m
  fixture lamp "East Arch Lantern" at (35.5, 1.0) size 0.6m x 0.6m height 3.4m
  fixture lamp "South Bailey Lantern" at (21.0, -16.5) size 0.6m x 0.6m height 3.4m
  fixture lamp "Linnanpiha Lantern" at (-37.0, 8.0) size 0.6m x 0.6m height 3.2m
  fixture lamp "Pier Approach Lantern West" at (46.5, -42.2) size 0.6m x 0.6m height 3.2m
  fixture lamp "Pier Approach Lantern East" at (59.5, -40.2) size 0.6m x 0.6m height 3.2m
  fixture post "Pier Bollard West" at (47.5, -46.2) size 0.35m x 0.35m height 1.1m
  fixture post "Pier Bollard East" at (60.5, -44.2) size 0.35m x 0.35m height 1.1m

  # Savonlinna Opera courtyard timber seating & Nordic island birches / Scots pines
  fixture counter "Opera Festival Stage Apron" at (11.0, -14.8) size 12.0m x 3.2m height 0.9m
  fixture tree "Courtyard Silver Birch" at (19, 13) size 4.2m x 4.2m height 9.0m
  fixture tree "Suvorov Scots Pine North" at (61, 10) size 4.4m x 4.4m height 10.2m
  fixture tree "Suvorov Scots Pine South" at (64, -12) size 4.0m x 4.0m height 9.2m
  fixture tree "Island Birch West" at (-58, -4) size 3.8m x 3.8m height 8.4m
  fixture tree "Linnanpiha Birch" at (-38, 4) size 3.4m x 3.4m height 7.4m
  fixture shrub "Courtyard Juniper East" at (24, 15.5) size 1.8m x 1.8m height 1.3m
  fixture shrub "Bailey Pine Shrub" at (58, 16.5) size 2.0m x 2.0m height 1.4m
}

# Courtyard, bailey, and pier portals connecting all spaces across the island
portal pier <-> g_thick_bastion via d_main_pier attests confirmed
portal iso_linnanpiha <-> g_palace via d_palace_court attests confirmed
portal iso_linnanpiha <-> g_east_wing via d_east_court attests confirmed
portal iso_linnanpiha <-> g_south_wing via d_south_court attests confirmed
portal linnanpiha <-> g_commandant attests assumed
portal suvorov_bailey <-> g_east_wing attests assumed
portal water_court <-> g_nw_bastion attests assumed

zone medieval_towers "1475 Round Towers" spaces [g_kijl_tower, g_bell_tower, g_church_tower, t_kijl_tower, t_bell_tower, t_church_tower] purpose "towers"
zone royal_halls "Royal & Opera Halls" spaces [g_palace, u_palace, h_palace, u_north_curtain, u_church_vest] purpose "ceremonial"

# Declarative architectural intent checks
expect total.area >= 7000m2
expect connected pier and towers.t_church_tower
expect connected pier and towers.t_kijl_tower
expect connected iso_linnanpiha and towers.t_bell_tower
expect all-reachable
expect lint-clean
`;

export function createCastle(): ProjectDocument {
  const result = compileDsl(CASTLE_DSL, { projectId: CASTLE_ID });
  if (!result.ok) {
    throw new Error(
      `Castle sample DSL failed to compile:\n${result.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')}`,
    );
  }
  return result.project;
}
