import { compileDsl } from '../../src/dsl';
import type { ProjectDocument } from '../../src/model/types';
import { STOCKMANN_DSL_ID } from './ids';

/**
 * 100% Pure Code-First Kerros DSL model of **Stockmann Helsinki**
 * (Sigurd Frosterus 1930 flagship department store + 1897 Argos Corner by John Settergren),
 * compiled directly via `compileDsl()` with zero TypeScript post-passes.
 *
 * Highlights:
 * - Authentic 11-level Helsinki flagship stack (`-2A` Food Market Herkku, `-1` Power Electronics,
 *   `1` Beauty & Grand Valopiha Hall, `1A` Café Entresol Mezzanine, `2` Men's Fashion, `3` Women's
 *   & Relove, `4` Footwear & Coats, `5` Home & Nordic Design, `6` Children's World & Sport,
 *   `7` Wellness & Pihlajalinna Clinics, `8` Fazer 8th Floor & Restaurant World) at Stockmann's
 *   real ~39 m cornice height
 * - Surveyed MML/OSM footprint with dressed Finnish granite street plinth, weathered Nordic
 *   brown-umber clinker brick, preserved 1897 Argos Jugendstil sandstone corner, and rhythmic
 *   `windows ... bay ...` glazing across every elevation
 * - Hand-authored Stockmann interior architecture directly in DSL: bronze-and-glass Valopiha
 *   balustrades (`fence`), travertine structural colonnade, East & West lift/stair cores,
 *   opposing central escalator banks, feature spiral stairs, glass vitrine display islands,
 *   Argos Corner specialty suites, Pihlajalinna clinics, and Fazer 8th Floor dining & kitchen
 * - Full multi-material Helsinki roofscape (`section`, `deck`, `cone`) and cantilevered dark-bronze
 *   corner entrance awning with suspended Stockmann Clock (`Stockan kello`)
 * - Live-editable in Code Mode: editing any line and re-running rebuilds 100% of the building cleanly
 */
