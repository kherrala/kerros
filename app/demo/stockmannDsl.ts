/**
 * Declarative Kerros Floorplan DSL architecture for **Stockmann Helsinki**
 * (Sigurd Frosterus 1930 main department store + 1897 Argos Corner by John Settergren),
 * aligned to the surveyed MML/OSM footprint at Aleksanterinkatu 52 / Mannerheimintie /
 * Pohjoisesplanadi / Keskuskatu (`origin (24.9421808, 60.1683719, 123.045)`).
 *
 * This DSL is the live architectural source of truth compiled directly by `createDemo()` —
 * generating all 14 above-ground/basement/mezzanine storeys, exterior granite/brick/sandstone
 * facades, rhythmic window bay arrays, street entrances, structural lift/stair cores, travertine
 * Valopiha colonnade, central opposing escalators, feature spiral stairs, multi-material roofscape,
 * and the cantilevered bronze corner entrance awning with Stockmann Clock (`Stockan kello`).
 */
export const STOCKMANN_DSL = `# stockmann-v15
project "Stockmann Helsinki" {
  origin (24.9421808, 60.1683719, 123.045)
  basemap map
  city-buildings on
  cadastre off
  lighting day
  view 3d
  camera bearing 132 pitch 56
  datum "Aleksanterinkatu street level = 0 m"
  description "Stockmann department store · Helsinki"
  initial floor_08
}

let wall_t = 0.6m
let part_t = 0.25m

building building_main "Stockmann Helsinki" exterior darkBrick

# =====================================================================
# REUSABLE ARCHITECTURAL TEMPLATES — SURVEYED MML/OSM FOOTPRINT
# Split cleanly at the 1897 Argos Corner seam (44.6, 6.3)
# =====================================================================
template facade_shell(id, kind, has_argos, wall_h) {
  if kind == 0 {
    # Dressed Finnish grey granite street plinth + warm rusticated 1897 Argos granite corner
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
      # Deeper Frosterus upper-attic clinker brickwork (Levels 8-10)
      wall "{id}_aleksi_w" (21.3, -56.7) (-15.8, -42.8) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_aleksi_c" (-15.8, -42.8) (-23.8, -34.8) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_aleksi_e" (-23.8, -34.8) (-51.6, 2.5) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_keskus_n" (-51.6, 2.5) (3.6, 41.9) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_keskus_s" (3.6, 41.9) (42.5, 60.5) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_mansku_n" (44.6, 6.3) (21.3, -56.7) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_argos_espl" (42.5, 60.5) (57.2, 40.2) thickness wall_t height wall_h material brick color "#7c6861"
      wall "{id}_argos_mansku" (57.2, 40.2) (44.6, 6.3) thickness wall_t height wall_h material brick color "#7c6861"
    } else {
      # Sigurd Frosterus 1930 weathered Nordic brown-umber clinker brick
      wall "{id}_aleksi_w" (21.3, -56.7) (-15.8, -42.8) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_aleksi_c" (-15.8, -42.8) (-23.8, -34.8) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_aleksi_e" (-23.8, -34.8) (-51.6, 2.5) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_keskus_n" (-51.6, 2.5) (3.6, 41.9) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_keskus_s" (3.6, 41.9) (42.5, 60.5) thickness wall_t height wall_h material brick color "#8a746c"
      wall "{id}_mansku_n" (44.6, 6.3) (21.3, -56.7) thickness wall_t height wall_h material brick color "#8a746c"
      if has_argos == 1 {
        # Preserved 1897 Argos Corner (Argoksen talo) in warm Nordic Jugendstil sandstone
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
    # Monumental double-height Aleksanterinkatu / Mannerheimintie / Keskuskatu showcase vitrines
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
      # Classicist upper attic colonnade windows (Levels 8-10)
      windows "Stockmann attic glazing" on "{id}_aleksi_w" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_aleksi_c" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_aleksi_e" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_keskus_n" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_keskus_s" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_mansku_n" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_argos_espl" bay 2.95m width 1.5m height 2.65m color "#5c554c"
      windows "Stockmann attic glazing" on "{id}_argos_mansku" bay 2.95m width 1.5m height 2.65m color "#5c554c"
    } else {
      # Tall rhythmic Sigurd Frosterus vertical retail window bays (Levels 2-7)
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

template service_cores(id, wall_h, col_h, office_door) {
  # East Mannerheimintie structural lift, fire-stair & washroom core [20..31, -4..17]
  wall "{id}_core_e_s" (20, -4) (31, -4) thickness part_t height wall_h material plaster color "#e8e4dc"
  wall "{id}_core_e_e" (31, -4) (31, 17) thickness part_t height wall_h material plaster color "#e8e4dc"
  wall "{id}_core_e_n" (31, 17) (20, 17) thickness part_t height wall_h material plaster color "#e8e4dc"
  wall "{id}_core_e_w" (20, 17) (20, -4) thickness part_t height wall_h material plaster color "#e8e4dc"
  if office_door == 1 {
    door "{id}_core_e_door" "Core entrance" on "{id}_core_e_e" at 12m width 1.6m type double
  } else {
    door "{id}_core_e_door" "Core entrance" on "{id}_core_e_e" at 10.5m width 1.6m type double
  }
  fixture toilet "WC" at (28, 2) size 0.65m x 0.75m height 0.8m color "#eeeeea"

  # West Keskuskatu structural lift, fire-stair & washroom core [-37..-27, -14..-1]
  wall "{id}_core_w_s" (-37, -14) (-27, -14) thickness part_t height wall_h material plaster color "#e8e4dc"
  wall "{id}_core_w_e" (-27, -14) (-27, -1) thickness part_t height wall_h material plaster color "#e8e4dc"
  wall "{id}_core_w_n" (-27, -1) (-37, -1) thickness part_t height wall_h material plaster color "#e8e4dc"
  wall "{id}_core_w_w" (-37, -1) (-37, -14) thickness part_t height wall_h material plaster color "#e8e4dc"
  door "{id}_core_w_door" "Core entrance" on "{id}_core_w_e" at 6.5m width 1.6m type double
  fixture toilet "WC" at (-34, -4) size 0.65m x 0.75m height 0.8m color "#eeeeea"

  # Sigurd Frosterus honed travertine structural colonnade ringing the Valopiha atrium
  fixture post "Column" at (-10, -10) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (18, -10) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (18, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (-10, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (-22, -20) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (-6, -24) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (24, -22) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (-22, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (-4, 30) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (24, 30) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (38, 18) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
  fixture post "Column" at (42, 34) size 0.8m x 0.8m height col_h material stone color "#dcd5c8"
}

template floor_slab(label, has_void) {
  # Full structural concrete slab across the surveyed MML/OSM footprint (continuous under cores)
  room plate "{label}" polygon (21.3, -56.7) (-15.8, -42.8) (-23.8, -34.8) (-51.6, 2.5) (3.6, 41.9) (42.5, 60.5) (57.2, 40.2) (44.6, 6.3) material terrazzo independent
  if has_void == 1 {
    hole in plate at (-9, -9) size 26m x 26m
  }
}

# =====================================================================
# BASEMENT LEVELS (-2A HERKKU FOOD HALL, -1A WELLNESS GALLERY, -1 POWER)
# =====================================================================
floor floor_basement "Food Market Herkku & Alko" elevation -11.4m height 7.2m code "-2A" {
  use facade_shell("bm", 0, 0, 7.02m)
  use service_cores("bm", 7.02m, 7.2m, 0)
  use floor_slab("Food Market Herkku & Alko", 0)

  # Central opposing escalator banks, feature spiral stairs & East/West lift/stair shafts
  stair esc_s_up "Escalator up" at (6, -18) size 1.6m x 14.48m rotation 0 model escalator travel up well "escalator-pair--18" serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  stair esc_s_dn "Escalator down" at (11, -18) size 1.6m x 14.48m rotation 180 model escalator travel down well "escalator-pair--18" serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  stair esc_n_up "Escalator up" at (6, 26) size 1.6m x 14.48m rotation 0 model escalator travel up well "escalator-pair-26" serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  stair esc_n_dn "Escalator down" at (11, 26) size 1.6m x 14.48m rotation 180 model escalator travel down well "escalator-pair-26" serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  stair spiral_1 "Spiral stair 1" at (16.5, -11) size 3.6m x 3.6m model spiral serves [floor_basement, floor_b1a, floor_b1, floor_ground, floor_entresol, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  stair spiral_2 "Spiral stair 2" at (16.5, 19) size 3.6m x 3.6m model spiral serves [floor_basement, floor_b1a, floor_b1, floor_ground, floor_entresol, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]

  elevator lift_a "Lift A" at (23, 0) size 2.2m x 2.0m doors [front] serves [floor_basement, floor_b1a, floor_b1, floor_ground, floor_entresol, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  elevator lift_b "Lift B" at (23, 4) size 2.2m x 2.0m doors [front] serves [floor_basement, floor_b1a, floor_b1, floor_ground, floor_entresol, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  elevator lift_c "Lift C" at (28, 8) size 2.2m x 2.0m doors [front] serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  stair stair_east "Stair East" at (24, 13) size 2.8m x 5.2m serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  elevator lift_d "Lift D" at (-33, -11) size 2.2m x 2.0m doors [front] serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
  stair stair_west "Stair West" at (-30, -4) size 2.8m x 5.2m serves [floor_basement, floor_b1, floor_ground, floor_01, floor_02, floor_03, floor_04, floor_05, floor_06, floor_07, floor_08, floor_09]
}

floor floor_b1a "Pharmacy & wellness · -1A" elevation -7.8m height 3.6m mezzanine code "-1A" {
  room b1a_gallery "Wellness gallery" at (-16, -16) size 40m x 40m material terrazzo independent
  hole in b1a_gallery at (-9, -9) size 26m x 26m
}

floor floor_b1 "Power electronics & services" elevation -4.2m height 4.2m code "-1" {
  use facade_shell("b1", 0, 0, 4.02m)
  use service_cores("b1", 4.02m, 4.2m, 0)
  use floor_slab("Power electronics & services", 0)
}

# =====================================================================
# LEVEL 1 — STREET LEVEL: FINNISH GRANITE PLINTH & GRAND VALOPIHA HALL
# =====================================================================
floor floor_ground "Beauty, cosmetics & luxury" elevation 0m height 7.2m code "1" {
  use facade_shell("g", 0, 0, 7.02m)
  use service_cores("g", 7.02m, 7.2m, 0)
  use floor_slab("Beauty, cosmetics & luxury", 0)

  # Iconic Helsinki street entrances using distinct portal types: recessed vestibule (Stockmann Clock chamfered corner),
  # glazed storefronts (Aleksanterinkatu & Mannerheimintie), revolving door (Keskuskatu), and arched stone portal (1897 Argos)
  door d_clock_main "Stockmann Clock entrance" on g_aleksi_c at 50% width 7.4m height 4.2m type vestibule
  door d_aleksi "Aleksanterinkatu entrance" on g_aleksi_w at 14.0m width 5.6m height 4.1m type storefront
  door d_mansku "Mannerheimintie entrance" on g_mansku_n at 24.0m width 6.4m height 4.2m type storefront
  door d_keskus "Keskuskatu entrance" on g_aleksi_e at 18.5m width 4.8m height 4.0m type revolving
  door d_argos "Argos Esplanadi entrance" on g_argos_espl at 12.5m width 4.2m height 4.2m type arch color "#cfc3ab"

  use facade_windows("g", 0)
}

floor floor_entresol "Accessories & café · 1A" elevation 3.6m height 3.6m mezzanine code "1A" {
  room ent_gallery "Entresol gallery" at (-16, -16) size 40m x 40m material oak independent
  hole in ent_gallery at (-9, -9) size 26m x 26m
}

# =====================================================================
# LEVELS 2-10 — FROSTERUS CLINKER BRICK + PRESERVED 1897 ARGOS SANDSTONE
# =====================================================================
floor floor_01 "Men's fashion & tailoring" elevation 7.2m height 4.2m code "2" {
  use facade_shell("f01", 1, 1, 4.02m)
  use service_cores("f01", 4.02m, 4.2m, 0)
  use floor_slab("Men's fashion & tailoring", 1)
  use facade_windows("f01", 1)
}

floor floor_02 "Women's fashion & Relove" elevation 11.4m height 4.2m code "3" {
  use facade_shell("f02", 1, 1, 4.02m)
  use service_cores("f02", 4.02m, 4.2m, 0)
  use floor_slab("Women's fashion & Relove", 1)
  use facade_windows("f02", 1)
}

floor floor_03 "Footwear, coats & luggage" elevation 15.6m height 4.2m code "4" {
  use facade_shell("f03", 1, 1, 4.02m)
  use service_cores("f03", 4.02m, 4.2m, 0)
  use floor_slab("Footwear, coats & luggage", 1)
  use facade_windows("f03", 1)
}

floor floor_04 "Home & Nordic design" elevation 19.8m height 4.2m code "5" {
  use facade_shell("f04", 1, 1, 4.02m)
  use service_cores("f04", 4.02m, 4.2m, 0)
  use floor_slab("Home & Nordic design", 1)
  use facade_windows("f04", 1)
}

floor floor_05 "Children's world & sport" elevation 24.0m height 4.2m code "6" {
  use facade_shell("f05", 1, 0, 4.02m)
  use service_cores("f05", 4.02m, 4.2m, 0)
  use floor_slab("Children's world & sport", 1)
  use facade_windows("f05", 1)
}

floor floor_06 "Wellness, clinics & beauty" elevation 28.2m height 4.2m code "7" {
  use facade_shell("f06", 1, 0, 4.02m)
  use service_cores("f06", 4.02m, 4.2m, 0)
  use floor_slab("Wellness, clinics & beauty", 1)
  use facade_windows("f06", 1)
}

floor floor_07 "Fazer 8th Floor & restaurants" elevation 32.4m height 4.2m code "8" {
  use facade_shell("f07", 2, 0, 4.02m)
  use service_cores("f07", 4.02m, 4.2m, 1)
  use floor_slab("Fazer 8th Floor & restaurants", 1)
  use facade_windows("f07", 2)
}

floor floor_08 "Heritage offices & design studio" elevation 36.6m height 4.2m code "9" {
  use facade_shell("f08", 2, 0, 4.02m)
  use service_cores("f08", 4.02m, 4.2m, 1)
  use floor_slab("Heritage offices & design studio", 1)
  use facade_windows("f08", 2)
}

floor floor_09 "Executive suite & conservatory" elevation 40.8m height 4.2m code "10" {
  use facade_shell("f09", 2, 0, 4.02m)
  use service_cores("f09", 4.02m, 4.2m, 1)
  use floor_slab("Executive suite & conservatory", 1)
  use facade_windows("f09", 2)
}

# =====================================================================
# MULTI-MATERIAL HELSINKI ROOFSCAPE — COMPILED DIRECTLY FROM DSL
# =====================================================================
roof on building_main floor floor_09 color "#62897a" {
  # Oxidized Helsinki copper-verdigris mansard roof apron ringing the entire city block
  section polygon (21.41, -57.24) (-16.07, -43.28) (-13.93, -39.51) (20.44, -52.31) ridge (20.44, -52.31) (-13.93, -39.51) eave 45.15m peak 50.6m
  section polygon (-16.07, -43.28) (-24.17, -35.21) (-21.35, -32.11) (-13.93, -39.51) ridge (-13.93, -39.51) (-21.35, -32.11) eave 45.15m peak 50.6m
  section polygon (-24.17, -35.21) (-52.15, 2.5) (-47.01, 2.47) (-21.35, -32.11) ridge (-21.35, -32.11) (-47.01, 2.47) eave 45.15m peak 50.6m
  section polygon (-52.15, 2.5) (3.52, 42.44) (4.04, 39.09) (-47.01, 2.47) ridge (-47.01, 2.47) (4.04, 39.09) eave 45.15m peak 50.6m
  section polygon (3.52, 42.44) (42.77, 60.98) (40.03, 56.1) (4.04, 39.09) ridge (4.04, 39.09) (40.03, 56.1) eave 45.15m peak 50.6m
  section polygon (42.77, 60.98) (57.63, 40.54) (53.66, 37.35) (40.03, 56.1) ridge (40.03, 56.1) (53.66, 37.35) eave 45.15m peak 50.6m
  section polygon (57.63, 40.54) (45.15, 6.37) (42.21, 6.02) (53.66, 37.35) ridge (53.66, 37.35) (42.21, 6.02) eave 45.15m peak 50.6m
  section polygon (45.15, 6.37) (21.41, -57.24) (20.44, -52.31) (42.21, 6.02) ridge (42.21, 6.02) (20.44, -52.31) eave 45.15m peak 50.6m

  # Weathered light architectural zinc-grey inner roof deck
  deck polygon (20.44, -52.31) (-13.93, -39.51) (-21.35, -32.11) (-47.01, 2.47) (4.04, 39.09) (40.03, 56.1) (53.66, 37.35) (42.21, 6.02) eave 50.6m color "#8a9093"

  # Dressed stone skylight parapet curb + two-tier stepped Valopiha glass atrium lantern
  section at (-10.2, -10.2) size 28.4m x 28.4m ridge (-6, 4) (14, 4) eave 50.6m peak 51.45m material stone color "#b5b2aa"
  section at (-9.6, -9.6) size 27.2m x 27.2m ridge (-6, 4) (14, 4) eave 51.45m peak 54.4m material glass
  section at (-6.4, -3.5) size 20.8m x 15.0m ridge (-4.5, 4) (12.5, 4) eave 53.8m peak 56.4m material glass

  # North-west rooftop conservatory pavilion (cleanly inset inside the zinc roof deck)
  section at (-28.0, -12.0) size 13.5m x 20.5m ridge (-21.2, -10) (-21.2, 6.5) eave 50.6m peak 53.0m material stone color "#c2bdb3"
  section at (-28.3, -12.3) size 14.1m x 21.1m ridge (-21.2, -8.5) (-21.2, 5.0) eave 52.98m peak 54.25m color "#658c7d"

  # Rooftop brick mechanical penthouse tower cleanly clear of Valopiha + copper pyramid cap
  section polygon (19.2, -7.2) (25.4, -5.4) (23.8, -0.8) (19.2, -2.6) apex (22.1, -4.0) eave 50.6m peak 55.0m material brick color "#8a746c"
  section polygon (18.88, -7.56) (25.77, -5.56) (24.06, -0.45) (18.85, -2.47) apex (22.1, -4.0) eave 54.95m peak 57.6m color "#658c7d"

  # Paired historic Frosterus brick chimney stacks with patinated copper caps along the east deck
  section at (21.0, 15.2) size 3.0m x 2.6m apex (22.5, 16.5) eave 50.6m peak 54.4m material brick color "#8a746c"
  section at (20.76, 14.96) size 3.48m x 3.08m apex (22.5, 16.5) eave 54.38m peak 55.05m color "#658c7d"
  section at (26.0, 27.7) size 3.0m x 2.6m apex (27.5, 29.0) eave 50.6m peak 54.4m material brick color "#8a746c"
  section at (25.76, 27.46) size 3.48m x 3.08m apex (27.5, 29.0) eave 54.38m peak 55.05m color "#658c7d"

  # Lower copper eaves belt crowning the 5-storey 1897 Argos Corner sandstone facade (z = 24 m)
  section polygon (43.27, 61.06) (57.97, 40.76) (57.2, 40.2) (42.5, 60.5) ridge (42.5, 60.5) (57.2, 40.2) eave 23.95m peak 25.15m color "#5b8173"
  section polygon (58.09, 39.87) (45.49, 5.97) (44.6, 6.3) (57.2, 40.2) ridge (57.2, 40.2) (44.6, 6.3) eave 23.95m peak 25.15m color "#5b8173"

  # Iconic 1897 Argos Corner steep conical copper turret spire with brass finial
  cone at (54.2, 40.4) radius 4.35m eave 45.15m peak 58.8m segments 24 color "#5c8374"
}

# =====================================================================
# OUTDOOR SITE — CANTILEVERED BRONZE AWNING + STOCKMANN CLOCK & LANTERNS
# =====================================================================
site {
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
`;
