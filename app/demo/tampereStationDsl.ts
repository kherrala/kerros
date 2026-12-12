import { compileDsl } from '../../src/dsl';
import type { ProjectDocument } from '../../src/model/types';
import { TAMPERE_STATION_ID } from './ids';

/**
 * 100% Pure Code-First Kerros DSL model of **Tampere Railway Station**
 * (*Tampereen rautatieasema*, 1936 Functionalist landmark by Eero Seppälä & Otto Flodin;
 * 36-meter Clock Tower by Aulis Blomstedt, Rautatienkatu 25 / Hämeenkatu 1, Tampere).
 *
 * Compiled directly via `compileDsl()` with zero TypeScript post-passes, composed entirely from
 * generic Kerros architectural categories (`canopy`, `sign`, `clock`, `column`, `vitrine`,
 * `vestibule`, `storefront`, `revolving`, `arch`, `fence`, `windows ... bay ...`, multi-material `roof`).
 *
 * Highlights:
 * - Exact surveyed OSM/MML footprint (`126.2 m × 23.8 m` T-shaped plan, bearing `-1.011°`) sitting
 *   directly at the eastern terminus of Hämeenkatu in Tampere
 * - 6 connected storeys (`1` Street Concourse & Asematunneli Underpass, `2` Track Platform Level &
 *   Asemahalli Mezzanine, `3` Upper Functionalist Offices, plus 3 stacked Clock Tower levels rising
 *   to `36.0 m` with 4 illuminated tower clocks)
 * - Authentic Finnish Functionalist materiality: dressed granite plinth, warm red-brown brick facades,
 *   monumental Hämeenkatu concourse glazing, light limestone upper clock chamber, patinated copper
 *   parapet/lantern caps, and sheltered Track 1 & Island Platform 2–3 canopies
 */