export const STOCKMANN_PURE_DSL = `# stockmann-pure-dsl-v5
project "Stockmann Helsinki · Pure DSL" {
  origin (24.9421808, 60.1683719, 123.045)
  basemap map
  city-buildings on
  cadastre off
  lighting day
  view 3d
  camera bearing 132 pitch 56
  datum "Aleksanterinkatu street level = 0 m"
  description "100% Code-First Stockmann Helsinki (Frosterus 1930 + Argos 1897): granite plinth, brown clinker brick, Argos sandstone corner & copper spire, Valopiha atrium with bronze-glass balustrades, Fazer 8th Floor, and Stockmann Clock beneath the bronze corner awning"
  initial site
}

let wall_t = 0.6m
let part_t = 0.22m

building stockmann "Stockmann Helsinki" exterior darkBrick

# =====================================================================
# EXTERIOR FACADES — SURVEYED MML/OSM FOOTPRINT (ARGOS SEAM AT 44.6, 6.3)
# =====================================================================
template facade_shell(id, kind, has_argos, wall_h) {
  if kind == 0 {
    wall "{id}_aleksi_w" (21.3, -56.7) (-15.8, -42.8) thickness wall_t height wall_h material stone color "#82868c"
    wall "{id}_aleksi_c" (-15.8, -42.8) (-23.8, -34.8) thickness wall_t height wall_h material stone color "#82868c"
    wall "{id}_aleksi_e" (-23.8, -34.8) (-51.6, 2.5) thickness wall_t height wall_h material stone color "#82868c"
    wall "{id}_keskus_n" (-51.6, 2.5) (3.6, 41.9) thickness wall_t height wall_h material stone color "#82868c"
    wall "{id}_keskus_s" (3.6, 41.9) (42.5, 60.5) thickness wall_t height wall_h material stone color "#82868c"
    wall "{id}_mansku_n" (44.6, 6.3) (21.3, -56.7) thickness wall_t height wall_h material stone color "#82868c"
    wall "{id}_argos_espl" (42.5, 60.5) (57.2, 40.2) thickness wall_t height wall_h material stone color "#a49a8c"
    wall "{id}_argos_mansku" (57.2, 40.2) (44.6, 6.3) thickness wall_t height wall_h material stone color "#a49a8c"
  } else {
    if kind == 2 {
      wall "{id}_aleksi_w" (21.3, -56.7) (-15.8, -42.8) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_aleksi_c" (-15.8, -42.8) (-23.8, -34.8) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_aleksi_e" (-23.8, -34.8) (-51.6, 2.5) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_keskus_n" (-51.6, 2.5) (3.6, 41.9) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_keskus_s" (3.6, 41.9) (42.5, 60.5) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_mansku_n" (44.6, 6.3) (21.3, -56.7) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_argos_espl" (42.5, 60.5) (57.2, 40.2) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_argos_mansku" (57.2, 40.2) (44.6, 6.3) thickness wall_t height wall_h material brick color "#7c6861"
    } else {
      wall "{id}_aleksi_w" (21.3, -56.7) (-15.8, -42.8) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_aleksi_c" (-15.8, -42.8) (-23.8, -34.8) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_aleksi_e" (-23.8, -34.8) (-51.6, 2.5) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_keskus_n" (-51.6, 2.5) (3.6, 41.9) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_keskus_s" (3.6, 41.9) (42.5, 60.5) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_mansku_n" (44.6, 6.3) (21.3, -56.7) thickness wall_t height wall_h material brick color "#8a746c"
      if has_argos == 1 {
        wall "{id}_argos_espl" (42.5, 60.5) (57.2, 40.2) thickness wall_t height wall_h material stone color "#dfd2b8"
        wall "{id}_argos_mansku" (57.2, 40.2) (44.6, 6.3) thickness wall_t height wall_h material stone color "#dfd2b8"
      } else {
        wall "{id}_argos_espl" (42.5, 60.5) (57.2, 40.2) thickness wall_t height wall_h material brick color "#8a746c"
        wall "{id}_argos_mansku" (57.2, 40.2) (44.6, 6.3) thickness wall_t height wall_h material brick color "#8a746c"
      }
    }
  }
}

template facade_windows(id, kind) {
  if kind == 0 {
    windows "Stockmann showcase glazing" on "{id}_aleksi_w" bay 3.85m width 3.25m height 4.25m color "#5a534a"
    windows "Stockmann showcase glazing" on "{id}_aleksi_c" bay 3.85m width 3.25m height 4.25m color "#5a534a"
    windows "Stockmann showcase glazing" on "{id}_aleksi_e" bay 3.85m width 3.25m height 4.25m color "#5a534a"
    windows "Stockmann showcase glazing" on "{id}_keskus_n" bay 3.85m width 3.25m height 4.25m color "#5a534a"
    windows "Stockmann showcase glazing" on "{id}_keskus_s" bay 3.85m width 3.25m height 4.25m color "#5a534a"
    windows "Stockmann showcase glazing" on "{id}_mansku_n" bay 3.85m width 3.25m height 4.25m color "#5a534a"
    windows "Stockmann showcase glazing" on "{id}_argos_espl" bay 3.85m width 3.25m height 4.25m color "#5a534a"
    windows "Stockmann showcase glazing" on "{id}_argos_mansku" bay 3.85m width 3.25m height 4.25m color "#5a534a"
  } else {
    if kind == 2 {
      windows "Stockmann attic glazing" on "{id}_aleksi_w" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_aleksi_c" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_aleksi_e" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_keskus_n" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_keskus_s" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_mansku_n" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_argos_espl" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_argos_mansku" bay 2.95m width 1.5m height 2.65m color "#5c554c"
    } else {
      windows "Stockmann glazing" on "{id}_aleksi_w" bay 3.15m width 1.95m height 3.05m color "#5c554c"
      windows "Stockmann glazing" on "{id}_aleksi_c" bay 3.15m width 1.95m height 3.05m color "#5c554c"
      windows "Stockmann glazing" on "{id}_aleksi_e" bay 3.15m width 1.95m height 3.05m color "#5c554c"
      windows "Stockmann glazing" on "{id}_keskus_n" bay 3.15m width 1.95m height 3.05m color "#5c554c"
      windows "Stockmann glazing" on "{id}_keskus_s" bay 3.15m width 1.95m height 3.05m color "#5c554c"
      windows "Stockmann glazing" on "{id}_mansku_n" bay 3.15m width 1.95m height 3.05m color "#5c554c"
      windows "Stockmann glazing" on "{id}_argos_espl" bay 3.15m width 1.95m height 3.05m color "#5c554c"
      windows "Stockmann glazing" on "{id}_argos_mansku" bay 3.15m width 1.95m height 3.05m color "#5c554c"
    }
  }
}

# Structural East & West Lift/Stair/WC Cores + Honed Travertine Valopiha Colonnade
template cores_and_columns(id, wall_h, col_h) {
  room core_east "East Lift & Stair Core" at (20, -4) size 11m x 21m material terrazzo color "#e5e0d7" thickness part_t
  door "{id}_ce_w" "East Gallery Lobby Doors" on core_east.west at 50% width 2.2m type double
  door "{id}_ce_e" "Mannerheimintie Core Doors" on core_east.east at 50% width 1.8m type double
  fixture toilet "East WC" at (28, 2) size 0.65m x 0.75m height 0.8m color "#eeeeea"
  fixture basin "East Washbasin" at (29.4, 2) size 0.6m x 0.5m height 0.85m color "#eeeeea"

  room core_west "West Lift & Stair Core" at (-37, -14) size 10m x 13m material terrazzo color "#e5e0d7" thickness part_t
  door "{id}_cw_e" "West Gallery Lobby Doors" on core_west.east at 50% width 2.0m type double
  fixture toilet "West WC" at (-34, -4) size 0.65m x 0.75m height 0.8m color "#eeeeea"
  fixture basin "West Washbasin" at (-32.6, -4) size 0.6m x 0.5m height 0.85m color "#eeeeea"

  # Sigurd Frosterus honed travertine structural colonnade around Valopiha & sales bays
  fixture column "Column" at (-10, -10) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (18, -10) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (18, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (-10, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (-22, -20) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (-6, -24) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (24, -22) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (-22, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (-4, 30) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (24, 30) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (38, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture column "Column" at (42, 34) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
}

# Bronze-and-glass Valopiha atrium balustrade ringing [-9..17, -9..17] (clear of escalators & spirals)
template valopiha_balustrade(id) {
  fence "{id}_rail_w" (-9, -9) (-9, 17) height 1.1m thickness 0.08m color "#7d6748"
  fence "{id}_rail_e" (17, -9) (17, 17) height 1.1m thickness 0.08m color "#7d6748"
  fence "{id}_rail_s1" (-9, -9) (4.2, -9) height 1.1m thickness 0.08m color "#7d6748"
  fence "{id}_rail_s2" (12.8, -9) (14.4, -9) height 1.1m thickness 0.08m color "#7d6748"
  fence "{id}_rail_n1" (-9, 17) (4.2, 17) height 1.1m thickness 0.08m color "#7d6748"
  fence "{id}_rail_n2" (12.8, 17) (14.4, 17) height 1.1m thickness 0.08m color "#7d6748"
}

# Open-plan boutique glass vitrine islands & lounge seating around the Valopiha promenade
template retail_displays() {
  fixture vitrine "Display island" at (-20, -28) size 3.0m x 1.2m height 1.15m rotation 20 color "#4b443b"
  fixture vitrine "Display island" at (-4, -34) size 3.0m x 1.2m height 1.15m rotation 20 color "#4b443b"
  fixture vitrine "Display island" at (14, -36) size 3.0m x 1.2m height 1.15m rotation 20 color "#4b443b"
  fixture vitrine "Display island" at (28, -28) size 3.0m x 1.2m height 1.15m rotation -70 color "#4b443b"
  fixture vitrine "Display island" at (34, -12) size 3.0m x 1.2m height 1.15m rotation -70 color "#4b443b"
  fixture vitrine "Display island" at (42, 22) size 3.0m x 1.2m height 1.15m rotation -70 color "#4b443b"
  fixture vitrine "Display island" at (36, 42) size 3.0m x 1.2m height 1.15m rotation -35 color "#4b443b"
  fixture vitrine "Display island" at (-24, 6) size 3.0m x 1.2m height 1.15m rotation -35 color "#4b443b"
  fixture vitrine "Display island" at (-12, 24) size 3.0m x 1.2m height 1.15m rotation -35 color "#4b443b"
  fixture vitrine "Display island" at (18, 40) size 3.0m x 1.2m height 1.15m rotation -35 color "#4b443b"
  fixture sofa "Atrium lounge" at (-16, 0) size 2.6m x 1.1m height 0.8m rotation 90 color "#6d7882"
  fixture sofa "Argos lounge" at (46, 32) size 2.6m x 1.1m height 0.8m rotation -70 color "#6d7882"
}

# =====================================================================
# LEVEL -2A — FOOD MARKET HERKKU & ALKO
# =====================================================================
floor b2 "Food Market Herkku & Alko" elevation -11.4m height 7.2m code "-2A" {
  use facade_shell("b2", 0, 0, 7.02m)
  use cores_and_columns("b2", 7.02m, 7.2m)

  room b2_hall "Food Market Herkku · Market Hall" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  room herkku_kitchen "Herkku Bakery & Food Prep" at (-10, 20) size 14m x 10m material tile color "#e4e2dc" thickness part_t
  door d_b2_kitchen "Kitchen Service Door" on herkku_kitchen.south at 50% width 1.8m type double
  room alko_vault "Alko Fine Wines" at (32, 34) size 14m x 12m material oak color "#cdb28b" thickness part_t
  door d_b2_alko "Alko Entrance" on alko_vault.west at 50% width 2.2m type double
  door d_b2_metro "P-CityForum & Metro Tunnel Entrance" on b2_aleksi_e at 16m width 2.8m type double

  use retail_displays()
  fixture dining "Herkku Bistro Table" at (-4, 0) size 2.4m x 1.1m height 0.75m
  fixture dining "Herkku Bistro Table" at (4, 0) size 2.4m x 1.1m height 0.75m
  fixture dining "Herkku Bistro Table" at (11, 0) size 2.4m x 1.1m height 0.75m

  # Central opposing escalator banks, feature spiral stairs & East/West lift/stair shafts
  stair esc_s_up "Escalator up" at (6, -18) size 1.6m x 14.48m rotation 0 model escalator travel up well "esc-south" serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
  stair esc_s_dn "Escalator down" at (11, -18) size 1.6m x 14.48m rotation 180 model escalator travel down well "esc-south" serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
  stair esc_n_up "Escalator up" at (6, 26) size 1.6m x 14.48m rotation 0 model escalator travel up well "esc-north" serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
  stair esc_n_dn "Escalator down" at (11, 26) size 1.6m x 14.48m rotation 180 model escalator travel down well "esc-north" serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
  stair spiral_s "Atrium Spiral South" at (16.5, -11) size 3.6m x 3.6m model spiral serves [b2, b1, f1, f1a, f2, f3, f4, f5, f6, f7, f8]
  stair spiral_n "Atrium Spiral North" at (16.5, 19) size 3.6m x 3.6m model spiral serves [b2, b1, f1, f1a, f2, f3, f4, f5, f6, f7, f8]

  elevator lift_a "Lift A" at (23, 0) size 2.2m x 2.0m doors [front] serves [b2, b1, f1, f1a, f2, f3, f4, f5, f6, f7, f8]
  elevator lift_b "Lift B" at (23, 4) size 2.2m x 2.0m doors [front] serves [b2, b1, f1, f1a, f2, f3, f4, f5, f6, f7, f8]
  elevator lift_c "Lift C" at (28, 8) size 2.2m x 2.0m doors [front] serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
  stair stair_east "Stair East" at (24, 13) size 2.8m x 5.2m serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
  elevator lift_d "Lift D" at (-33, -11) size 2.2m x 2.0m doors [front] serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
  stair stair_west "Stair West" at (-30, -4) size 2.8m x 5.2m serves [b2, b1, f1, f2, f3, f4, f5, f6, f7, f8]
}

# =====================================================================
# LEVEL -1 — POWER ELECTRONICS & CUSTOMER SERVICES
# =====================================================================
floor b1 "Power Electronics & Services" elevation -4.2m height 4.2m code "-1" {
  use facade_shell("b1", 0, 0, 4.02m)
  use cores_and_columns("b1", 4.02m, 4.2m)

  room b1_hall "Power Electronics & Smart Living" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  room service_desk "Customer Service & Tax Free" at (32, 24) size 13m x 12m material oak color "#cdb28b" thickness part_t
  door d_b1_service "Customer Service Entrance" on service_desk.west at 50% width 2.2m type double
  room mister_minit "Mister Minit & Watch Service" at (-22, 10) size 11m x 9m material tile color "#e4e2dc" thickness part_t
  door d_b1_minit "Service Workshop Door" on mister_minit.east at 50% width 1.6m type double

  use retail_displays()
}

# =====================================================================
# LEVEL 1 — STREET LEVEL: FINNISH GRANITE PLINTH & GRAND VALOPIHA HALL
# =====================================================================
floor f1 "Beauty, Cosmetics & Grand Hall" elevation 0m height 7.2m code "1" {
  use facade_shell("f1", 0, 0, 7.02m)
  use cores_and_columns("f1", 7.02m, 7.2m)

  room f1_hall "Valopiha Beauty & Cosmetics Hall" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  room argos_salon "Argos Personal Shopping Salon" at (34, 34) size 13m x 12m material oak color "#cdb28b" thickness part_t
  door d_f1_argos "Personal Shopping Doors" on argos_salon.west at 50% width 2.0m type double
  room espresso_house "Espresso House & Florist" at (-22, 12) size 12m x 10m material oak color "#cdb28b" thickness part_t
  door d_f1_cafe "Café Entrance" on espresso_house.east at 50% width 2.2m type double

  # Iconic Helsinki street entrances using distinct portal types: recessed vestibule (Stockmann Clock chamfered corner),
  # glazed storefronts (Aleksanterinkatu & Mannerheimintie), revolving door (Keskuskatu), and arched stone portal (1897 Argos)
  door d_clock_main "Stockmann Clock entrance" on f1_aleksi_c at 50% width 7.4m height 4.2m type vestibule
  door d_aleksi "Aleksanterinkatu entrance" on f1_aleksi_w at 14.0m width 5.6m height 4.1m type storefront
  door d_mansku "Mannerheimintie entrance" on f1_mansku_n at 24.0m width 6.4m height 4.2m type storefront
  door d_keskus "Keskuskatu entrance" on f1_aleksi_e at 18.5m width 4.8m height 4.0m type revolving
  door d_argos "Argos Esplanadi entrance" on f1_argos_espl at 12.5m width 4.2m height 4.2m type arch color "#cfc3ab"

  use facade_windows("f1", 0)
  use retail_displays()
  # Grand Valopiha central cosmetics counters beneath the soaring skylight
  fixture vitrine "Display island" at (-2, -2) size 4.2m x 1.6m height 1.1m color "#4b443b"
  fixture vitrine "Display island" at (8, -2) size 4.2m x 1.6m height 1.1m color "#4b443b"
  fixture vitrine "Display island" at (-2, 8) size 4.2m x 1.6m height 1.1m color "#4b443b"
  fixture vitrine "Display island" at (8, 8) size 4.2m x 1.6m height 1.1m color "#4b443b"
  fixture dining "Café Table" at (-18, 17) size 1.8m x 1.0m height 0.75m
  fixture dining "Café Table" at (-14, 17) size 1.8m x 1.0m height 0.75m
}

# =====================================================================
# LEVEL 1A — HISTORIC CAFÉ ENTRESOL MEZZANINE GALLERY (WARM OAK)
# =====================================================================
floor f1a "Café Entresol & Accessories · 1A" elevation 3.6m height 3.6m mezzanine code "1A" {
  room entresol "Café Entresol Gallery" at (-16, -16) size 40m x 40m material oak color "#cdb28b" independent
  hole in entresol at (-9, -9) size 26m x 26m

  room cafe_kitchen "Entresol Café Kitchen" at (8, -16) size 11m x 4m material tile color "#e4e2dc" thickness 0.16m
  door d_f1a_kit "Kitchen Pass Door" on cafe_kitchen.west at 50% width 1.4m

  use valopiha_balustrade("f1a")
  # Outer mezzanine gallery bronze balustrades overlooking the double-height ground hall
  fence f1a_out_w (-16, -16) (-16, 24) height 1.1m thickness 0.08m color "#7d6748"
  fence f1a_out_s (-16, -16) (8, -16) height 1.1m thickness 0.08m color "#7d6748"
  fence f1a_out_n (-16, 24) (24, 24) height 1.1m thickness 0.08m color "#7d6748"
  fence f1a_out_e (24, 10) (24, 24) height 1.1m thickness 0.08m color "#7d6748"

  fixture dining "Entresol Café Table" at (-12.5, -12.5) size 2.0m x 1.0m height 0.75m
  fixture dining "Entresol Café Table" at (-12.5, 0) size 2.0m x 1.0m height 0.75m
  fixture dining "Entresol Café Table" at (-12.5, 12) size 2.0m x 1.0m height 0.75m
  fixture dining "Entresol Café Table" at (-2, 20.5) size 2.0m x 1.0m height 0.75m
  fixture dining "Entresol Café Table" at (6, 20.5) size 2.0m x 1.0m height 0.75m
  fixture sofa "Entresol Lounge" at (-2, -13) size 2.4m x 1.0m height 0.8m color "#6d7882"
}

# =====================================================================
# LEVELS 2-6 — OPEN DEPARTMENT STORE SALES FLOORS + ARGOS CORNER WINGS
# =====================================================================
floor f2 "Men's Fashion & Tailoring" elevation 7.2m height 4.2m code "2" {
  use facade_shell("f2", 1, 1, 4.02m)
  use cores_and_columns("f2", 4.02m, 4.2m)

  room f2_hall "Men's Fashion & Contemporary" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  hole in f2_hall at (-9, -9) size 26m x 26m
  room tailor_salon "Argos Made-to-Measure Salon" at (32, 32) size 14m x 12m material oak color "#cdb28b" thickness part_t
  door d_f2_tailor "Tailor Salon Entrance" on tailor_salon.west at 50% width 2.0m type double
  room fitting_w "Men's Fitting Suites" at (-22, 10) size 11m x 10m material carpet color "#cfd3d6" thickness part_t
  door d_f2_fit "Fitting Lounge Door" on fitting_w.east at 50% width 1.8m type double

  use valopiha_balustrade("f2")
  use facade_windows("f2", 1)
  use retail_displays()
}

floor f3 "Women's Fashion & Relove" elevation 11.4m height 4.2m code "3" {
  use facade_shell("f3", 1, 1, 4.02m)
  use cores_and_columns("f3", 4.02m, 4.2m)

  room f3_hall "Women's Designer & Nordic Fashion" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  hole in f3_hall at (-9, -9) size 26m x 26m
  room relove_cafe "Argos Relove Boutique & Café" at (32, 32) size 14m x 12m material oak color "#cdb28b" thickness part_t
  door d_f3_relove "Relove Entrance" on relove_cafe.west at 50% width 2.2m type double
  room styling_suite "Women's Styling & Fitting Suite" at (-22, 10) size 11m x 10m material carpet color "#cfd3d6" thickness part_t
  door d_f3_style "Styling Suite Door" on styling_suite.east at 50% width 1.8m type double

  use valopiha_balustrade("f3")
  use facade_windows("f3", 1)
  use retail_displays()
  fixture dining "Relove Café Table" at (37, 36) size 2.0m x 1.0m height 0.75m
  fixture dining "Relove Café Table" at (42, 40) size 2.0m x 1.0m height 0.75m
}

floor f4 "Footwear, Coats & Luggage" elevation 15.6m height 4.2m code "4" {
  use facade_shell("f4", 1, 1, 4.02m)
  use cores_and_columns("f4", 4.02m, 4.2m)

  room f4_hall "Footwear Gallery, Coats & Halti" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  hole in f4_hall at (-9, -9) size 26m x 26m
  room luggage_room "Argos Travel & Leather Gallery" at (32, 32) size 14m x 12m material oak color "#cdb28b" thickness part_t
  door d_f4_luggage "Travel Gallery Doors" on luggage_room.west at 50% width 2.2m type double
  room shoe_stock "Footwear Care & Stock Suite" at (-22, 10) size 11m x 10m material tile color "#e4e2dc" thickness part_t
  door d_f4_stock "Stockroom Door" on shoe_stock.east at 50% width 1.6m type double

  use valopiha_balustrade("f4")
  use facade_windows("f4", 1)
  use retail_displays()
}

floor f5 "Home & Nordic Design" elevation 19.8m height 4.2m code "5" {
  use facade_shell("f5", 1, 1, 4.02m)
  use cores_and_columns("f5", 4.02m, 4.2m)

  room f5_hall "Marimekko, Iittala & Finnish Home" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  hole in f5_hall at (-9, -9) size 26m x 26m
  room design_studio "Argos Vepsäläinen Design Studio" at (32, 32) size 14m x 12m material oak color "#cdb28b" thickness part_t
  door d_f5_design "Design Studio Doors" on design_studio.west at 50% width 2.2m type double
  room textile_atelier "Nordic Home Consultation" at (-22, 10) size 11m x 10m material oak color "#cdb28b" thickness part_t
  door d_f5_textile "Consultation Door" on textile_atelier.east at 50% width 1.8m type double

  use valopiha_balustrade("f5")
  use facade_windows("f5", 1)
  use retail_displays()
}

floor f6 "Children's World, XS Toys & Sport" elevation 24.0m height 4.2m code "6" {
  use facade_shell("f6", 1, 0, 4.02m)
  use cores_and_columns("f6", 4.02m, 4.2m)

  room f6_hall "XS Lelut Toy World & Outdoor Sport" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e6dfcf" independent
  hole in f6_hall at (-9, -9) size 26m x 26m
  room family_lounge "Family Nursing & Play Lounge" at (-22, 10) size 12m x 10m material oak color "#cdb28b" thickness part_t
  door d_f6_family "Family Lounge Doors" on family_lounge.east at 50% width 2.0m type double
  room sport_service "Outdoor & Ski Fitting Studio" at (32, 32) size 13m x 12m material carpet color "#cfd3d6" thickness part_t
  door d_f6_sport "Sport Studio Doors" on sport_service.west at 50% width 2.0m type double

  use valopiha_balustrade("f6")
  use facade_windows("f6", 1)
  use retail_displays()
}

# =====================================================================
# LEVEL 7 — WELLNESS, PIHLAJALINNA CLINICS & BEAUTY SERVICES
# =====================================================================
floor f7 "Wellness, Pihlajalinna Clinics & Beauty" elevation 28.2m height 4.2m code "7" {
  use facade_shell("f7", 1, 0, 4.02m)
  use cores_and_columns("f7", 4.02m, 4.2m)

  room wellness_hall "Stockmann First Lounge & Wellness Gallery" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo color "#e5e0d7" independent
  hole in wellness_hall at (-9, -9) size 26m x 26m

  room pihlajalinna "Pihlajalinna Medical & Dental Clinic" at (-22, 2) size 11m x 17m material carpet color "#cfd3d6" thickness part_t
  door d_f7_clinic "Clinic Reception Doors" on pihlajalinna.east at 50% width 2.0m type double
  room instrumentarium "Instrumentarium Opticians" at (-6, 21) size 12m x 9m material oak color "#cdb28b" thickness part_t
  door d_f7_opt "Opticians Entrance" on instrumentarium.south at 50% width 1.8m type double
  room white_dress "White Dress Bridal Salon" at (32, 30) size 14m x 14m material oak color "#cdb28b" thickness part_t
  door d_f7_bridal "Bridal Salon Doors" on white_dress.west at 50% width 2.0m type double
  room spa_suite "Hair, Nail & Physiotherapy Studio" at (15, -34) size 11m x 12m material oak color "#cdb28b" thickness part_t
  door d_f7_spa "Spa Reception Doors" on spa_suite.west at 50% width 1.8m type double

  use valopiha_balustrade("f7")
  use facade_windows("f7", 1)
  fixture sofa "First Lounge Seating" at (-15, -24) size 2.8m x 1.1m height 0.8m color "#6d7882"
  fixture sofa "First Lounge Seating" at (0, -32) size 2.8m x 1.1m height 0.8m color "#6d7882"
  fixture sofa "Valopiha Reading Lounge" at (22, 24) size 2.6m x 1.1m height 0.8m color "#6d7882"
}

# =====================================================================
# LEVEL 8 — FAZER 8TH FLOOR, RESTAURANT WORLD & CHAMPAGNE BAR
# =====================================================================
floor f8 "Fazer 8th Floor & Restaurant World" elevation 32.4m height 4.2m code "8" {
  use facade_shell("f8", 2, 0, 4.02m)
  use cores_and_columns("f8", 4.02m, 4.2m)

  room fazer_hall "Fazer 8th Floor · Food Market & Dining" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material oak color "#c9ad85" independent
  hole in fazer_hall at (-9, -9) size 26m x 26m

  room fazer_kitchen "Fazer Main Kitchen & Bakery" at (-22, 2) size 11m x 16m material tile color "#e4e2dc" thickness part_t
  door d_f8_kitchen "Kitchen Pass Doors" on fazer_kitchen.east at 50% width 2.0m type double
  room private_dining "Frosterus Private Dining & Boardroom" at (32, 30) size 14m x 14m material oak color "#cdb28b" thickness part_t
  door d_f8_priv "Private Dining Doors" on private_dining.west at 50% width 2.0m type double
  room tourist_service "Tourist & Main Service Point" at (15, -34) size 11m x 12m material terrazzo color "#e5e0d7" thickness part_t
  door d_f8_info "Service Point Doors" on tourist_service.west at 50% width 2.0m type double

  use valopiha_balustrade("f8")
  use facade_windows("f8", 2)

  # Sunlit Nordic dining tables & champagne bar framing the Valopiha skylight & Helsinki views
  fixture dining "Fazer Dining Table" at (-18, -28) size 2.6m x 1.1m height 0.75m rotation 20
  fixture dining "Fazer Dining Table" at (-6, -34) size 2.6m x 1.1m height 0.75m rotation 20
  fixture dining "Fazer Dining Table" at (10, -38) size 2.6m x 1.1m height 0.75m rotation 20
  fixture dining "Fazer Dining Table" at (-18, -18) size 2.4m x 1.1m height 0.75m
  fixture dining "Fazer Dining Table" at (-16, -4) size 2.4m x 1.1m height 0.75m rotation 90
  fixture dining "Fazer Dining Table" at (36, -10) size 2.4m x 1.1m height 0.75m rotation -70
  fixture dining "Fazer Dining Table" at (42, 14) size 2.4m x 1.1m height 0.75m rotation -70
  fixture dining "Boardroom Table" at (39, 37) size 6.0m x 1.6m height 0.75m rotation -70
  fixture counter "Fazer Bakery & Pastry Bar" at (-9, 10) size 1.1m x 7.0m height 1.05m
  fixture sofa "Champagne Bar Lounge" at (20, 38) size 2.8m x 1.1m height 0.8m rotation -35 color "#6d7882"
  fixture sofa "Panoramic View Lounge" at (-2, 32) size 2.8m x 1.1m height 0.8m rotation -35 color "#6d7882"
}

# =====================================================================
# MULTI-MATERIAL HELSINKI ROOFSCAPE (REAL ~39M FROSTERUS EAVE HEIGHT)
# =====================================================================
roof on stockmann floor f8 color "#62897a" {
  # Oxidized Helsinki copper-verdigris mansard apron (eave 36.75m > f8 wall top 36.50m)
  section polygon (21.41, -57.24) (-16.07, -43.28) (-13.93, -39.51) (20.44, -52.31) ridge (20.44, -52.31) (-13.93, -39.51) eave 36.75m peak 42.2m
  section polygon (-16.07, -43.28) (-24.17, -35.21) (-21.35, -32.11) (-13.93, -39.51) ridge (-13.93, -39.51) (-21.35, -32.11) eave 36.75m peak 42.2m
  section polygon (-24.17, -35.21) (-52.15, 2.5) (-47.01, 2.47) (-21.35, -32.11) ridge (-21.35, -32.11) (-47.01, 2.47) eave 36.75m peak 42.2m
  section polygon (-52.15, 2.5) (3.52, 42.44) (4.04, 39.09) (-47.01, 2.47) ridge (-47.01, 2.47) (4.04, 39.09) eave 36.75m peak 42.2m
  section polygon (3.52, 42.44) (42.77, 60.98) (40.03, 56.1) (4.04, 39.09) ridge (4.04, 39.09) (40.03, 56.1) eave 36.75m peak 42.2m
  section polygon (42.77, 60.98) (57.63, 40.54) (53.66, 37.35) (40.03, 56.1) ridge (40.03, 56.1) (53.66, 37.35) eave 36.75m peak 42.2m
  section polygon (57.63, 40.54) (45.15, 6.37) (42.21, 6.02) (53.66, 37.35) ridge (53.66, 37.35) (42.21, 6.02) eave 36.75m peak 42.2m
  section polygon (45.15, 6.37) (21.41, -57.24) (20.44, -52.31) (42.21, 6.02) ridge (42.21, 6.02) (20.44, -52.31) eave 36.75m peak 42.2m

  # Weathered architectural zinc-grey inner roof deck
  deck polygon (20.44, -52.31) (-13.93, -39.51) (-21.35, -32.11) (-47.01, 2.47) (4.04, 39.09) (40.03, 56.1) (53.66, 37.35) (42.21, 6.02) eave 42.2m color "#8a9093"

  # Dressed stone skylight parapet curb + two-tier stepped Valopiha glass atrium lantern
  section at (-10.2, -10.2) size 28.4m x 28.4m ridge (-6, 4) (14, 4) eave 42.2m peak 43.05m material stone color "#b5b2aa"
  section at (-9.6, -9.6) size 27.2m x 27.2m ridge (-6, 4) (14, 4) eave 43.05m peak 46.0m material glass
  section at (-6.4, -3.5) size 20.8m x 15.0m ridge (-4.5, 4) (12.5, 4) eave 45.4m peak 48.0m material glass

  # North-west Fazer rooftop conservatory pavilion (cleanly inset inside the zinc roof deck)
  section at (-28.0, -12.0) size 13.5m x 20.5m ridge (-21.2, -10) (-21.2, 6.5) eave 42.2m peak 44.6m material stone color "#c2bdb3"
  section at (-28.3, -12.3) size 14.1m x 21.1m ridge (-21.2, -8.5) (-21.2, 5.0) eave 44.58m peak 45.85m color "#658c7d"

  # Rooftop brick mechanical penthouse tower cleanly clear of Valopiha + copper pyramid cap
  section polygon (19.2, -7.2) (25.4, -5.4) (23.8, -0.8) (19.2, -2.6) apex (22.1, -4.0) eave 42.2m peak 46.6m material brick color "#8a746c"
  section polygon (18.88, -7.56) (25.77, -5.56) (24.06, -0.45) (18.85, -2.47) apex (22.1, -4.0) eave 46.55m peak 49.2m color "#658c7d"

  # Paired historic Frosterus brick chimney stacks with patinated copper caps
  section at (21.0, 15.2) size 3.0m x 2.6m apex (22.5, 16.5) eave 42.2m peak 46.0m material brick color "#8a746c"
  section at (20.76, 14.96) size 3.48m x 3.08m apex (22.5, 16.5) eave 45.98m peak 46.65m color "#658c7d"
  section at (26.0, 27.7) size 3.0m x 2.6m apex (27.5, 29.0) eave 42.2m peak 46.0m material brick color "#8a746c"
  section at (25.76, 27.46) size 3.48m x 3.08m apex (27.5, 29.0) eave 45.98m peak 46.65m color "#658c7d"

  # Lower copper eaves belt crowning the 5-storey 1897 Argos Corner sandstone facade
  section polygon (43.27, 61.06) (57.97, 40.76) (57.2, 40.2) (42.5, 60.5) ridge (42.5, 60.5) (57.2, 40.2) eave 23.95m peak 25.15m color "#5b8173"
  section polygon (58.09, 39.87) (45.49, 5.97) (44.6, 6.3) (57.2, 40.2) ridge (57.2, 40.2) (44.6, 6.3) eave 23.95m peak 25.15m color "#5b8173"

  # Iconic 1897 Argos Corner steep conical copper turret spire with brass finial
  cone at (54.2, 40.4) radius 4.35m eave 36.75m peak 50.4m segments 24 color "#5c8374"
}

# =====================================================================
# OUTDOOR SITE — PAVED FORECOURT, BRONZE AWNING + STOCKMANN CLOCK
# =====================================================================
site {
  room forecourt "Property boundary" polygon (22.65, -63.57) (-19.26, -48.89) (-28.51, -39.98) (-58.6, 2.54) (2.53, 48.82) (45.93, 66.6) (62.66, 44.58) (51.55, 7.13) kind parcel material paving color "#b9b6ae" independent

  # Chamfered Aleksanterinkatu × Keskuskatu main entrance composed from generic architectural primitives:
  # backlit coffered canopy, standing illuminated lettering, suspended Stockan kello clock & cylindrical showcase drums
  fixture canopy main_canopy "Main Entrance Canopy" at (-19.8, -38.8) size 11.4m x 3.5m height 0.42m base 4.35m rotation -45 color "#2d2a26"
  fixture sign main_sign "STOCKMANN" at (-21.95, -40.95) size 10.6m x 0.2m height 1.15m base 4.78m rotation -45 color "#f7f5ef"
  fixture clock stockan_kello "Stockan kello" at (-21.85, -40.85) size 0.96m x 0.34m height 0.96m base 3.22m rotation -45 color "#2d2a26"
  fixture vitrine clock_vitrine_w "Entrance Showcase West" at (-22.63, -36.61) size 1.7m x 1.7m height 3.2m color "#2d2a26"
  fixture vitrine clock_vitrine_e "Entrance Showcase East" at (-17.61, -41.63) size 1.7m x 1.7m height 3.2m color "#2d2a26"

  # Mannerheimintie grand entrance marquee & illuminated fascia lettering
  fixture canopy mansku_canopy "Mannerheimintie Canopy" at (36.27, -16.21) size 12.6m x 3.2m height 0.4m base 4.35m rotation 69.7 color "#2d2a26"
  fixture sign mansku_sign "STOCKMANN" at (38.91, -17.19) size 7.4m x 0.2m height 0.88m base 4.76m rotation 69.7 color "#f7f5ef"

  # Vertical illuminated corner signs flanking both brick faces of the Aleksanterinkatu × Mannerheimintie corner
  fixture sign corner_sign_aleksi "STOCKMANN" at (20.29, -56.77) size 1.15m x 0.16m height 14.8m base 7.8m rotation -20.54 color "#f7f5ef"
  fixture sign corner_sign_mansku "STOCKMANN" at (22.01, -55.98) size 1.15m x 0.16m height 14.8m base 7.8m rotation 69.7 color "#f7f5ef"

  # Boulevard street lanterns framing the corner, Aleksanterinkatu, Mannerheimintie & Esplanadi
  fixture lamp lantern_clock "Stockmann Clock Corner Lantern" at (23.8, -59.6) size 0.6m x 0.6m height 4.2m
  fixture lamp lantern_aleksi "Aleksanterinkatu Lantern" at (-4.5, -50.2) size 0.6m x 0.6m height 4.2m
  fixture lamp lantern_mansku "Mannerheimintie Lantern" at (32.0, -34.0) size 0.6m x 0.6m height 4.2m
  fixture lamp lantern_argos "Argos Esplanadi Lantern" at (59.8, 42.2) size 0.6m x 0.6m height 4.2m

  # Street-level wayfinding POIs
  object poi poi_main "Main entrance" at (21.3, -63) symbol personnel
  object poi poi_goods "Goods delivery" at (50, 48) symbol service
  object poi poi_metro "Metro concourse" at (-40, -30) symbol driveway
}

# Explicit street portals connecting the paved Helsinki forecourt to the Grand Hall
portal forecourt <-> f1_hall via d_clock_main attests confirmed
portal forecourt <-> f1_hall via d_aleksi attests confirmed
portal forecourt <-> f1_hall via d_mansku attests confirmed
portal forecourt <-> f1_hall via d_keskus attests confirmed
portal forecourt <-> f1_hall via d_argos attests confirmed

# Declarative architectural zones & verification checks
zone valopiha_store "Stockmann Main Sales Floors" spaces [b2_hall, b1_hall, f1_hall, entresol, f2_hall, f3_hall, f4_hall, f5_hall, f6_hall, wellness_hall, fazer_hall] purpose "retail"
zone argos_wing "1897 Argos Corner Salons" spaces [argos_salon, tailor_salon, relove_cafe, luggage_room, design_studio, sport_service, white_dress, private_dining] purpose "heritage"

expect total.area >= 48000m2
expect connected forecourt and fazer_hall
expect connected forecourt and entresol
expect connected forecourt and alko_vault
expect all-reachable
expect lint-clean
`;

export function createStockmannDsl(): ProjectDocument {
  const result = compileDsl(STOCKMANN_PURE_DSL, { projectId: STOCKMANN_DSL_ID });
  if (!result.ok) {
    throw new Error(
      `Stockmann Pure DSL sample failed to compile:\n${result.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')}`,
    );
  }
  return result.project;
}