export const TAMPERE_STATION_DSL = `# tampere-station-dsl-v2
project "Tampere Railway Station" {
  origin (23.77304, 61.49854, -1.011)
  basemap map
  city-buildings on
  cadastre off
  lighting day
  view 3d
  camera bearing 56 pitch 56
  datum "Rautatienkatu street concourse = 0 m"
  description "100% Code-First Tampere Railway Station (1936, Eero Seppälä & Otto Flodin; 36 m Clock Tower by Aulis Blomstedt): Functionalist red-brick station at the end of Hämeenkatu with double-height Asemahalli concourse, Asematunneli underpass, track platforms, cantilevered canopies, and 36 m clock tower"
  initial site
}

let wall_t = 0.52m
let part_t = 0.2m

building station "Tampere Railway Station" exterior brick

# =====================================================================
# EXTERIOR ENVELOPE — SURVEYED 126.2m x 23.8m T-SHAPED FUNCTIONALIST PLAN
# (Main spine x = -3.4..10.1, y = -60.8..65.4; Hämeenkatu hall projects to x = -13.7, y = -30.4..10.8)
# =====================================================================
template station_shell(id, kind, wall_h) {
  if kind == 0 {
    # Street-level dressed Finnish granite plinth
    wall "{id}_hall_w" (-13.7, 10.8) (-13.7, -30.4) thickness wall_t height wall_h material stone color "#7f8388"
    wall "{id}_hall_s" (-13.7, -30.4) (-3.4, -30.4) thickness wall_t height wall_h material stone color "#7f8388"
    wall "{id}_south_w" (-3.4, -30.4) (-3.4, -60.8) thickness wall_t height wall_h material stone color "#7f8388"
    wall "{id}_south_s" (-3.4, -60.8) (10.1, -60.8) thickness wall_t height wall_h material stone color "#7f8388"
    wall "{id}_east" (10.1, -60.8) (10.1, 65.4) thickness wall_t height wall_h material stone color "#7f8388"
    wall "{id}_north_n" (10.1, 65.4) (-3.4, 65.4) thickness wall_t height wall_h material stone color "#7f8388"
    wall "{id}_north_w" (-3.4, 65.4) (-3.4, 10.8) thickness wall_t height wall_h material stone color "#7f8388"
    wall "{id}_hall_n" (-3.4, 10.8) (-13.7, 10.8) thickness wall_t height wall_h material stone color "#7f8388"
  } else {
    # Iconic 1936 Tampere Functionalist warm red-brown kiln brick
    wall "{id}_hall_w" (-13.7, 10.8) (-13.7, -30.4) thickness wall_t height wall_h material brick color "#9b5c4c"
    wall "{id}_hall_s" (-13.7, -30.4) (-3.4, -30.4) thickness wall_t height wall_h material brick color "#9b5c4c"
    wall "{id}_south_w" (-3.4, -30.4) (-3.4, -60.8) thickness wall_t height wall_h material brick color "#9b5c4c"
    wall "{id}_south_s" (-3.4, -60.8) (10.1, -60.8) thickness wall_t height wall_h material brick color "#9b5c4c"
    wall "{id}_east" (10.1, -60.8) (10.1, 65.4) thickness wall_t height wall_h material brick color "#9b5c4c"
    wall "{id}_north_n" (10.1, 65.4) (-3.4, 65.4) thickness wall_t height wall_h material brick color "#9b5c4c"
    wall "{id}_north_w" (-3.4, 65.4) (-3.4, 10.8) thickness wall_t height wall_h material brick color "#9b5c4c"
    wall "{id}_hall_n" (-3.4, 10.8) (-13.7, 10.8) thickness wall_t height wall_h material brick color "#9b5c4c"
  }
}

template station_windows(id, kind) {
  if kind == 0 {
    # Street-level wide shopfront & concourse glazing along Rautatienkatu & Hämeenkatu
    windows "Station street glazing" on "{id}_hall_w" bay 4.0m width 3.1m height 3.4m color "#4c4842"
    windows "Station street glazing" on "{id}_hall_s" bay 3.6m width 2.6m height 3.2m color "#4c4842"
    windows "Station street glazing" on "{id}_south_w" bay 3.8m width 2.9m height 3.2m color "#4c4842"
    windows "Station street glazing" on "{id}_north_w" bay 3.8m width 2.9m height 3.2m color "#4c4842"
    windows "Station street glazing" on "{id}_hall_n" bay 3.6m width 2.6m height 3.2m color "#4c4842"
    windows "Station street glazing" on "{id}_south_s" bay 3.8m width 2.6m height 3.0m color "#4c4842"
    windows "Station street glazing" on "{id}_north_n" bay 3.8m width 2.6m height 3.0m color "#4c4842"
  } else {
    # Rhythmic Functionalist horizontal strip windows + monumental Hämeenkatu hall window grid
    windows "Asemahalli grand glazing" on "{id}_hall_w" bay 3.0m width 2.35m height 2.95m color "#4f4b45"
    windows "Functionalist strip window" on "{id}_hall_s" bay 3.2m width 2.2m height 2.3m color "#4f4b45"
    windows "Functionalist strip window" on "{id}_south_w" bay 3.2m width 2.2m height 2.3m color "#4f4b45"
    windows "Functionalist strip window" on "{id}_south_s" bay 3.4m width 2.2m height 2.3m color "#4f4b45"
    windows "Functionalist strip window" on "{id}_east" bay 3.6m width 2.5m height 2.4m color "#4f4b45"
    windows "Functionalist strip window" on "{id}_north_n" bay 3.4m width 2.2m height 2.3m color "#4f4b45"
    windows "Functionalist strip window" on "{id}_north_w" bay 3.2m width 2.2m height 2.3m color "#4f4b45"
    windows "Functionalist strip window" on "{id}_hall_n" bay 3.2m width 2.2m height 2.3m color "#4f4b45"
  }
}

# =====================================================================
# LEVEL 1 — STREET CONCOURSE (ASEMAHALLI), WINGS & ASEMATUNNELI UNDERPASS
# =====================================================================
floor f1 "Main Concourse & Asematunneli" elevation 0m height 4.6m code "1" {
  use station_shell("f1", 0, 4.45m)

  # Main T-shaped station concourse plate (travertine/terrazzo stone)
  room f1_hall "Asemahalli · Grand Concourse" polygon (-13.7, 10.8) (-13.7, -30.4) (-3.4, -30.4) (-3.4, -60.8) (10.1, -60.8) (10.1, 65.4) (-3.4, 65.4) (-3.4, 10.8) material terrazzo color "#e3ddd1" independent

  # Eastbound Asematunneli pedestrian underpass leading beneath Tracks 1-5 to Island Platform 2-3
  room tunnel_east "Asematunneli · Platform Underpass" at (10.1, -15.5) size 24.0m x 9.0m material terrazzo color "#dbd6cb" thickness 0.3m
  door d_tunnel_entry "Underpass Portal" on tunnel_east.west at 50% width 5.6m height 3.4m type arch color "#c6bfb2"
  door d_tunnel_exit "Tulli / Tammela Tunnel Exit" on tunnel_east.east at 50% width 4.6m height 3.4m type storefront

  # Clock tower structural stairwell core at the north-west corner of the concourse hall
  room tower_base "Clock Tower Stair & Lift Core" at (-13.2, 3.8) size 6.4m x 6.5m material terrazzo color "#dcd6ca" thickness part_t
  door d_f1_tower "Tower Core Door" on tower_base.south at 50% width 1.6m type double

  # North Wing: VR Travel Centre, R-Kioski, Luggage Lockers & Restrooms
  room vr_travel "VR Ticket & Travel Centre" at (-2.8, 16.0) size 11.8m x 14.0m material oak color "#cbb18b" thickness part_t
  door d_f1_vr "Travel Centre Doors" on vr_travel.south at 50% width 2.6m type storefront
  room rkioski "R-Kioski & Espresso Bar" at (-2.8, 32.0) size 11.8m x 12.0m material tile color "#e4e0d8" thickness part_t
  door d_f1_rkioski "Kiosk Entrance" on rkioski.south at 50% width 2.4m type double
  room lockers "Luggage Lockers & Passenger WCs" at (-2.8, 48.0) size 11.8m x 14.0m material tile color "#dfe1df" thickness part_t
  door d_f1_lockers "Locker Hall Doors" on lockers.south at 50% width 2.2m type double
  fixture toilet "Station WC" at (6.5, 58.0) size 0.65m x 0.75m height 0.8m color "#eeeeea"
  fixture basin "Station Washbasin" at (5.0, 58.0) size 0.6m x 0.5m height 0.85m color "#eeeeea"

  # South Wing: Historic Asemaravintola (Station Restaurant), Café & Kitchen
  room restaurant "Asemaravintola · Historic Restaurant" at (-2.8, -50.0) size 12.0m x 18.0m material oak color "#c8ad84" thickness part_t
  door d_f1_rest "Restaurant Grand Doors" on restaurant.north at 50% width 2.8m type storefront
  room rest_kitchen "Restaurant Kitchen & Pantry" at (-2.8, -60.0) size 12.0m x 9.5m material tile color "#e4e2dc" thickness part_t
  door d_f1_kit "Kitchen Pass Door" on rest_kitchen.north at 50% width 1.6m type double

  # Distinct street entrances along Rautatienkatu / Hämeenkatu
  # 1. Iconic Hämeenkatu Main Entrance: recessed glazed vestibule under the wide Functionalist canopy
  door d_main "Hämeenkatu Main Entrance" on f1_hall_w at 24.0m width 7.4m height 3.8m type vestibule
  # 2. North Wing commuter revolving door entrance
  door d_north "North Wing Commuter Entrance" on f1_north_w at 26.0m width 4.6m height 3.6m type revolving
  # 3. South Wing historic restaurant storefront entrance
  door d_south "Asemaravintola Street Entrance" on f1_south_w at 14.0m width 4.8m height 3.6m type storefront
  # 4. North & South side heritage arched portals
  door d_north_arch "Itsenäisyydenkatu Passage" on f1_north_n at 50% width 3.8m height 3.8m type arch color "#c6bfb2"
  door d_south_arch "South Courtyard Portal" on f1_south_s at 50% width 3.6m height 3.8m type arch color "#c6bfb2"

  use station_windows("f1", 0)

  # Functionalist colonnade piers framing the double-height Asemahalli concourse
  fixture column "Concourse Pier" at (-10.0, -25.0) size 0.75m x 0.75m height 4.6m material stone color "#d9d2c5"
  fixture column "Concourse Pier" at (-10.0, -15.0) size 0.75m x 0.75m height 4.6m material stone color "#d9d2c5"
  fixture column "Concourse Pier" at (-10.0, -5.0) size 0.75m x 0.75m height 4.6m material stone color "#d9d2c5"
  fixture column "Concourse Pier" at (0.5, -25.0) size 0.75m x 0.75m height 4.6m material stone color "#d9d2c5"
  fixture column "Concourse Pier" at (0.5, -15.0) size 0.75m x 0.75m height 4.6m material stone color "#d9d2c5"
  fixture column "Concourse Pier" at (0.5, -5.0) size 0.75m x 0.75m height 4.6m material stone color "#d9d2c5"

  # Passenger benches, departure info kiosks, café seating & restaurant tables
  fixture vitrine "VR Info & Ticket Island" at (-5.5, -13.0) size 3.6m x 1.2m height 1.15m color "#46413b"
  fixture sofa "Waiting Bench" at (-5.5, -21.0) size 3.0m x 1.0m height 0.78m color "#5a6672"
  fixture sofa "Waiting Bench" at (-5.5, -4.5) size 3.0m x 1.0m height 0.78m color "#5a6672"
  fixture counter "VR Service Desk" at (3.2, 23.0) size 6.0m x 1.0m height 1.05m color "#8b7355"
  fixture dining "Restaurant Table" at (1.2, -37.5) size 2.2m x 1.0m height 0.75m
  fixture dining "Restaurant Table" at (5.6, -37.5) size 2.2m x 1.0m height 0.75m
  fixture dining "Restaurant Table" at (1.2, -43.5) size 2.2m x 1.0m height 0.75m
  fixture dining "Restaurant Table" at (5.6, -43.5) size 2.2m x 1.0m height 0.75m

  # Vertical circulation: Concourse escalators, main stairs, accessible lifts, platform stairs & clock tower spiral
  stair esc_main_up "Platform Escalator Up" at (4.5, -20.5) size 1.5m x 9.6m rotation 0 model escalator travel up well "esc-station" serves [f1, f2]
  stair esc_main_dn "Platform Escalator Down" at (6.8, -20.5) size 1.5m x 9.6m rotation 180 model escalator travel down well "esc-station" serves [f1, f2]
  stair stair_main "Grand Concourse Stair" at (5.5, 2.5) size 2.8m x 7.6m serves [f1, f2, f3]
  elevator lift_main "Concourse Lift" at (2.2, 7.5) size 2.2m x 2.0m doors [front] serves [f1, f2, f3]
  stair stair_south "South Wing Stair" at (5.8, -28.0) size 2.4m x 6.4m serves [f1, f2, f3]
  elevator lift_north "North Wing Lift" at (6.5, 45.5) size 2.2m x 2.0m doors [front] serves [f1, f2, f3]
  stair stair_tower "Clock Tower Spiral Stair" at (-10.0, 7.0) size 3.2m x 3.2m model spiral serves [f1, f2, f3, t1, t2, t3]
  # Underpass stairs & accessible lift rising up to Island Platform 2-3
  stair stair_plat2 "Platform 2-3 Stair" at (25.5, -11.0) size 2.6m x 7.6m serves [f1, f2]
  elevator lift_plat2 "Platform 2-3 Lift" at (29.5, -11.0) size 2.2m x 2.0m doors [front] serves [f1, f2]
}

# =====================================================================
# LEVEL 2 — TRACK PLATFORM LEVEL (LAITURIT 1-3) & ASEMAHALLI MEZZANINE
# =====================================================================
floor f2 "Track Platforms & Mezzanine" elevation 4.6m height 4.2m code "2" {
  use station_shell("f2", 1, 4.04m)

  # Mezzanine floor plate with double-height void overlooking Asemahalli below
  room f2_hall "Asemahalli Mezzanine & Platform Gallery" polygon (-13.7, 10.8) (-13.7, -30.4) (-3.4, -30.4) (-3.4, -60.8) (10.1, -60.8) (10.1, 65.4) (-3.4, 65.4) (-3.4, 10.8) material terrazzo color "#e3ddd1" independent
  hole in f2_hall at (-11.2, -23.5) size 10.6m x 22.0m

  # Track 1 Side Platform (directly connected from Level 2 east facade) & Island Platform 2-3
  room plat_1 "Track 1 Platform · Laituri 1" at (10.1, -55.0) size 6.2m x 110.0m material paving color "#b9b6ae" independent
  room plat_23 "Island Platform · Laituri 2-3" at (22.0, -55.0) size 10.5m x 110.0m material paving color "#b9b6ae" independent
  door d_plat1_c "Platform 1 Main Doors" on f2_east at 56.0m width 5.2m height 3.4m type storefront
  door d_plat1_n "Platform 1 North Doors" on f2_east at 88.0m width 3.4m height 3.2m type double
  door d_plat1_s "Platform 1 South Doors" on f2_east at 24.0m width 3.4m height 3.2m type double

  # Bronze-and-glass mezzanine balustrade overlooking the double-height concourse
  fence f2_rail_w (-11.2, -23.5) (-11.2, -1.5) height 1.1m thickness 0.08m color "#6c5a42"
  fence f2_rail_e (-0.6, -23.5) (-0.6, -1.5) height 1.1m thickness 0.08m color "#6c5a42"
  fence f2_rail_s (-11.2, -23.5) (-0.6, -23.5) height 1.1m thickness 0.08m color "#6c5a42"
  fence f2_rail_n (-11.2, -1.5) (-0.6, -1.5) height 1.1m thickness 0.08m color "#6c5a42"

  # Clock tower core + VR Lounge + South Wing Upper Restaurant Gallery + North Wing Offices
  room f2_tower "Clock Tower Shaft · Level 2" at (-13.2, 3.8) size 6.4m x 6.5m material terrazzo color "#dcd6ca" thickness part_t
  door d_f2_tower "Tower Stair Door" on f2_tower.south at 50% width 1.6m type double
  room vr_lounge "VR Waiting Lounge & Quiet Gallery" at (-2.8, 16.0) size 11.8m x 22.0m material oak color "#cdb28b" thickness part_t
  door d_f2_lounge "VR Lounge Entrance" on vr_lounge.south at 50% width 2.4m type storefront
  room north_ops "Railway Operations & Dispatch" at (-2.8, 48.0) size 11.8m x 14.0m material carpet color "#c7ccd0" thickness part_t
  door d_f2_ops "Operations Door" on north_ops.south at 50% width 1.6m type double
  room south_dining "Upper Restaurant Salon & Terrace" at (-2.8, -56.0) size 12.0m x 22.0m material oak color "#c8ad84" thickness part_t
  door d_f2_dining "Salon Doors" on south_dining.north at 50% width 2.4m type double

  use station_windows("f2", 1)

  fixture sofa "VR Lounge Seating" at (1.5, 24.0) size 2.8m x 1.1m height 0.8m color "#526573"
  fixture sofa "VR Lounge Seating" at (5.5, 31.0) size 2.8m x 1.1m height 0.8m color "#526573"
  fixture dining "Salon Table" at (1.5, -40.0) size 2.2m x 1.0m height 0.75m
  fixture dining "Salon Table" at (5.8, -40.0) size 2.2m x 1.0m height 0.75m
  fixture dining "Salon Table" at (1.5, -48.0) size 2.2m x 1.0m height 0.75m
  fixture dining "Salon Table" at (5.8, -48.0) size 2.2m x 1.0m height 0.75m
  fixture sofa "Platform 1 Bench" at (13.2, -6.0) size 2.8m x 0.9m height 0.78m rotation 90 color "#4a525a"
  fixture sofa "Platform 1 Bench" at (13.2, 16.0) size 2.8m x 0.9m height 0.78m rotation 90 color "#4a525a"
  fixture sofa "Platform 2-3 Bench" at (27.2, 8.0) size 2.8m x 0.9m height 0.78m rotation 90 color "#4a525a"
  fixture sofa "Platform 2-3 Bench" at (27.2, -28.0) size 2.8m x 0.9m height 0.78m rotation 90 color "#4a525a"
}

# =====================================================================
# LEVEL 3 — UPPER FUNCTIONALIST BRICK STOREY & STATIONMASTER OFFICES
# =====================================================================
floor f3 "Station Offices & Clerestory" elevation 8.8m height 3.8m code "3" {
  use station_shell("f3", 1, 3.65m)

  room f3_hall "Upper Station Office Corridor" polygon (-13.7, 10.8) (-13.7, -30.4) (-3.4, -30.4) (-3.4, -60.8) (10.1, -60.8) (10.1, 65.4) (-3.4, 65.4) (-3.4, 10.8) material terrazzo color "#e3ddd1" independent
  room f3_tower "Clock Tower Shaft · Level 3" at (-13.2, 3.8) size 6.4m x 6.5m material terrazzo color "#dcd6ca" thickness part_t
  door d_f3_tower "Tower Access Door" on f3_tower.south at 50% width 1.6m type double
  room stationmaster "Stationmaster Suite & Archive" at (-12.5, -24.0) size 11.5m x 22.0m material oak color "#cdb28b" thickness part_t
  door d_f3_master "Suite Doors" on stationmaster.east at 50% width 1.8m type double
  room north_offices "VR Regional Offices" at (-2.8, 16.0) size 11.8m x 26.0m material carpet color "#c7ccd0" thickness part_t
  door d_f3_north "Regional Offices Door" on north_offices.south at 50% width 1.8m type double
  room south_offices "Heritage Meeting & Conference Wing" at (-2.8, -56.0) size 12.0m x 24.0m material oak color "#cdb28b" thickness part_t
  door d_f3_south "Conference Wing Doors" on south_offices.north at 50% width 1.8m type double

  use station_windows("f3", 1)
  fixture dining "Conference Table" at (-6.8, -13.0) size 4.6m x 1.5m height 0.75m rotation 90
  fixture dining "Boardroom Table" at (3.2, -44.0) size 4.4m x 1.5m height 0.75m rotation 90
}

# =====================================================================
# 36-METER FUNCTIONALIST CLOCK TOWER (KELLOTORNI — AULIS BLOMSTEDT 1936)
# =====================================================================
floor t1 "Clock Tower · Lower Brick Shaft" elevation 12.6m height 8.0m code "T1" {
  wall t1_w (-13.7, 10.8) (-13.7, 3.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  wall t1_s (-13.7, 3.8) (-6.7, 3.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  wall t1_e (-6.7, 3.8) (-6.7, 10.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  wall t1_n (-6.7, 10.8) (-13.7, 10.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  room t1_room "Clock Tower Lower Landing" at (-13.7, 3.8) size 7.0m x 7.0m material terrazzo color "#dcd6ca" independent
  window on t1_w at 50% width 1.2m height 5.6m color "#4f4b45"
  window on t1_s at 50% width 1.2m height 5.6m color "#4f4b45"
  window on t1_n at 50% width 1.2m height 5.6m color "#4f4b45"
}

floor t2 "Clock Tower · Upper Brick Shaft" elevation 20.6m height 8.0m code "T2" {
  wall t2_w (-13.7, 10.8) (-13.7, 3.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  wall t2_s (-13.7, 3.8) (-6.7, 3.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  wall t2_e (-6.7, 3.8) (-6.7, 10.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  wall t2_n (-6.7, 10.8) (-13.7, 10.8) thickness wall_t height 7.85m material brick color "#9b5c4c"
  room t2_room "Clock Tower Upper Landing" at (-13.7, 3.8) size 7.0m x 7.0m material terrazzo color "#dcd6ca" independent
  window on t2_w at 50% width 1.2m height 5.6m color "#4f4b45"
  window on t2_s at 50% width 1.2m height 5.6m color "#4f4b45"
  window on t2_n at 50% width 1.2m height 5.6m color "#4f4b45"
}

floor t3 "Clock Tower · Belfry & Clock Chamber" elevation 28.6m height 7.4m code "T3" {
  # Iconic light Functionalist limestone/plaster upper clock chamber crowning the red-brick shaft
  wall t3_w (-13.7, 10.8) (-13.7, 3.8) thickness wall_t height 7.25m material stone color "#dfd9cc"
  wall t3_s (-13.7, 3.8) (-6.7, 3.8) thickness wall_t height 7.25m material stone color "#dfd9cc"
  wall t3_e (-6.7, 3.8) (-6.7, 10.8) thickness wall_t height 7.25m material stone color "#dfd9cc"
  wall t3_n (-6.7, 10.8) (-13.7, 10.8) thickness wall_t height 7.25m material stone color "#dfd9cc"
  room t3_room "Clock Mechanism & Observation Room" at (-13.7, 3.8) size 7.0m x 7.0m material terrazzo color "#dcd6ca" independent
  window on t3_w at 50% width 3.6m height 1.4m sill 5.2m color "#4f4b45"
  window on t3_e at 50% width 3.6m height 1.4m sill 5.2m color "#4f4b45"
  window on t3_n at 50% width 3.6m height 1.4m sill 5.2m color "#4f4b45"
  window on t3_s at 50% width 3.6m height 1.4m sill 5.2m color "#4f4b45"
}

# =====================================================================
# FUNCTIONALIST ROOFSCAPE — MAIN STATION ROOF, TOWER CROWN & PLATFORM CANOPIES
# =====================================================================
roof on station floor t3 color "#5d7e73" {
  # Main 1936 Functionalist station flat zinc-grey roof deck (eave 12.6m) with slim copper parapet trim
  deck polygon (-13.9, 11.0) (-13.9, -30.6) (-3.6, -30.6) (-3.6, -61.0) (10.3, -61.0) (10.3, 65.6) (-3.6, 65.6) (-3.6, 11.0) eave 12.65m color "#7c8387"
  # Central Asemahalli skylight lantern illuminating the double-height concourse below
  section at (-10.8, -22.5) size 9.6m x 20.0m ridge (-6.0, -20.0) (-6.0, -5.0) eave 12.65m peak 14.4m material glass

  # Clock Tower flat patinated copper roof cap + sleek modernist glass roof lantern at 36m
  deck polygon (-13.95, 11.05) (-13.95, 3.55) (-6.45, 3.55) (-6.45, 11.05) eave 36.05m color "#5d7e73"
  section at (-12.2, 5.3) size 4.0m x 4.0m apex (-10.2, 7.3) eave 36.05m peak 38.6m material glass

  # Folded-plate Functionalist platform canopies sheltering Track 1 & Island Platform 2-3 (at platform level +4.6m -> roof 9.2m)
  deck at (10.1, -48.0) size 5.6m x 96.0m eave 9.1m color "#8b9094"
  deck at (22.6, -48.0) size 9.2m x 96.0m eave 9.1m color "#8b9094"
  # Concrete rail-bridge deck capping the Asematunneli underpass between Track 1 and Island Platform 2-3
  deck at (10.1, -15.5) size 24.0m x 9.0m eave 4.65m material stone color "#9ea2a4"
}

# =====================================================================
# OUTDOOR SITE — HÄMEENKATU PLAZA, CANOPIES, SIGNS, TOWER CLOCKS & LANTERNS
# =====================================================================
site {
  room plaza "Asema-aukio · Station Square" polygon (-22.0, 70.0) (-22.0, -66.0) (10.6, -66.0) (10.6, 70.0) kind parcel material paving color "#b9b6ae" independent

  # Hämeenkatu grand cantilevered entrance marquee + standing illuminated TAMPERE sign
  fixture canopy main_canopy "Hämeenkatu Main Canopy" at (-13.7, -13.2) size 16.0m x 3.6m height 0.42m base 4.15m rotation -90 color "#2f2c28"
  fixture sign main_sign "TAMPERE" at (-16.85, -13.2) size 9.2m x 0.2m height 1.15m base 4.6m rotation -90 color "#f7f5ef"

  # Flanking cylindrical illuminated travel-info showcase drums at the main Hämeenkatu vestibule
  fixture vitrine main_vitrine_n "Station Info Vitrine North" at (-14.1, -8.5) size 1.5m x 1.5m height 3.1m color "#2f2c28"
  fixture vitrine main_vitrine_s "Station Info Vitrine South" at (-14.1, -17.9) size 1.5m x 1.5m height 3.1m color "#2f2c28"

  # South Wing restaurant marquee & sign
  fixture canopy rest_canopy "Asemaravintola Canopy" at (-3.4, -44.4) size 8.6m x 2.6m height 0.36m base 3.85m rotation -90 color "#2f2c28"
  fixture sign rest_sign "ASEMARAVINTOLA" at (-5.65, -44.4) size 6.8m x 0.18m height 0.62m base 4.24m rotation -90 color "#f7f5ef"

  # Iconic 36m Clock Tower vertical TAMPERE sign (west brick face) + 4 illuminated tower clocks at z = 30.2m!
  fixture sign tower_sign_w "TAMPERE" at (-14.12, 7.3) size 1.25m x 0.16m height 11.2m base 15.6m rotation -90 color "#f7f5ef"
  fixture clock tower_clock_w "Tower Clock West" at (-14.08, 7.3) size 2.8m x 0.36m height 2.8m base 29.8m rotation -90 color "#2f2c28"
  fixture clock tower_clock_e "Tower Clock East" at (-6.32, 7.3) size 2.8m x 0.36m height 2.8m base 29.8m rotation 90 color "#2f2c28"
  fixture clock tower_clock_n "Tower Clock North" at (-10.2, 11.18) size 2.8m x 0.36m height 2.8m base 29.8m rotation 180 color "#2f2c28"
  fixture clock tower_clock_s "Tower Clock South" at (-10.2, 3.42) size 2.8m x 0.36m height 2.8m base 29.8m rotation 0 color "#2f2c28"

  # Station square street lamps
  fixture lamp lamp_plaza_n "Station Square Lamp North" at (-19.0, 2.0) size 0.6m x 0.6m height 4.4m
  fixture lamp lamp_plaza_s "Station Square Lamp South" at (-19.0, -28.0) size 0.6m x 0.6m height 4.4m
  fixture lamp lamp_north "North Wing Lamp" at (-9.5, 42.0) size 0.6m x 0.6m height 4.4m
  fixture lamp lamp_south "South Wing Lamp" at (-9.5, -52.0) size 0.6m x 0.6m height 4.4m

  # Transit wayfinding POIs
  object poi poi_main "Hämeenkatu main entrance" at (-20.0, -13.2) symbol personnel
  object poi poi_tracks "Platforms 1-5" at (27.0, 0.0) symbol info
  object poi poi_taxi "Taxi & tram plaza" at (-19.0, -36.0) symbol driveway
}

# Explicit portals linking Station Square & Asematunneli to the concourse and platforms
portal plaza <-> f1_hall via d_main attests confirmed
portal plaza <-> f1_hall via d_north attests confirmed
portal plaza <-> f1_hall via d_south attests confirmed
portal plaza <-> f1_hall via d_north_arch attests confirmed
portal plaza <-> f1_hall via d_south_arch attests confirmed
portal plaza <-> tunnel_east via d_tunnel_exit attests confirmed
portal f2_hall <-> plat_1 via d_plat1_c attests confirmed
portal f2_hall <-> plat_1 via d_plat1_n attests confirmed
portal f2_hall <-> plat_1 via d_plat1_s attests confirmed

zone passenger_concourse "Passenger Concourse & Platforms" spaces [f1_hall, tunnel_east, f2_hall, plat_1, plat_23, vr_travel, vr_lounge] purpose "transit"
zone clock_tower "36m Functionalist Clock Tower" spaces [tower_base, f2_tower, f3_tower, t1_room, t2_room, t3_room] purpose "landmark"

expect total.area >= 6000m2
expect connected plaza and f1_hall
expect connected plaza and plat_1
expect connected plaza and plat_23
expect connected plaza and t3_room
expect all-reachable
expect lint-clean
`;

export function createTampereStationDsl(): ProjectDocument {
  const result = compileDsl(TAMPERE_STATION_DSL, { projectId: TAMPERE_STATION_ID });
  if (!result.ok) {
    throw new Error(
      `Tampere Railway Station DSL failed to compile:\n${result.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')}`,
    );
  }
  return result.project;
}
