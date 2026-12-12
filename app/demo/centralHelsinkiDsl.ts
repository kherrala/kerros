import { compileDsl } from '../../src/dsl';
import type { ProjectDocument } from '../../src/model/types';
import { CENTRAL_HELSINKI_ID } from './ids';

/**
 * 100% Pure Code-First Kerros DSL multi-building showcase of **Central Helsinki · Railway District**.
 *
 * Models 23 surveyed Central Helsinki landmarks spanning ~600 m × 560 m around the complete
 * U-shaped Helsinki Central Railway Station (*Rautatieasema*), *Rautatientori*, *Elielinaukio*,
 * *Kaivokatu*, and *Töölönlahti* on their real OpenStreetMap footprints:
 *
 * - **Complete Helsinki Central Railway Station Complex** (Eliel Saarinen, 1909–1919):
 *   1. **Helsingin päärautatieasema** (`way/122595198`) — South Headhouse, West Wing, tapered 48.5 m Clock Tower,
 *      and 3-bay steel-and-glass Train Shed Canopy (`way/28908670`).
 *   2. **Rautatieasema · Itäsiipi (Grand Central)** (`way/655097862`) — The full East Branch running north
 *      from the Clock Tower along Rautatientori to Kaisaniemi.
 *   3. **Vilhonkatu 13 · Grand Central Annex** (`way/891182477`) — 5-storey modern granite/glass courtyard annex.
 * - **Elielinaukio, Mannerheimintie & Kansalaistori (West & North-West):**
 *   4. **Postitalo** (`way/122595218`, 1938) · 5. **Sanomatalo** (`way/122595236`, 1999) ·
 *   6. **Sokos · Hotel Vaakuna** (`way/122595238`, 1949) · 7. **Seurahuoneen talo** (`way/1360651371`, 1913) ·
 *   8. **Töölönlahdenkatu 1** (`way/29072452`) · 9. **Oodi Central Library** (`way/596937289`, 2018) ·
 *   10. **KPMG · Töölönlahdenkatu 3** (`way/262601390`, 2014) · 11. **Vltava Pavilion** (`way/122595277`, 1909).
 * - **Kaivokatu & Keskuskatu (South):**
 *   12. **Ateneum Art Museum** (`way/8033120`, 1887) · 13. **Citycenter · Makkaratalo** (`relation/9630`, 1967) ·
 *   14. **Kaivotalo** (`way/23648033`, 1955) · 15. **Aikatalo** (`way/289193757`).
 * - **Rautatientori, Kaisaniemi & Mikonkatu (North & East):**
 *   16. **Suomen Kansallisteatteri** (`way/122595207`, 1902) · 17. **Fennian talo** (`way/135980453`, 1899) ·
 *   18. **Mikonlinna** (`way/135980458`) · 19. **Kaisaniemenkatu 2b** (`way/135980454`) ·
 *   20. **Mikonkatu 17 · Fennia North** (`way/135980460`) · 21. **Mikonkatu 18** (`way/22328138`) ·
 *   22. **Mikonkatu 23** (`relation/1689594`) · 23. **Mikonkatu 13** (`relation/1688821`).
 */
export const CENTRAL_HELSINKI_DSL = `# central-helsinki-multi-building-dsl-v7
project "Central Helsinki · Railway District" {
  origin (24.9438, 60.1712)
  basemap map
  city-buildings on
  cadastre off
  lighting day
  view 3d
  camera bearing -16 pitch 46
  datum "Rautatientori square = 0 m"
  description "Multi-building Kerros DSL showcase of 23 Central Helsinki landmarks surrounding the complete U-shaped Helsinki Central Railway Station (South Headhouse, West Wing, East Wing / Grand Central, and 3-bay Glass Train Shed), Postitalo, Sanomatalo, Oodi, Sokos, Seurahuone, Kansallisteatteri, Ateneum, Citycenter/Makkaratalo, Kaivotalo, Aikatalo, Fennia, and surrounding Rautatientori blocks"
  initial site
}

let wall_t = 0.55m

# =====================================================================
# 1. HELSINKI CENTRAL RAILWAY STATION (Eliel Saarinen, 1919)
#    Real OSM footprint (way/122595198) · Rosy Finnish granite + patinated copper
# =====================================================================
building station "Helsingin päärautatieasema" exterior limestone source "osm:way/122595198" {
  meta architect "Eliel Saarinen"
  meta start_date "1919"
  meta style "Art Nouveau / National Romantic"
  meta address "Kaivokatu 1, Helsinki"

  # Sleek 48.5 m tapered Art Nouveau Clock Tower overlooking Rautatientori (SE corner)
  part station_tower_base "Clock Tower Lower Shaft" polygon (-83.4, -15.4) (-75.2, -15.0) (-75.7, -23.2) (-83.9, -23.6) base 15.8m height 21.2m material stone color "#c39985"
  part station_tower_belfry "Clock Tower Belfry" polygon (-82.6, -16.2) (-76.0, -15.9) (-76.4, -22.4) (-83.0, -22.7) base 37.0m height 7.8m material stone color "#d9cbb8"

  # Monumental vaulted Kaivokatu main entrance gable
  part station_main_vault "Main Entrance Vault" polygon (-143.0, -39.8) (-113.0, -39.8) (-113.0, -51.5) (-143.0, -51.5) base 15.8m height 6.0m material stone color "#c39985"
}

template station_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (-74.8, 22.6) (-73.9, 6.2) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e1" (-73.9, 6.2) (-83.5, 5.7) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e2" (-83.5, 5.7) (-82.7, -11.9) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e3" (-82.7, -11.9) (-73.1, -11.5) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e4" (-73.1, -11.5) (-72.2, -35.4) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e5" (-72.2, -35.4) (-109.8, -37.1) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e6" (-109.8, -37.1) (-111.0, -52.3) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e7" (-111.0, -52.3) (-145.2, -52.2) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e8" (-145.2, -52.2) (-149.0, -39.0) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e9" (-149.0, -39.0) (-184.4, -40.7) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e10" (-184.4, -40.7) (-189.7, 4.9) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e11" (-189.7, 4.9) (-186.7, 6.4) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e12" (-186.7, 6.4) (-193.1, 128.4) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e13" (-193.1, 128.4) (-179.4, 129.1) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e14" (-179.4, 129.1) (-178.6, 113.5) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e15" (-178.6, 113.5) (-170.5, 113.8) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e16" (-170.5, 113.8) (-164.9, 8.8) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e17" (-164.9, 8.8) (-96.3, 13.1) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e18" (-96.3, 13.1) (-96.8, 21.3) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e19" (-96.8, 21.3) (-74.8, 22.6) thickness wall_t height wall_h material stone color "#857870"
  } else {
    wall "{id}_e0" (-74.8, 22.6) (-73.9, 6.2) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e1" (-73.9, 6.2) (-83.5, 5.7) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e2" (-83.5, 5.7) (-82.7, -11.9) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e3" (-82.7, -11.9) (-73.1, -11.5) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e4" (-73.1, -11.5) (-72.2, -35.4) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e5" (-72.2, -35.4) (-109.8, -37.1) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e6" (-109.8, -37.1) (-111.0, -52.3) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e7" (-111.0, -52.3) (-145.2, -52.2) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e8" (-145.2, -52.2) (-149.0, -39.0) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e9" (-149.0, -39.0) (-184.4, -40.7) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e10" (-184.4, -40.7) (-189.7, 4.9) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e11" (-189.7, 4.9) (-186.7, 6.4) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e12" (-186.7, 6.4) (-193.1, 128.4) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e13" (-193.1, 128.4) (-179.4, 129.1) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e14" (-179.4, 129.1) (-178.6, 113.5) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e15" (-178.6, 113.5) (-170.5, 113.8) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e16" (-170.5, 113.8) (-164.9, 8.8) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e17" (-164.9, 8.8) (-96.3, 13.1) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e18" (-96.3, 13.1) (-96.8, 21.3) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e19" (-96.8, 21.3) (-74.8, 22.6) thickness wall_t height wall_h material stone color "#c39985"
  }
}

template station_windows(id, is_ground) {
  if is_ground == 1 {
    windows "Station arch glazing" on "{id}_e4" bay 5.6m width 2.8m height 3.4m color "#3b3834"
    windows "Station arch glazing" on "{id}_e5" bay 5.4m width 2.8m height 3.4m color "#3b3834"
    windows "Station arch glazing" on "{id}_e9" bay 5.4m width 2.8m height 3.4m color "#3b3834"
    windows "Station arch glazing" on "{id}_e12" bay 6.4m width 2.4m height 3.0m color "#3b3834"
    windows "Station arch glazing" on "{id}_e16" bay 6.4m width 2.4m height 3.0m color "#3b3834"
    windows "Station arch glazing" on "{id}_e17" bay 6.0m width 3.2m height 3.4m color "#3b3834"
  } else {
    windows "Station upper window" on "{id}_e0" bay 4.6m width 1.8m height 2.3m color "#45403a"
    windows "Station upper window" on "{id}_e2" bay 4.6m width 1.8m height 2.3m color "#45403a"
    windows "Station upper window" on "{id}_e4" bay 4.8m width 1.9m height 2.3m color "#45403a"
    windows "Station upper window" on "{id}_e5" bay 4.8m width 1.9m height 2.3m color "#45403a"
    windows "Station upper window" on "{id}_e7" bay 5.2m width 2.4m height 2.5m color "#45403a"
    windows "Station upper window" on "{id}_e9" bay 4.8m width 1.9m height 2.3m color "#45403a"
    windows "Station upper window" on "{id}_e10" bay 5.2m width 1.9m height 2.3m color "#45403a"
    windows "Station upper window" on "{id}_e12" bay 5.8m width 1.9m height 2.2m color "#45403a"
    windows "Station upper window" on "{id}_e16" bay 5.8m width 1.9m height 2.2m color "#45403a"
    windows "Station upper window" on "{id}_e17" bay 5.6m width 2.2m height 2.3m color "#45403a"
  }
}

floor st_f1 "Station · Main Concourse (Asemahalli)" building station elevation 0m height 5.2m code "1" {
  use station_shell("st_f1", 1, 5.05m)
  room st_f1_hall "Asemahalli · Main Concourse" polygon (-74.8, 22.6) (-73.9, 6.2) (-83.5, 5.7) (-82.7, -11.9) (-73.1, -11.5) (-72.2, -35.4) (-109.8, -37.1) (-111.0, -52.3) (-145.2, -52.2) (-149.0, -39.0) (-184.4, -40.7) (-189.7, 4.9) (-186.7, 6.4) (-193.1, 128.4) (-179.4, 129.1) (-178.6, 113.5) (-170.5, 113.8) (-164.9, 8.8) (-96.3, 13.1) (-96.8, 21.3) material terrazzo color "#ddd7cb" independent
  door st_main_arch "Kaivokatu Monumental Arch" on st_f1_e7 at 17.1m width 6.8m height 4.6m type arch wheelchair yes access "yes"
  door st_east_arch "Rautatientori East Arch" on st_f1_e2 at 8.8m width 5.2m height 4.4m type arch wheelchair yes access "yes"
  door st_platform_gate "Track Concourse Arch" on st_f1_e17 at 34.0m width 6.0m height 4.4m type arch wheelchair yes access "yes"
  use station_windows("st_f1", 1)
  fixture column st_col_1 "Granite Pier" at (-142.0, -24.0) size 0.9m x 0.9m height 5.05m color "#c89e8a"
  fixture column st_col_2 "Granite Pier" at (-142.0, -8.0) size 0.9m x 0.9m height 5.05m color "#c89e8a"
  fixture column st_col_3 "Granite Pier" at (-114.0, -24.0) size 0.9m x 0.9m height 5.05m color "#c89e8a"
  fixture column st_col_4 "Granite Pier" at (-114.0, -8.0) size 0.9m x 0.9m height 5.05m color "#c89e8a"
  fixture column st_col_5 "Granite Pier" at (-166.0, -24.0) size 0.9m x 0.9m height 5.05m color "#c89e8a"
  fixture column st_col_6 "Granite Pier" at (-92.0, -22.0) size 0.9m x 0.9m height 5.05m color "#c89e8a"
  fixture counter st_ticket_desk "VR Ticket & Service Counter" at (-128.0, -28.0) size 9.2m x 1.6m height 1.1m color "#4e4035"
  fixture sofa st_bench_w "Concourse Oak Bench" at (-150.0, -16.0) size 4.4m x 1.1m height 0.82m rotation 90 color "#735842"
  fixture sofa st_bench_e "Concourse Oak Bench" at (-106.0, -16.0) size 4.4m x 1.1m height 0.82m rotation 90 color "#735842"
  fixture vitrine st_kiosk_w "Departure Hall Kiosk" at (-166.0, -10.0) size 4.6m x 2.2m height 2.3m color "#473e36"
  fixture vitrine st_kiosk_e "Eliel Café Pavilion" at (-94.0, -8.0) size 4.6m x 2.2m height 2.3m color "#473e36"
  object light st_lgt_1 "Asemahalli Main Chandelier" at (-128.0, -18.0) kelvin 3000 intensity 66 range 28m mount 4.6m
  object light st_lgt_2 "Concourse Pendant West" at (-156.0, -18.0) kelvin 3000 intensity 58 range 24m mount 4.6m
  object light st_lgt_3 "Concourse Pendant East" at (-98.0, -16.0) kelvin 3000 intensity 58 range 24m mount 4.6m
  stair st_stair "West Wing Grand Stair" at (-168.0, -32.0) size 3.4m x 4.2m model switchback serves [st_f1, st_f2, st_f3, st_f4]
  elevator st_lift "Station Lift" at (-161.0, -32.0) size 2.2m x 2.2m doors [front] serves [st_f1, st_f2, st_f3, st_f4]
  object poi st_info "VR Ticket & Info" at (-128.0, -26.0) symbol info
}

floor st_f2 "Station · Mezzanine & Gallery" building station elevation 5.2m height 3.8m code "2" {
  use station_shell("st_f2", 0, 3.65m)
  room st_f2_hall "Mezzanine & Rail Offices" polygon (-74.8, 22.6) (-73.9, 6.2) (-83.5, 5.7) (-82.7, -11.9) (-73.1, -11.5) (-72.2, -35.4) (-109.8, -37.1) (-111.0, -52.3) (-145.2, -52.2) (-149.0, -39.0) (-184.4, -40.7) (-189.7, 4.9) (-186.7, 6.4) (-193.1, 128.4) (-179.4, 129.1) (-178.6, 113.5) (-170.5, 113.8) (-164.9, 8.8) (-96.3, 13.1) (-96.8, 21.3) material oak color "#ccb593" independent
  use station_windows("st_f2", 0)
}

floor st_f3 "Station · Administration Level 3" building station elevation 9.0m height 3.6m code "3" {
  use station_shell("st_f3", 0, 3.45m)
  room st_f3_hall "Rail Administration" polygon (-74.8, 22.6) (-73.9, 6.2) (-83.5, 5.7) (-82.7, -11.9) (-73.1, -11.5) (-72.2, -35.4) (-109.8, -37.1) (-111.0, -52.3) (-145.2, -52.2) (-149.0, -39.0) (-184.4, -40.7) (-189.7, 4.9) (-186.7, 6.4) (-193.1, 128.4) (-179.4, 129.1) (-178.6, 113.5) (-170.5, 113.8) (-164.9, 8.8) (-96.3, 13.1) (-96.8, 21.3) material oak color "#ccb593" independent
  use station_windows("st_f3", 0)
}

floor st_f4 "Station · Upper Studio Level 4" building station elevation 12.6m height 3.4m code "4" {
  use station_shell("st_f4", 0, 3.25m)
  room st_f4_hall "Upper Studios" polygon (-74.8, 22.6) (-73.9, 6.2) (-83.5, 5.7) (-82.7, -11.9) (-73.1, -11.5) (-72.2, -35.4) (-109.8, -37.1) (-111.0, -52.3) (-145.2, -52.2) (-149.0, -39.0) (-184.4, -40.7) (-189.7, 4.9) (-186.7, 6.4) (-193.1, 128.4) (-179.4, 129.1) (-178.6, 113.5) (-170.5, 113.8) (-164.9, 8.8) (-96.3, 13.1) (-96.8, 21.3) material oak color "#ccb593" independent
  use station_windows("st_f4", 0)
}

roof on station floor st_f4 color "#689484" {
  # Footprint-accurate patinated copper roofs over each wing (no overhanging rectangular boxes)
  section polygon (-184.6, 8.5) (-83.2, 12.6) (-82.6, -35.8) (-184.6, -40.8) ridge (-168.0, -16.0) (-94.0, -12.0) eave 16.0m peak 20.8m material copper color "#689484"
  section polygon (-83.2, -11.4) (-72.8, -11.2) (-72.0, -35.6) (-82.8, -36.0) ridge (-77.8, -15.0) (-77.4, -31.5) eave 16.0m peak 19.2m material copper color "#689484"
  section polygon (-192.4, 113.8) (-170.3, 114.0) (-164.7, 8.6) (-187.0, 6.2) ridge (-181.3, 108.0) (-176.0, 16.0) eave 16.0m peak 20.4m material copper color "#689484"
  section polygon (-193.3, 128.6) (-179.2, 129.2) (-178.5, 113.5) (-192.4, 113.8) ridge (-186.2, 125.0) (-185.6, 115.5) eave 16.0m peak 19.6m material copper color "#689484"
  section polygon (-97.0, 22.8) (-74.6, 22.8) (-73.7, 6.0) (-96.5, 12.8) ridge (-91.0, 16.5) (-79.5, 15.0) eave 16.0m peak 19.2m material copper color "#689484"
  # Three parallel vaulted glass-and-steel Train Shed canopies (way/28908670) — open sky-lit glazing above platforms
  section polygon (-164.2, 14.0) (-143.4, 15.1) (-151.2, 174.5) (-172.0, 173.4) ridge (-153.8, 20.0) (-161.6, 168.0) eave 8.2m peak 12.6m material glass color "#c8e0ee"
  section polygon (-141.6, 15.2) (-120.8, 16.3) (-128.6, 175.7) (-149.4, 174.6) ridge (-131.2, 21.0) (-139.0, 169.0) eave 8.2m peak 12.6m material glass color "#c8e0ee"
  section polygon (-119.0, 16.4) (-98.2, 17.5) (-106.0, 176.9) (-126.8, 175.8) ridge (-108.6, 22.0) (-116.4, 170.0) eave 8.2m peak 12.6m material glass color "#c8e0ee"
  # Monumental copper barrel-dome vault over Kaivokatu main entrance
  dome polygon (-143.4, -39.5) (-112.6, -39.5) (-112.6, -51.8) (-143.4, -51.8) eave 21.8m peak 26.8m material copper color "#689484"
  # Iconic patinated copper dome crowning the sleek 48.5 m Clock Tower
  dome polygon (-82.9, -15.9) (-75.7, -15.6) (-76.1, -22.7) (-83.3, -23.0) eave 44.8m peak 50.2m material copper color "#689484"
}

# =====================================================================
# 1B. HELSINKI CENTRAL STATION · EAST WING (VR Admin / Scandic Grand Central, 1909)
#     Real OSM footprint (way/655097862) · Eliel Saarinen's east branch along Rautatientori
# =====================================================================
building station_east "Rautatieasema · Itäsiipi (Grand Central)" exterior limestone source "osm:way/655097862" {
  meta architect "Eliel Saarinen"
  meta start_date "1909"
  meta style "Art Nouveau / National Romantic"
  meta address "Vilhonkatu 13, Helsinki"

  part ste_upper "East Wing Upper Levels 3–4" polygon (-45.3, 142.2) (-49.2, 183.9) (-30.6, 186.1) (-25.7, 95.2) (-78.7, 92.4) (-74.8, 22.6) (-96.8, 21.3) (-104.0, 182.1) (-87.9, 182.9) (-84.1, 113.6) (-43.9, 115.7) (-45.0, 135.6) (-48.1, 139.4) base 8.8m height 7.2m material stone color "#c39985"
}

template station_east_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (-45.3, 142.2) (-49.2, 183.9) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e1" (-49.2, 183.9) (-30.6, 186.1) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e2" (-30.6, 186.1) (-25.7, 95.2) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e3" (-25.7, 95.2) (-78.7, 92.4) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e4" (-78.7, 92.4) (-74.8, 22.6) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e5" (-74.8, 22.6) (-96.8, 21.3) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e6" (-96.8, 21.3) (-104.0, 182.1) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e7" (-104.0, 182.1) (-87.9, 182.9) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e8" (-87.9, 182.9) (-84.1, 113.6) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e9" (-84.1, 113.6) (-43.9, 115.7) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e10" (-43.9, 115.7) (-45.0, 135.6) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e11" (-45.0, 135.6) (-48.1, 139.4) thickness wall_t height wall_h material stone color "#857870"
    wall "{id}_e12" (-48.1, 139.4) (-45.3, 142.2) thickness wall_t height wall_h material stone color "#857870"
  } else {
    wall "{id}_e0" (-45.3, 142.2) (-49.2, 183.9) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e1" (-49.2, 183.9) (-30.6, 186.1) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e2" (-30.6, 186.1) (-25.7, 95.2) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e3" (-25.7, 95.2) (-78.7, 92.4) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e4" (-78.7, 92.4) (-74.8, 22.6) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e5" (-74.8, 22.6) (-96.8, 21.3) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e6" (-96.8, 21.3) (-104.0, 182.1) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e7" (-104.0, 182.1) (-87.9, 182.9) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e8" (-87.9, 182.9) (-84.1, 113.6) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e9" (-84.1, 113.6) (-43.9, 115.7) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e10" (-43.9, 115.7) (-45.0, 135.6) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e11" (-45.0, 135.6) (-48.1, 139.4) thickness wall_t height wall_h material stone color "#c39985"
    wall "{id}_e12" (-48.1, 139.4) (-45.3, 142.2) thickness wall_t height wall_h material stone color "#c39985"
  }
}

floor ste_f1 "East Wing · Grand Central Lobby" building station_east elevation 0m height 4.8m code "1" {
  use station_east_shell("ste_f1", 1, 4.65m)
  room ste_f1_hall "Grand Central Lobby & Gallery" polygon (-45.3, 142.2) (-49.2, 183.9) (-30.6, 186.1) (-25.7, 95.2) (-78.7, 92.4) (-74.8, 22.6) (-96.8, 21.3) (-104.0, 182.1) (-87.9, 182.9) (-84.1, 113.6) (-43.9, 115.7) (-45.0, 135.6) (-48.1, 139.4) material terrazzo color "#ddd7cc" independent
  door ste_main_entry "Grand Central Rautatientori Portal" on ste_f1_e3 at 26.0m width 5.0m height 3.8m type arch wheelchair yes access "yes"
  windows "East Wing window" on ste_f1_e2 bay 5.2m width 2.2m height 3.0m color "#3b3834"
  windows "East Wing window" on ste_f1_e3 bay 5.2m width 2.2m height 3.0m color "#3b3834"
  windows "East Wing window" on ste_f1_e4 bay 5.2m width 2.2m height 3.0m color "#3b3834"
  windows "East Wing window" on ste_f1_e6 bay 5.8m width 2.2m height 3.0m color "#3b3834"
  fixture column ste_col_1 "Granite Pier" at (-56.0, 102.0) size 0.8m x 0.8m height 4.65m color "#c49c88"
  fixture column ste_col_2 "Granite Pier" at (-42.0, 103.0) size 0.8m x 0.8m height 4.65m color "#c49c88"
  fixture counter ste_desk "Grand Central Reception" at (-50.0, 108.0) size 5.2m x 1.2m height 1.08m color "#493b33"
  object light ste_lgt_1 "Grand Central Chandelier" at (-52.0, 104.0) kelvin 3100 intensity 56 range 22m mount 4.3m
}

floor ste_f2 "East Wing · Level 2" building station_east elevation 4.8m height 4.0m code "2" {
  use station_east_shell("ste_f2", 0, 3.85m)
  room ste_f2_hall "East Wing Suites & Corridor" polygon (-45.3, 142.2) (-49.2, 183.9) (-30.6, 186.1) (-25.7, 95.2) (-78.7, 92.4) (-74.8, 22.6) (-96.8, 21.3) (-104.0, 182.1) (-87.9, 182.9) (-84.1, 113.6) (-43.9, 115.7) (-45.0, 135.6) (-48.1, 139.4) material oak color "#ccb593" independent
  windows "East Wing upper window" on ste_f2_e2 bay 4.8m width 1.8m height 2.3m color "#45403a"
  windows "East Wing upper window" on ste_f2_e3 bay 4.8m width 1.8m height 2.3m color "#45403a"
  windows "East Wing upper window" on ste_f2_e4 bay 4.8m width 1.8m height 2.3m color "#45403a"
  windows "East Wing upper window" on ste_f2_e6 bay 5.2m width 1.8m height 2.3m color "#45403a"
}

roof on station_east floor ste_f2 color "#689484" {
  # Footprint-accurate patinated copper gambrel/pitched roofs matching Eliel Saarinen's West Wing
  section polygon (-97.0, 21.1) (-74.6, 22.4) (-78.9, 92.6) (-101.0, 113.6) ridge (-86.0, 28.0) (-89.5, 102.0) eave 16.0m peak 20.6m material copper color "#689484"
  section polygon (-101.0, 113.6) (-84.0, 113.6) (-87.9, 183.1) (-104.2, 182.3) ridge (-92.5, 118.0) (-96.0, 178.0) eave 16.0m peak 20.2m material copper color "#689484"
  section polygon (-78.9, 92.4) (-25.5, 95.0) (-26.8, 116.5) (-84.2, 113.8) ridge (-74.0, 103.5) (-32.0, 105.5) eave 16.0m peak 20.8m material copper color "#689484"
  section polygon (-44.1, 115.5) (-26.8, 116.3) (-30.4, 186.3) (-49.4, 184.1) ridge (-35.5, 122.0) (-39.8, 180.0) eave 16.0m peak 20.4m material copper color "#689484"
}

# =====================================================================
# 1C. VILHONKATU 13 · GRAND CENTRAL COURTYARD ANNEX (2020)
#     Real OSM footprint (way/891182477) · 5-storey Nordic granite & glass wing
# =====================================================================
building vilhonkatu13 "Vilhonkatu 13 · Grand Central Annex" exterior plaster source "osm:way/891182477" {
  meta start_date "2020"
  meta address "Vilhonkatu 13, Helsinki"

  part v13_upper "Vilhonkatu 13 Upper Levels 2–5" polygon (-46.8, 171.2) (-53.8, 170.8) (-54.0, 160.4) (-58.4, 153.2) (-70.2, 150.8) (-79.2, 158.6) (-79.8, 169.5) (-87.1, 169.1) (-87.9, 182.9) (-47.3, 185.2) base 4.2m height 13.8m material stone color "#cdc4b8"
}

floor v13_f1 "Vilhonkatu 13 · Ground" building vilhonkatu13 elevation 0m height 4.2m code "1" {
  wall v13_e0 (-46.8, 171.2) (-53.8, 170.8) thickness 0.42m height 4.05m material glass color "#8fa5b5"
  wall v13_e1 (-53.8, 170.8) (-54.0, 160.4) thickness 0.42m height 4.05m material glass color "#8fa5b5"
  wall v13_e2 (-54.0, 160.4) (-58.4, 153.2) thickness 0.42m height 4.05m material glass color "#8fa5b5"
  wall v13_e3 (-58.4, 153.2) (-70.2, 150.8) thickness 0.42m height 4.05m material glass color "#8fa5b5"
  wall v13_e4 (-70.2, 150.8) (-79.2, 158.6) thickness 0.42m height 4.05m material glass color "#8fa5b5"
  wall v13_e5 (-79.2, 158.6) (-79.8, 169.5) thickness 0.42m height 4.05m material glass color "#8fa5b5"
  wall v13_e6 (-79.8, 169.5) (-87.1, 169.1) thickness 0.42m height 4.05m material glass color "#8fa5b5"
  wall v13_e7 (-87.1, 169.1) (-87.9, 182.9) thickness 0.42m height 4.05m material stone color "#857c73"
  wall v13_e8 (-87.9, 182.9) (-47.3, 185.2) thickness 0.42m height 4.05m material stone color "#857c73"
  wall v13_e9 (-47.3, 185.2) (-46.8, 171.2) thickness 0.42m height 4.05m material stone color "#857c73"
  room v13_f1_hall "Grand Central Courtyard Lounge" polygon (-46.8, 171.2) (-53.8, 170.8) (-54.0, 160.4) (-58.4, 153.2) (-70.2, 150.8) (-79.2, 158.6) (-79.8, 169.5) (-87.1, 169.1) (-87.9, 182.9) (-47.3, 185.2) material oak color "#d0bc9d" independent
}

roof on vilhonkatu13 floor v13_f1 color "#707b82" {
  deck polygon (-46.8, 171.2) (-53.8, 170.8) (-54.0, 160.4) (-58.4, 153.2) (-70.2, 150.8) (-79.2, 158.6) (-79.8, 169.5) (-87.1, 169.1) (-87.9, 182.9) (-47.3, 185.2) eave 18.0m material metal color "#707b82"
}

# =====================================================================
# 2. FINNISH NATIONAL THEATRE (Suomen Kansallisteatteri, 1902, Onni Tarjanne)
#    Real OSM footprint (way/122595207) · Rosy-grey granite + blue-slate + copper
# =====================================================================
building theatre "Suomen Kansallisteatteri" exterior limestone source "osm:way/122595207" {
  meta architect "Onni Tarjanne"
  meta start_date "1902"
  meta style "National Romantic"
  meta address "Läntinen Teatterikuja 1, Helsinki"

  part theatre_fly_tower "Stage Fly-Tower" polygon (-12.5, 155.5) (15.5, 156.5) (16.5, 129.5) (-11.5, 128.5) base 15.8m height 11.8m material stone color "#a79d92"
  part theatre_turret_w "West Corner Turret" polygon (-15.0, 102.0) (-7.5, 102.3) (-7.2, 93.8) (-14.7, 93.5) base 15.8m height 7.2m material stone color "#b8aea2"
  part theatre_turret_e "East Corner Turret" polygon (13.8, 103.2) (21.3, 103.5) (21.6, 95.0) (14.1, 94.7) base 15.8m height 7.2m material stone color "#b8aea2"
}

template theatre_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (-14.8, 95.8) (-17.5, 156.8) thickness wall_t height wall_h material stone color "#857e76"
    wall "{id}_e1" (-17.5, 156.8) (-19.6, 188.8) thickness wall_t height wall_h material stone color "#857e76"
    wall "{id}_e2" (-19.6, 188.8) (18.3, 189.8) thickness wall_t height wall_h material stone color "#857e76"
    wall "{id}_e3" (18.3, 189.8) (19.9, 159.0) thickness wall_t height wall_h material stone color "#857e76"
    wall "{id}_e4" (19.9, 159.0) (23.0, 98.0) thickness wall_t height wall_h material stone color "#857e76"
    wall "{id}_e5" (23.0, 98.0) (19.9, 92.6) thickness wall_t height wall_h material stone color "#857e76"
    wall "{id}_e6" (19.9, 92.6) (-11.1, 90.9) thickness wall_t height wall_h material stone color "#857e76"
    wall "{id}_e7" (-11.1, 90.9) (-14.8, 95.8) thickness wall_t height wall_h material stone color "#857e76"
  } else {
    wall "{id}_e0" (-14.8, 95.8) (-17.5, 156.8) thickness wall_t height wall_h material stone color "#b4a99d"
    wall "{id}_e1" (-17.5, 156.8) (-19.6, 188.8) thickness wall_t height wall_h material stone color "#b4a99d"
    wall "{id}_e2" (-19.6, 188.8) (18.3, 189.8) thickness wall_t height wall_h material stone color "#b4a99d"
    wall "{id}_e3" (18.3, 189.8) (19.9, 159.0) thickness wall_t height wall_h material stone color "#b4a99d"
    wall "{id}_e4" (19.9, 159.0) (23.0, 98.0) thickness wall_t height wall_h material stone color "#b4a99d"
    wall "{id}_e5" (23.0, 98.0) (19.9, 92.6) thickness wall_t height wall_h material stone color "#b4a99d"
    wall "{id}_e6" (19.9, 92.6) (-11.1, 90.9) thickness wall_t height wall_h material stone color "#b4a99d"
    wall "{id}_e7" (-11.1, 90.9) (-14.8, 95.8) thickness wall_t height wall_h material stone color "#b4a99d"
  }
}

template theatre_windows(id) {
  windows "Theatre granite window" on "{id}_e0" bay 5.6m width 1.7m height 2.3m color "#3f3d3a"
  windows "Theatre granite window" on "{id}_e2" bay 5.6m width 1.7m height 2.3m color "#3f3d3a"
  windows "Theatre granite window" on "{id}_e4" bay 5.6m width 1.7m height 2.3m color "#3f3d3a"
  windows "Theatre facade window" on "{id}_e6" bay 4.8m width 1.9m height 2.5m color "#3f3d3a"
}

floor th_f1 "Theatre · Grand Foyer & Main Stage" building theatre elevation 0m height 4.6m code "1" {
  use theatre_shell("th_f1", 1, 4.45m)
  room th_f1_hall "Grand Foyer & Suuri näyttämö" polygon (-14.8, 95.8) (-17.5, 156.8) (-19.6, 188.8) (18.3, 189.8) (19.9, 159.0) (23.0, 98.0) (19.9, 92.6) (-11.1, 90.9) material oak color "#c6ab86" independent
  door th_main_arch "Rautatientori Grand Arch" on th_f1_e6 at 15.5m width 5.6m height 4.1m type arch wheelchair yes access "yes"
  use theatre_windows("th_f1")
  fixture column th_col_1 "Foyer Granite Column" at (-4.0, 102.0) size 0.72m x 0.72m height 4.45m color "#c8bfb2"
  fixture column th_col_2 "Foyer Granite Column" at (12.0, 102.5) size 0.72m x 0.72m height 4.45m color "#c8bfb2"
  fixture column th_col_3 "Foyer Granite Column" at (-4.5, 118.0) size 0.72m x 0.72m height 4.45m color "#c8bfb2"
  fixture column th_col_4 "Foyer Granite Column" at (11.5, 118.5) size 0.72m x 0.72m height 4.45m color "#c8bfb2"
  fixture counter th_desk "Box Office & Cloakroom" at (4.0, 98.0) size 5.6m x 1.2m height 1.08m color "#4a3832"
  fixture sofa th_lounge_w "Velvet Foyer Bench" at (-7.5, 110.0) size 3.4m x 1.1m height 0.82m rotation 90 color "#7a393e"
  fixture sofa th_lounge_e "Velvet Foyer Bench" at (15.5, 110.5) size 3.4m x 1.1m height 0.82m rotation 90 color "#7a393e"
  object light th_lgt_1 "Foyer Chandelier" at (4.0, 104.0) kelvin 2900 intensity 56 range 22m mount 4.1m
  object light th_lgt_2 "Auditorium Chandelier" at (3.5, 134.0) kelvin 2900 intensity 58 range 24m mount 4.1m
  stair th_stair "Foyer Grand Stair" at (4.0, 114.0) size 3.2m x 3.8m model switchback serves [th_f1, th_f2, th_f3, th_f4]
  object poi th_box_office "Box Office" at (4.2, 99.0) symbol info
}

floor th_f2 "Theatre · First Balcony" building theatre elevation 4.6m height 4.0m code "2" {
  use theatre_shell("th_f2", 0, 3.85m)
  room th_f2_hall "First Balcony & Upper Foyer" polygon (-14.8, 95.8) (-17.5, 156.8) (-19.6, 188.8) (18.3, 189.8) (19.9, 159.0) (23.0, 98.0) (19.9, 92.6) (-11.1, 90.9) material carpet color "#8f4b4b" independent
  use theatre_windows("th_f2")
}

floor th_f3 "Theatre · Second Balcony" building theatre elevation 8.6m height 3.8m code "3" {
  use theatre_shell("th_f3", 0, 3.65m)
  room th_f3_hall "Second Balcony & Galleries" polygon (-14.8, 95.8) (-17.5, 156.8) (-19.6, 188.8) (18.3, 189.8) (19.9, 159.0) (23.0, 98.0) (19.9, 92.6) (-11.1, 90.9) material carpet color "#8f4b4b" independent
  use theatre_windows("th_f3")
}

floor th_f4 "Theatre · Rehearsal & Loft" building theatre elevation 12.4m height 3.6m code "4" {
  use theatre_shell("th_f4", 0, 3.45m)
  room th_f4_hall "Rehearsal Studios" polygon (-14.8, 95.8) (-17.5, 156.8) (-19.6, 188.8) (18.3, 189.8) (19.9, 159.0) (23.0, 98.0) (19.9, 92.6) (-11.1, 90.9) material oak color "#c6ab86" independent
  use theatre_windows("th_f4")
}

roof on theatre floor th_f4 color "#7a858f" {
  section polygon (-19.8, 190.2) (18.6, 190.2) (23.2, 97.8) (20.0, 92.2) (-11.4, 90.5) (-15.1, 95.6) ridge (1.5, 178.0) (4.2, 102.0) eave 16.0m peak 22.8m material slate color "#7a858f"
  section polygon (-12.8, 155.8) (15.8, 156.8) (16.8, 129.2) (-11.8, 128.2) ridge (1.6, 150.0) (2.4, 134.0) eave 27.6m peak 32.0m material slate color "#7a858f"
  dome polygon (-15.3, 102.3) (-7.2, 102.6) (-6.9, 93.5) (-15.0, 93.2) eave 23.0m peak 28.0m material copper color "#689484"
  dome polygon (13.5, 103.5) (21.6, 103.8) (21.9, 94.7) (13.8, 94.4) eave 23.0m peak 28.0m material copper color "#689484"
}

# =====================================================================
# 3. ATENEUM ART MUSEUM (Theodor Höijer, 1887)
#    Real OSM footprint (way/8033120) · Golden Neo-Renaissance plaster + glass skylight
# =====================================================================
building ateneum "Ateneum Art Museum" exterior plaster source "osm:way/8033120" {
  meta architect "Theodor Höijer"
  meta start_date "1887"
  meta style "Neo-Renaissance"
  meta address "Kaivokatu 2, Helsinki"

  part ateneum_pediment "Central Classical Pavilion" polygon (3.5, -104.5) (23.9, -104.3) (24.3, -119.5) (3.9, -119.7) base 15.8m height 3.4m material plaster color "#eae0cc"
}

template ateneum_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (-21.6, -157.8) (-24.8, -107.8) thickness wall_t height wall_h material stone color "#a39a8e"
    wall "{id}_e1" (-24.8, -107.8) (3.6, -107.0) thickness wall_t height wall_h material stone color "#a39a8e"
    wall "{id}_e2" (3.6, -107.0) (3.5, -105.1) thickness wall_t height wall_h material stone color "#a39a8e"
    wall "{id}_e3" (3.5, -105.1) (23.8, -104.3) thickness wall_t height wall_h material stone color "#a39a8e"
    wall "{id}_e4" (23.8, -104.3) (23.9, -105.9) thickness wall_t height wall_h material stone color "#a39a8e"
    wall "{id}_e5" (23.9, -105.9) (52.0, -104.0) thickness wall_t height wall_h material stone color "#a39a8e"
    wall "{id}_e6" (52.0, -104.0) (54.4, -154.1) thickness wall_t height wall_h material stone color "#a39a8e"
    wall "{id}_e7" (54.4, -154.1) (-21.6, -157.8) thickness wall_t height wall_h material stone color "#a39a8e"
  } else {
    wall "{id}_e0" (-21.6, -157.8) (-24.8, -107.8) thickness wall_t height wall_h material plaster color "#e4d7be"
    wall "{id}_e1" (-24.8, -107.8) (3.6, -107.0) thickness wall_t height wall_h material plaster color "#e4d7be"
    wall "{id}_e2" (3.6, -107.0) (3.5, -105.1) thickness wall_t height wall_h material plaster color "#e4d7be"
    wall "{id}_e3" (3.5, -105.1) (23.8, -104.3) thickness wall_t height wall_h material plaster color "#e4d7be"
    wall "{id}_e4" (23.8, -104.3) (23.9, -105.9) thickness wall_t height wall_h material plaster color "#e4d7be"
    wall "{id}_e5" (23.9, -105.9) (52.0, -104.0) thickness wall_t height wall_h material plaster color "#e4d7be"
    wall "{id}_e6" (52.0, -104.0) (54.4, -154.1) thickness wall_t height wall_h material plaster color "#e4d7be"
    wall "{id}_e7" (54.4, -154.1) (-21.6, -157.8) thickness wall_t height wall_h material plaster color "#e4d7be"
  }
}

template ateneum_windows(id) {
  windows "Neo-Renaissance gallery window" on "{id}_e0" bay 5.0m width 1.9m height 2.9m color "#4a4640"
  windows "Neo-Renaissance gallery window" on "{id}_e1" bay 5.0m width 1.9m height 2.9m color "#4a4640"
  windows "Neo-Renaissance gallery window" on "{id}_e5" bay 5.0m width 1.9m height 2.9m color "#4a4640"
  windows "Neo-Renaissance gallery window" on "{id}_e6" bay 5.0m width 1.9m height 2.9m color "#4a4640"
  windows "Neo-Renaissance gallery window" on "{id}_e7" bay 5.4m width 1.9m height 2.9m color "#4a4640"
}

floor at_f1 "Ateneum · Ground Lobby & Sculpture Hall" building ateneum elevation 0m height 5.4m code "1" {
  use ateneum_shell("at_f1", 1, 5.25m)
  room at_f1_hall "Ateneum · Lobby & Sculpture Hall" polygon (-21.6, -157.8) (-24.8, -107.8) (3.6, -107.0) (3.5, -105.1) (23.8, -104.3) (23.9, -105.9) (52.0, -104.0) (54.4, -154.1) material terrazzo color "#e4dfd5" independent
  door at_main_entry "Ateneum Classical Portico" on at_f1_e3 at 10.1m width 5.6m height 4.5m type vestibule wheelchair yes access "yes"
  use ateneum_windows("at_f1")
  fixture column at_col_1 "Classical Column" at (6.0, -115.0) size 0.72m x 0.72m height 5.25m color "#dfd6c5"
  fixture column at_col_2 "Classical Column" at (22.0, -114.5) size 0.72m x 0.72m height 5.25m color "#dfd6c5"
  fixture column at_col_3 "Classical Column" at (6.5, -128.0) size 0.72m x 0.72m height 5.25m color "#dfd6c5"
  fixture column at_col_4 "Classical Column" at (22.5, -127.5) size 0.72m x 0.72m height 5.25m color "#dfd6c5"
  fixture column at_col_5 "Classical Column" at (-10.0, -122.0) size 0.72m x 0.72m height 5.25m color "#dfd6c5"
  fixture column at_col_6 "Classical Column" at (38.0, -120.0) size 0.72m x 0.72m height 5.25m color "#dfd6c5"
  fixture counter at_desk "Museum Reception & Tickets" at (14.0, -113.0) size 5.8m x 1.2m height 1.05m color "#494139"
  fixture vitrine at_sculp_w "Sculpture Display Pedestal" at (-8.0, -134.0) size 3.8m x 1.6m height 1.25m color "#524a42"
  fixture vitrine at_sculp_e "Sculpture Display Pedestal" at (36.0, -133.0) size 3.8m x 1.6m height 1.25m color "#524a42"
  fixture sofa at_bench_w "Gallery Bench" at (-8.0, -115.0) size 3.2m x 1.0m height 0.78m color "#636b73"
  fixture sofa at_bench_e "Gallery Bench" at (36.0, -114.0) size 3.2m x 1.0m height 0.78m color "#636b73"
  object light at_lgt_1 "Atrium Skylight Glow" at (14.5, -124.0) kelvin 3600 intensity 60 range 24m mount 4.9m
  object light at_lgt_2 "West Gallery Light" at (-8.0, -128.0) kelvin 3400 intensity 52 range 22m mount 4.9m
  object light at_lgt_3 "East Gallery Light" at (36.0, -126.0) kelvin 3400 intensity 52 range 22m mount 4.9m
  stair at_grand_stair "Grand Staircase" at (14.5, -129.0) size 4.2m x 5.0m model switchback serves [at_f1, at_f2, at_f3]
  elevator at_lift "Gallery Lift" at (24.5, -129.0) size 2.2m x 2.2m doors [front] serves [at_f1, at_f2, at_f3]
  object poi at_info "Museum Desk" at (14.0, -114.0) symbol info
}

floor at_f2 "Ateneum · Finnish Golden Age Galleries" building ateneum elevation 5.4m height 5.2m code "2" {
  use ateneum_shell("at_f2", 0, 5.05m)
  room at_f2_hall "Golden Age Collection Galleries" polygon (-21.6, -157.8) (-24.8, -107.8) (3.6, -107.0) (3.5, -105.1) (23.8, -104.3) (23.9, -105.9) (52.0, -104.0) (54.4, -154.1) material oak color "#d2bc9a" independent
  hole in at_f2_hall polygon (-11.0, -121.0) (2.0, -120.5) (2.6, -141.0) (-10.4, -141.5)
  hole in at_f2_hall polygon (27.0, -119.5) (40.0, -119.0) (40.6, -139.5) (27.6, -140.0)
  use ateneum_windows("at_f2")
}

floor at_f3 "Ateneum · Skylit Top Galleries" building ateneum elevation 10.6m height 5.2m code "3" {
  use ateneum_shell("at_f3", 0, 5.05m)
  room at_f3_hall "Upper Skylit Exhibition Hall" polygon (-21.6, -157.8) (-24.8, -107.8) (3.6, -107.0) (3.5, -105.1) (23.8, -104.3) (23.9, -105.9) (52.0, -104.0) (54.4, -154.1) material oak color "#d2bc9a" independent
  hole in at_f3_hall polygon (-11.0, -121.0) (2.0, -120.5) (2.6, -141.0) (-10.4, -141.5)
  hole in at_f3_hall polygon (27.0, -119.5) (40.0, -119.0) (40.6, -139.5) (27.6, -140.0)
  use ateneum_windows("at_f3")
}

roof on ateneum floor at_f3 color "#929ba3" {
  section polygon (-22.0, -158.2) (-25.2, -107.4) (52.4, -103.6) (54.8, -154.5) ridge (-8.0, -132.0) (38.0, -129.5) eave 15.8m peak 19.6m material zinc color "#929ba3"
  section polygon (3.2, -104.2) (24.2, -104.0) (24.6, -119.8) (3.6, -120.0) ridge (13.7, -106.0) (14.1, -118.0) eave 19.2m peak 21.6m material zinc color "#929ba3"
  dome polygon (5.5, -121.5) (23.5, -121.0) (24.0, -139.0) (6.0, -139.5) eave 19.2m peak 24.0m material glass color "#bdd8e8"
}

# =====================================================================
# 4. FENNIA PALACE (Fennian talo, Mikonkatu 17, 1899)
#    Real OSM footprint (way/135980453) · Neo-Baroque plaster + onion cupola
# =====================================================================
building fennia "Fennian talo" exterior plaster source "osm:way/135980453" {
  meta architect "Grahn, Hedman & Wasastjerna"
  meta start_date "1899"
  meta style "Neo-Baroque"
  meta address "Mikonkatu 17, Helsinki"

  part fennia_cupola_drum "Corner Cupola Drum" polygon (87.8, 34.0) (94.8, 34.4) (95.1, 27.6) (88.1, 27.2) base 18.4m height 5.0m material plaster color "#dbbda0"
}

template fennia_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (88.2, 27.2) (86.7, 57.0) thickness wall_t height wall_h material stone color "#7e7771"
    wall "{id}_e1" (86.7, 57.0) (104.9, 58.0) thickness wall_t height wall_h material stone color "#7e7771"
    wall "{id}_e2" (104.9, 58.0) (106.5, 28.1) thickness wall_t height wall_h material stone color "#7e7771"
    wall "{id}_e3" (106.5, 28.1) (88.2, 27.2) thickness wall_t height wall_h material stone color "#7e7771"
  } else {
    wall "{id}_e0" (88.2, 27.2) (86.7, 57.0) thickness wall_t height wall_h material plaster color "#d1ae8e"
    wall "{id}_e1" (86.7, 57.0) (104.9, 58.0) thickness wall_t height wall_h material plaster color "#d1ae8e"
    wall "{id}_e2" (104.9, 58.0) (106.5, 28.1) thickness wall_t height wall_h material plaster color "#d1ae8e"
    wall "{id}_e3" (106.5, 28.1) (88.2, 27.2) thickness wall_t height wall_h material plaster color "#d1ae8e"
  }
}

template fennia_windows(id) {
  windows "Neo-Baroque facade window" on "{id}_e0" bay 4.2m width 1.7m height 2.3m color "#453e38"
  windows "Neo-Baroque facade window" on "{id}_e1" bay 4.2m width 1.7m height 2.3m color "#453e38"
  windows "Neo-Baroque facade window" on "{id}_e2" bay 4.2m width 1.7m height 2.3m color "#453e38"
  windows "Neo-Baroque facade window" on "{id}_e3" bay 4.2m width 1.7m height 2.3m color "#453e38"
}

floor fen_f1 "Fennia · Street Salon & Lobby" building fennia elevation 0m height 4.4m code "1" {
  use fennia_shell("fen_f1", 1, 4.25m)
  room fen_f1_hall "Fennia Grand Salon" polygon (88.2, 27.2) (86.7, 57.0) (104.9, 58.0) (106.5, 28.1) material terrazzo color "#dfd8cc" independent
  door fen_revolving "Rautatientori Revolving Entry" on fen_f1_e0 at 10.5m width 4.0m height 3.4m type revolving wheelchair yes access "yes"
  door fen_storefront "Mikonkatu Storefront" on fen_f1_e0 at 22.0m width 4.4m height 3.4m type storefront wheelchair yes access "yes"
  fixture counter fen_bar "Grand Salon Bar" at (99.5, 36.0) size 4.8m x 1.2m height 1.08m rotation 90 color "#4a3b31"
  fixture sofa fen_lounge "Salon Lounge" at (94.0, 50.0) size 3.2m x 1.1m height 0.82m color "#5a636d"
  object light fen_lgt "Salon Chandelier" at (96.5, 42.5) kelvin 3000 intensity 54 range 18m mount 3.9m
  stair fen_stair "Fennia Spiral Stair" at (96.5, 42.5) size 2.8m x 2.8m model spiral serves [fen_f1, fen_f2, fen_f3, fen_f4, fen_f5]
}

floor fen_f2 "Fennia · Ballroom Level 2" building fennia elevation 4.4m height 3.6m code "2" {
  use fennia_shell("fen_f2", 0, 3.45m)
  room fen_f2_hall "Fennia Ballroom" polygon (88.2, 27.2) (86.7, 57.0) (104.9, 58.0) (106.5, 28.1) material oak color "#c9ae89" independent
  use fennia_windows("fen_f2")
}

floor fen_f3 "Fennia · Level 3" building fennia elevation 8.0m height 3.5m code "3" {
  use fennia_shell("fen_f3", 0, 3.35m)
  room fen_f3_hall "Fennia Suites · L3" polygon (88.2, 27.2) (86.7, 57.0) (104.9, 58.0) (106.5, 28.1) material oak color "#c9ae89" independent
  use fennia_windows("fen_f3")
}

floor fen_f4 "Fennia · Level 4" building fennia elevation 11.5m height 3.5m code "4" {
  use fennia_shell("fen_f4", 0, 3.35m)
  room fen_f4_hall "Fennia Suites · L4" polygon (88.2, 27.2) (86.7, 57.0) (104.9, 58.0) (106.5, 28.1) material oak color "#c9ae89" independent
  use fennia_windows("fen_f4")
}

floor fen_f5 "Fennia · Mansard Level 5" building fennia elevation 15.0m height 3.4m code "5" {
  use fennia_shell("fen_f5", 0, 3.25m)
  room fen_f5_hall "Fennia Mansard Studios" polygon (88.2, 27.2) (86.7, 57.0) (104.9, 58.0) (106.5, 28.1) material oak color "#c9ae89" independent
  use fennia_windows("fen_f5")
}

roof on fennia floor fen_f5 color "#646d74" {
  section polygon (87.8, 26.8) (86.3, 57.4) (105.3, 58.4) (106.9, 27.7) ridge (96.0, 50.0) (97.2, 34.5) eave 18.4m peak 22.0m material zinc color "#646d74"
  onion at (91.4, 30.8) radius 3.8m eave 23.4m peak 29.2m material copper color "#689484"
}

# =====================================================================
# 5. MIKONLINNA (Mikonkatu 19 — Completes Rautatientori East Frontage)
#    Real OSM footprint (way/135980458) · 9-storey pale limestone/plaster block
# =====================================================================
building mikonlinna "Mikonlinna" exterior plaster source "osm:way/135980458" {
  meta address "Mikonkatu 19, Helsinki"
  meta style "Nordic Classicism / Modernist"

  part mikon_upper "Mikonlinna Upper Levels 4–9" polygon (115.7, 28.6) (116.0, 23.9) (104.5, 23.3) (106.2, -9.5) (120.4, 0.8) (130.2, -15.1) (102.4, -32.3) (96.9, -32.6) (91.3, -30.8) (88.2, 27.2) base 11.4m height 17.5m material plaster color "#ded7ca"
}

template mikon_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (115.7, 28.6) (116.0, 23.9) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e1" (116.0, 23.9) (104.5, 23.3) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e2" (104.5, 23.3) (106.2, -9.5) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e3" (106.2, -9.5) (120.4, 0.8) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e4" (120.4, 0.8) (130.2, -15.1) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e5" (130.2, -15.1) (102.4, -32.3) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e6" (102.4, -32.3) (91.3, -30.8) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e7" (91.3, -30.8) (88.2, 27.2) thickness 0.45m height wall_h material stone color "#7f7b74"
    wall "{id}_e8" (88.2, 27.2) (115.7, 28.6) thickness 0.45m height wall_h material stone color "#7f7b74"
  } else {
    wall "{id}_e0" (115.7, 28.6) (116.0, 23.9) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e1" (116.0, 23.9) (104.5, 23.3) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e2" (104.5, 23.3) (106.2, -9.5) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e3" (106.2, -9.5) (120.4, 0.8) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e4" (120.4, 0.8) (130.2, -15.1) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e5" (130.2, -15.1) (102.4, -32.3) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e6" (102.4, -32.3) (91.3, -30.8) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e7" (91.3, -30.8) (88.2, 27.2) thickness 0.45m height wall_h material plaster color "#dcd5c7"
    wall "{id}_e8" (88.2, 27.2) (115.7, 28.6) thickness 0.45m height wall_h material plaster color "#dcd5c7"
  }
}

floor mik_f1 "Mikonlinna · Retail Arcade" building mikonlinna elevation 0m height 4.2m code "1" {
  use mikon_shell("mik_f1", 1, 4.05m)
  room mik_f1_hall "Mikonlinna Ground Arcade" polygon (115.7, 28.6) (116.0, 23.9) (104.5, 23.3) (106.2, -9.5) (120.4, 0.8) (130.2, -15.1) (102.4, -32.3) (91.3, -30.8) (88.2, 27.2) material terrazzo color "#e2ddd4" independent
  door mik_entry "Mikonkatu Arcade Entry" on mik_f1_e7 at 29.0m width 4.2m height 3.4m type storefront wheelchair yes access "yes"
  windows "Arcade glazing" on mik_f1_e7 bay 5.6m width 3.0m height 3.0m color "#44413c"
  windows "Arcade glazing" on mik_f1_e5 bay 5.6m width 2.8m height 3.0m color "#44413c"
  stair mik_stair "Mikonlinna Core" at (98.0, -8.0) size 2.8m x 3.2m model spiral serves [mik_f1, mik_f2, mik_f3]
}

floor mik_f2 "Mikonlinna · Level 2" building mikonlinna elevation 4.2m height 3.6m code "2" {
  use mikon_shell("mik_f2", 0, 3.45m)
  room mik_f2_hall "Mikonlinna Offices L2" polygon (115.7, 28.6) (116.0, 23.9) (104.5, 23.3) (106.2, -9.5) (120.4, 0.8) (130.2, -15.1) (102.4, -32.3) (91.3, -30.8) (88.2, 27.2) material carpet color "#cfd3d6" independent
  windows "Mikonlinna window" on mik_f2_e7 bay 4.8m width 1.9m height 2.1m color "#4a4640"
  windows "Mikonlinna window" on mik_f2_e5 bay 4.8m width 1.9m height 2.1m color "#4a4640"
}

floor mik_f3 "Mikonlinna · Level 3" building mikonlinna elevation 7.8m height 3.6m code "3" {
  use mikon_shell("mik_f3", 0, 3.45m)
  room mik_f3_hall "Mikonlinna Offices L3" polygon (115.7, 28.6) (116.0, 23.9) (104.5, 23.3) (106.2, -9.5) (120.4, 0.8) (130.2, -15.1) (102.4, -32.3) (91.3, -30.8) (88.2, 27.2) material carpet color "#cfd3d6" independent
  windows "Mikonlinna window" on mik_f3_e7 bay 4.8m width 1.9m height 2.1m color "#4a4640"
  windows "Mikonlinna window" on mik_f3_e5 bay 4.8m width 1.9m height 2.1m color "#4a4640"
}

roof on mikonlinna floor mik_f3 color "#788188" {
  deck polygon (115.7, 28.6) (116.0, 23.9) (104.5, 23.3) (106.2, -9.5) (120.4, 0.8) (130.2, -15.1) (102.4, -32.3) (96.9, -32.6) (91.3, -30.8) (88.2, 27.2) eave 28.9m material zinc color "#788188"
}

# =====================================================================
# 6. KAISANIEMENKATU 2b (Warm Ochre Jugend Block on Kaisaniemenkatu)
#    Real OSM footprint (way/135980454) · 7 storeys
# =====================================================================
building kaisa2b "Kaisaniemenkatu 2b" exterior plaster source "osm:way/135980454" {
  meta address "Kaisaniemenkatu 2b, Helsinki"
  meta style "Helsinki Jugend"

  part kaisa_upper "Kaisaniemenkatu 2b Upper Levels" polygon (130.2, -15.1) (121.3, -0.6) (137.1, 9.9) (134.3, 21.3) (141.1, 21.7) (152.4, 0.1) base 11.2m height 12.6m material plaster color "#d9bd8a"
}

floor k2b_f1 "Kaisaniemenkatu 2b · Ground" building kaisa2b elevation 0m height 4.2m code "1" {
  wall k2b_e0 (130.2, -15.1) (121.3, -0.6) thickness 0.45m height 4.05m material stone color "#857d73"
  wall k2b_e1 (121.3, -0.6) (137.1, 9.9) thickness 0.45m height 4.05m material stone color "#857d73"
  wall k2b_e2 (137.1, 9.9) (134.3, 21.3) thickness 0.45m height 4.05m material stone color "#857d73"
  wall k2b_e3 (134.3, 21.3) (141.1, 21.7) thickness 0.45m height 4.05m material stone color "#857d73"
  wall k2b_e4 (141.1, 21.7) (152.4, 0.1) thickness 0.45m height 4.05m material stone color "#857d73"
  wall k2b_e5 (152.4, 0.1) (130.2, -15.1) thickness 0.45m height 4.05m material stone color "#857d73"
  room k2b_f1_hall "Kaisaniemenkatu 2b Lobby" polygon (130.2, -15.1) (121.3, -0.6) (137.1, 9.9) (134.3, 21.3) (141.1, 21.7) (152.4, 0.1) material terrazzo color "#e3ded5" independent
  door k2b_entry "Kaisaniemenkatu Entry" on k2b_e5 at 13.0m width 3.6m height 3.2m type storefront wheelchair yes access "yes"
  windows "Street glazing" on k2b_e5 bay 5.2m width 2.6m height 2.8m color "#45403a"
}

floor k2b_f2 "Kaisaniemenkatu 2b · Level 2" building kaisa2b elevation 4.2m height 3.5m code "2" {
  wall k2b2_e0 (130.2, -15.1) (121.3, -0.6) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b2_e1 (121.3, -0.6) (137.1, 9.9) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b2_e2 (137.1, 9.9) (134.3, 21.3) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b2_e3 (134.3, 21.3) (141.1, 21.7) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b2_e4 (141.1, 21.7) (152.4, 0.1) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b2_e5 (152.4, 0.1) (130.2, -15.1) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  room k2b_f2_hall "Kaisaniemenkatu 2b L2" polygon (130.2, -15.1) (121.3, -0.6) (137.1, 9.9) (134.3, 21.3) (141.1, 21.7) (152.4, 0.1) material oak color "#ccb593" independent
  windows "Jugend window" on k2b2_e5 bay 4.8m width 1.8m height 2.1m color "#45403a"
}

floor k2b_f3 "Kaisaniemenkatu 2b · Level 3" building kaisa2b elevation 7.7m height 3.5m code "3" {
  wall k2b3_e0 (130.2, -15.1) (121.3, -0.6) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b3_e1 (121.3, -0.6) (137.1, 9.9) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b3_e2 (137.1, 9.9) (134.3, 21.3) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b3_e3 (134.3, 21.3) (141.1, 21.7) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b3_e4 (141.1, 21.7) (152.4, 0.1) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  wall k2b3_e5 (152.4, 0.1) (130.2, -15.1) thickness 0.45m height 3.35m material plaster color "#d9bd8a"
  room k2b_f3_hall "Kaisaniemenkatu 2b L3" polygon (130.2, -15.1) (121.3, -0.6) (137.1, 9.9) (134.3, 21.3) (141.1, 21.7) (152.4, 0.1) material oak color "#ccb593" independent
  windows "Jugend window" on k2b3_e5 bay 4.8m width 1.8m height 2.1m color "#45403a"
}

roof on kaisa2b floor k2b_f3 color "#965845" {
  deck polygon (130.2, -15.1) (121.3, -0.6) (137.1, 9.9) (134.3, 21.3) (141.1, 21.7) (152.4, 0.1) eave 23.8m material tile color "#965845"
}

# =====================================================================
# 7. CITYCENTER · MAKKARATALO (Viljo Revell, 1967 — Facing Station on Kaivokatu)
#    Real OSM footprint (relation/9630) · Brutalist concrete podium + stepped glass tower
# =====================================================================
building citycenter "Citycenter · Makkaratalo" exterior concrete source "osm:relation/9630" {
  meta architect "Viljo Revell & Heikki Castrén"
  meta start_date "1967"
  meta style "Finnish Modernism / Brutalism"
  meta address "Kaivokatu 8, Helsinki"

  # Iconic horizontal concrete "sausage" ribbon band + stepped 9-storey glass/metal office slab
  part cc_concrete_ribbon "Revell Concrete Ribbon" polygon (-158.6, -111.2) (-69.5, -107.1) (-63.0, -205.8) (-143.0, -209.2) (-156.1, -165.0) base 11.4m height 3.6m material concrete color "#d4d0c8"
  part cc_glass_tower "Citycenter Office Tower" polygon (-154.0, -118.0) (-74.0, -114.5) (-71.5, -156.0) (-151.5, -159.5) base 15.0m height 16.5m material glass color "#b0c9dc"
  part cc_south_wing "Citycenter South Block" polygon (-142.0, -164.0) (-67.5, -161.0) (-65.0, -203.0) (-139.5, -206.0) base 15.0m height 14.0m material stone color "#d4d3cf"
}

template cc_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (-144.7, -164.2) (-155.8, -164.7) thickness 0.45m height wall_h material concrete color "#8d8e8c"
    wall "{id}_e1" (-155.8, -164.7) (-158.3, -111.5) thickness 0.45m height wall_h material concrete color "#8d8e8c"
    wall "{id}_e2" (-158.3, -111.5) (-69.8, -107.4) thickness 0.45m height wall_h material concrete color "#8d8e8c"
    wall "{id}_e3" (-69.8, -107.4) (-63.3, -205.5) thickness 0.45m height wall_h material concrete color "#8d8e8c"
    wall "{id}_e4" (-63.3, -205.5) (-142.7, -208.9) thickness 0.45m height wall_h material concrete color "#8d8e8c"
    wall "{id}_e5" (-142.7, -208.9) (-144.7, -164.2) thickness 0.45m height wall_h material concrete color "#8d8e8c"
  } else {
    wall "{id}_e0" (-144.7, -164.2) (-155.8, -164.7) thickness 0.45m height wall_h material concrete color "#bdbcb6"
    wall "{id}_e1" (-155.8, -164.7) (-158.3, -111.5) thickness 0.45m height wall_h material concrete color "#bdbcb6"
    wall "{id}_e2" (-158.3, -111.5) (-69.8, -107.4) thickness 0.45m height wall_h material concrete color "#bdbcb6"
    wall "{id}_e3" (-69.8, -107.4) (-63.3, -205.5) thickness 0.45m height wall_h material concrete color "#bdbcb6"
    wall "{id}_e4" (-63.3, -205.5) (-142.7, -208.9) thickness 0.45m height wall_h material concrete color "#bdbcb6"
    wall "{id}_e5" (-142.7, -208.9) (-144.7, -164.2) thickness 0.45m height wall_h material concrete color "#bdbcb6"
  }
}

floor cc_f1 "Citycenter · Kaivokatu Shopping Mall" building citycenter elevation 0m height 4.4m code "1" {
  use cc_shell("cc_f1", 1, 4.25m)
  room cc_f1_hall "Citycenter Shopping Gallery" polygon (-144.7, -164.2) (-155.8, -164.7) (-158.3, -111.5) (-69.8, -107.4) (-63.3, -205.5) (-142.7, -208.9) material terrazzo color "#e3e0d8" independent
  door cc_main_entry "Kaivokatu Mall Entrance" on cc_f1_e2 at 44.0m width 6.0m height 3.8m type vestibule wheelchair yes access "yes"
  windows "Mall showcase" on cc_f1_e2 bay 6.4m width 4.2m height 3.2m color "#3b3e42"
  windows "Mall showcase" on cc_f1_e3 bay 6.8m width 4.0m height 3.2m color "#3b3e42"
  stair cc_stair "Gallery Escalator Core" at (-112.0, -155.0) size 3.6m x 4.4m model switchback serves [cc_f1, cc_f2, cc_f3]
}

floor cc_f2 "Citycenter · Retail Level 2" building citycenter elevation 4.4m height 3.5m code "2" {
  use cc_shell("cc_f2", 0, 3.35m)
  room cc_f2_hall "Citycenter Level 2" polygon (-144.7, -164.2) (-155.8, -164.7) (-158.3, -111.5) (-69.8, -107.4) (-63.3, -205.5) (-142.7, -208.9) material terrazzo color "#e3e0d8" independent
  windows "Ribbon glazing" on cc_f2_e2 bay 5.8m width 3.8m height 2.1m color "#3e464e"
  windows "Ribbon glazing" on cc_f2_e3 bay 6.4m width 3.6m height 2.1m color "#3e464e"
}

floor cc_f3 "Citycenter · Retail Level 3" building citycenter elevation 7.9m height 3.5m code "3" {
  use cc_shell("cc_f3", 0, 3.35m)
  room cc_f3_hall "Citycenter Level 3" polygon (-144.7, -164.2) (-155.8, -164.7) (-158.3, -111.5) (-69.8, -107.4) (-63.3, -205.5) (-142.7, -208.9) material terrazzo color "#e3e0d8" independent
  windows "Ribbon glazing" on cc_f3_e2 bay 5.8m width 3.8m height 2.1m color "#3e464e"
  windows "Ribbon glazing" on cc_f3_e3 bay 6.4m width 3.6m height 2.1m color "#3e464e"
}

roof on citycenter floor cc_f3 color "#9ca3a9" {
  deck polygon (-154.0, -118.0) (-74.0, -114.5) (-71.5, -156.0) (-151.5, -159.5) eave 31.5m material zinc color "#9ca3a9"
  deck polygon (-142.0, -164.0) (-67.5, -161.0) (-65.0, -203.0) (-139.5, -206.0) eave 29.0m material zinc color "#9ca3a9"
}

# =====================================================================
# 8. KAIVOTALO (1955 — Iconic 9-Storey Modernist Landmark on Kaivokatu)
#    Real OSM footprint (way/23648033) · Pale limestone/plaster + ribbon glazing
# =====================================================================
building kaivotalo "Kaivotalo" exterior limestone source "osm:way/23648033" {
  meta start_date "1955"
  meta style "1950s Finnish Modernism"
  meta address "Kaivokatu 10, Helsinki"

  part kaivo_upper "Kaivotalo Upper Tower Levels 4–9" polygon (-155.8, -164.7) (-200.6, -166.8) (-203.1, -113.6) (-158.3, -111.5) base 11.4m height 18.0m material stone color "#d8d1c2"
}

floor kv_f1 "Kaivotalo · Kaivopiha Ground" building kaivotalo elevation 0m height 4.4m code "1" {
  wall kv_e0 (-155.8, -164.7) (-200.6, -166.8) thickness 0.45m height 4.25m material stone color "#858077"
  wall kv_e1 (-200.6, -166.8) (-203.1, -113.6) thickness 0.45m height 4.25m material stone color "#858077"
  wall kv_e2 (-203.1, -113.6) (-158.3, -111.5) thickness 0.45m height 4.25m material stone color "#858077"
  wall kv_e3 (-158.3, -111.5) (-155.8, -164.7) thickness 0.45m height 4.25m material stone color "#858077"
  room kv_f1_hall "Kaivotalo Ground Hall" polygon (-155.8, -164.7) (-200.6, -166.8) (-203.1, -113.6) (-158.3, -111.5) material terrazzo color "#e4e0d8" independent
  door kv_entry "Kaivokatu Main Entry" on kv_e2 at 22.0m width 5.2m height 3.6m type storefront wheelchair yes access "yes"
  windows "Kaivotalo showcase" on kv_e2 bay 5.8m width 3.6m height 3.2m color "#3b3e42"
  windows "Kaivotalo showcase" on kv_e1 bay 5.8m width 3.6m height 3.2m color "#3b3e42"
}

floor kv_f2 "Kaivotalo · Level 2" building kaivotalo elevation 4.4m height 3.5m code "2" {
  wall kv2_e0 (-155.8, -164.7) (-200.6, -166.8) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  wall kv2_e1 (-200.6, -166.8) (-203.1, -113.6) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  wall kv2_e2 (-203.1, -113.6) (-158.3, -111.5) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  wall kv2_e3 (-158.3, -111.5) (-155.8, -164.7) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  room kv_f2_hall "Kaivotalo Offices L2" polygon (-155.8, -164.7) (-200.6, -166.8) (-203.1, -113.6) (-158.3, -111.5) material carpet color "#cfd4d8" independent
  windows "Modernist window" on kv2_e2 bay 5.2m width 3.0m height 2.1m color "#43494f"
  windows "Modernist window" on kv2_e1 bay 5.2m width 3.0m height 2.1m color "#43494f"
}

floor kv_f3 "Kaivotalo · Level 3" building kaivotalo elevation 7.9m height 3.5m code "3" {
  wall kv3_e0 (-155.8, -164.7) (-200.6, -166.8) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  wall kv3_e1 (-200.6, -166.8) (-203.1, -113.6) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  wall kv3_e2 (-203.1, -113.6) (-158.3, -111.5) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  wall kv3_e3 (-158.3, -111.5) (-155.8, -164.7) thickness 0.45m height 3.35m material stone color "#d8d1c2"
  room kv_f3_hall "Kaivotalo Offices L3" polygon (-155.8, -164.7) (-200.6, -166.8) (-203.1, -113.6) (-158.3, -111.5) material carpet color "#cfd4d8" independent
  windows "Modernist window" on kv3_e2 bay 5.2m width 3.0m height 2.1m color "#43494f"
  windows "Modernist window" on kv3_e1 bay 5.2m width 3.0m height 2.1m color "#43494f"
}

roof on kaivotalo floor kv_f3 color "#9ea5ab" {
  deck polygon (-155.8, -164.7) (-200.6, -166.8) (-203.1, -113.6) (-158.3, -111.5) eave 29.4m material zinc color "#9ea5ab"
}

# =====================================================================
# 9. VLTAVA PAVILION (Eliel Saarinen, 1909 — Elielinaukio)
#    Real OSM footprint (way/122595277) · Art Nouveau brick + tile & glass skillion
# =====================================================================
building vltava "Vltava Pavilion" exterior brick source "osm:way/122595277" {
  meta architect "Eliel Saarinen"
  meta start_date "1909"
  meta style "Art Nouveau / Jugend"
  meta address "Elielinaukio 2, Helsinki"
}

template vltava_shell(id, is_ground, wall_h) {
  if is_ground == 1 {
    wall "{id}_e0" (-236.7, 15.9) (-247.7, 30.6) thickness 0.45m height wall_h material stone color "#7b736c"
    wall "{id}_e1" (-247.7, 30.6) (-241.0, 35.3) thickness 0.45m height wall_h material stone color "#7b736c"
    wall "{id}_e2" (-241.0, 35.3) (-217.7, 33.6) thickness 0.45m height wall_h material stone color "#7b736c"
    wall "{id}_e3" (-217.7, 33.6) (-214.7, 16.8) thickness 0.45m height wall_h material stone color "#7b736c"
    wall "{id}_e4" (-214.7, 16.8) (-236.7, 15.9) thickness 0.45m height wall_h material stone color "#7b736c"
  } else {
    wall "{id}_e0" (-236.7, 15.9) (-247.7, 30.6) thickness 0.45m height wall_h material brick color "#a65d47"
    wall "{id}_e1" (-247.7, 30.6) (-241.0, 35.3) thickness 0.45m height wall_h material brick color "#a65d47"
    wall "{id}_e2" (-241.0, 35.3) (-217.7, 33.6) thickness 0.45m height wall_h material brick color "#a65d47"
    wall "{id}_e3" (-217.7, 33.6) (-214.7, 16.8) thickness 0.45m height wall_h material brick color "#a65d47"
    wall "{id}_e4" (-214.7, 16.8) (-236.7, 15.9) thickness 0.45m height wall_h material brick color "#a65d47"
  }
}

floor vlt_f1 "Vltava · Ground Brasserie" building vltava elevation 0m height 4.2m code "1" {
  use vltava_shell("vlt_f1", 1, 4.05m)
  room vlt_f1_hall "Vltava Brasserie" polygon (-236.7, 15.9) (-247.7, 30.6) (-241.0, 35.3) (-217.7, 33.6) (-214.7, 16.8) material oak color "#b9946b" independent
  door vlt_entry "Elielinaukio Main Door" on vlt_f1_e4 at 11.0m width 2.6m height 3.2m type double wheelchair yes access "yes"
  windows "Pavilion window" on vlt_f1_e2 bay 4.2m width 1.6m height 2.4m color "#463d35"
  windows "Pavilion window" on vlt_f1_e3 bay 4.2m width 1.6m height 2.4m color "#463d35"
  fixture counter vlt_bar "Brasserie Bar" at (-221.0, 26.0) size 4.2m x 1.1m height 1.05m rotation 90 color "#4a372a"
  fixture dining vlt_tbl_1 "Brasserie Table" at (-234.0, 24.0) size 2.2m x 1.1m height 0.76m color "#7a5b42"
  fixture dining vlt_tbl_2 "Brasserie Table" at (-234.0, 29.0) size 2.2m x 1.1m height 0.76m color "#7a5b42"
  object light vlt_lgt "Brasserie Pendant" at (-230.0, 25.0) kelvin 2900 intensity 48 range 16m mount 3.7m
  stair vlt_stair "Dining Stair" at (-228.0, 25.0) size 2.4m x 2.8m model spiral serves [vlt_f1, vlt_f2]
}

floor vlt_f2 "Vltava · Upper Dining Room" building vltava elevation 4.2m height 3.6m code "2" {
  use vltava_shell("vlt_f2", 0, 3.45m)
  room vlt_f2_hall "Upper Jugend Dining Hall" polygon (-236.7, 15.9) (-247.7, 30.6) (-241.0, 35.3) (-217.7, 33.6) (-214.7, 16.8) material oak color "#b9946b" independent
  windows "Pavilion upper window" on vlt_f2_e2 bay 4.2m width 1.5m height 2.0m color "#463d35"
  windows "Pavilion upper window" on vlt_f2_e4 bay 4.2m width 1.5m height 2.0m color "#463d35"
}

roof on vltava floor vlt_f2 color "#a3533d" {
  section polygon (-237.0, 15.5) (-248.2, 30.8) (-241.2, 35.8) (-217.2, 34.0) (-214.2, 16.4) ridge (-240.0, 26.5) (-220.0, 25.2) eave 7.8m peak 12.6m material tile color "#a3533d"
  skillion polygon (-234.0, 15.6) (-217.0, 16.4) (-217.3, 11.4) (-234.3, 10.6) direction 180 eave 3.5m peak 4.8m material glass color "#9ac0d4"
}

# =====================================================================
# 10. TÖÖLÖNLAHDENKATU 1 (2003 — Contemporary Glass & Metal Landmark)
#     Real OSM footprint (way/29072452) · 8 storeys on Elielinaukio
# =====================================================================
building toolonlahti1 "Töölönlahdenkatu 1" exterior glass source "osm:way/29072452" {
  meta start_date "2003"
  meta style "Contemporary Nordic Glass"
  meta address "Töölönlahdenkatu 1, Helsinki"

  part tl1_upper "Glass Curtain-Wall Tower" polygon (-212.6, 126.8) (-260.8, 124.2) (-258.0, 173.6) (-174.9, 178.0) (-172.9, 141.0) (-215.6, 138.7) base 8.2m height 19.6m material glass color "#adc5d6"
}

floor tl1_f1 "Töölönlahdenkatu 1 · Glass Atrium" building toolonlahti1 elevation 0m height 4.4m code "1" {
  wall tl1_e0 (-212.6, 126.8) (-260.8, 124.2) thickness 0.42m height 4.25m material metal color "#7f878f"
  wall tl1_e1 (-260.8, 124.2) (-258.0, 173.6) thickness 0.42m height 4.25m material metal color "#7f878f"
  wall tl1_e2 (-258.0, 173.6) (-174.9, 178.0) thickness 0.42m height 4.25m material metal color "#7f878f"
  wall tl1_e3 (-174.9, 178.0) (-172.9, 141.0) thickness 0.42m height 4.25m material metal color "#7f878f"
  wall tl1_e4 (-172.9, 141.0) (-215.6, 138.7) thickness 0.42m height 4.25m material metal color "#7f878f"
  wall tl1_e5 (-215.6, 138.7) (-212.6, 126.8) thickness 0.42m height 4.25m material metal color "#7f878f"
  room tl1_f1_hall "Elielinaukio Glass Lobby" polygon (-212.6, 126.8) (-260.8, 124.2) (-258.0, 173.6) (-174.9, 178.0) (-172.9, 141.0) (-215.6, 138.7) material terrazzo color "#e3e5e6" independent
  door tl1_entry "Elielinaukio Revolving Door" on tl1_e0 at 24.0m width 4.2m height 3.4m type revolving wheelchair yes access "yes"
  windows "Curtain wall" on tl1_e0 bay 6.0m width 4.2m height 3.4m color "#495865"
  windows "Curtain wall" on tl1_e4 bay 6.0m width 4.2m height 3.4m color "#495865"
}

floor tl1_f2 "Töölönlahdenkatu 1 · Level 2" building toolonlahti1 elevation 4.4m height 3.8m code "2" {
  wall tl2_e0 (-212.6, 126.8) (-260.8, 124.2) thickness 0.42m height 3.65m material glass color "#839fb2"
  wall tl2_e1 (-260.8, 124.2) (-258.0, 173.6) thickness 0.42m height 3.65m material glass color "#839fb2"
  wall tl2_e2 (-258.0, 173.6) (-174.9, 178.0) thickness 0.42m height 3.65m material glass color "#839fb2"
  wall tl2_e3 (-174.9, 178.0) (-172.9, 141.0) thickness 0.42m height 3.65m material glass color "#839fb2"
  wall tl2_e4 (-172.9, 141.0) (-215.6, 138.7) thickness 0.42m height 3.65m material glass color "#839fb2"
  wall tl2_e5 (-215.6, 138.7) (-212.6, 126.8) thickness 0.42m height 3.65m material glass color "#839fb2"
  room tl1_f2_hall "Elielinaukio Office L2" polygon (-212.6, 126.8) (-260.8, 124.2) (-258.0, 173.6) (-174.9, 178.0) (-172.9, 141.0) (-215.6, 138.7) material carpet color "#d0d5da" independent
}

roof on toolonlahti1 floor tl1_f2 color "#7e8992" {
  deck polygon (-212.6, 126.8) (-260.8, 124.2) (-258.0, 173.6) (-174.9, 178.0) (-172.9, 141.0) (-215.6, 138.7) eave 27.8m material metal color "#7e8992"
}

# =====================================================================
# 11. POSTITALO (Main Post Office, 1938, Jorma Järvi & Erik Lindroos)
#     Real OSM footprint (way/122595218) · Iconic 9-storey Functionalist landmark on Elielinaukio
# =====================================================================
building postitalo "Postitalo" exterior plaster source "osm:way/122595218" {
  meta architect "Jorma Järvi & Erik Lindroos"
  meta start_date "1938"
  meta style "Nordic Functionalism"
  meta address "Elielinaukio 2, Helsinki"

  part post_mid "Postitalo Main Block L2–L6" polygon (-287.6, 17.5) (-286.7, 11.1) (-268.6, 9.8) (-268.0, 5.8) (-273.8, 5.0) (-272.5, -4.5) (-340.6, -13.7) (-342.4, -0.1) (-345.5, -0.5) (-356.9, 84.9) (-327.1, 88.9) (-322.9, 86.2) (-325.4, 77.1) (-338.4, 75.4) (-335.6, 53.8) (-309.0, 57.4) (-313.4, 90.6) (-301.4, 92.3) (-301.0, 88.9) (-297.2, 89.4) (-288.4, 23.4) (-285.9, 23.7) base 4.6m height 16.4m material plaster color "#e0d6c2"
  part post_tower "Postitalo Upper Levels 7–9" polygon (-340.6, -13.7) (-273.5, -4.5) (-277.0, 21.0) (-344.0, 12.0) base 21.0m height 10.6m material plaster color "#e5dcc9"
  part post_penthouse "Postitalo Roof Penthouse" polygon (-332.0, -6.0) (-284.0, 0.5) (-286.0, 15.0) (-334.0, 8.5) base 31.6m height 3.4m material metal color "#7f8990"
}

floor post_f1 "Postitalo · Main Hall & Arcade" building postitalo elevation 0m height 4.6m code "1" {
  wall post_e0 (-287.6, 17.5) (-286.7, 11.1) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e1 (-286.7, 11.1) (-268.6, 9.8) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e2 (-268.6, 9.8) (-268.0, 5.8) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e3 (-268.0, 5.8) (-273.8, 5.0) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e4 (-273.8, 5.0) (-272.5, -4.5) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e5 (-272.5, -4.5) (-340.6, -13.7) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e6 (-340.6, -13.7) (-342.4, -0.1) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e7 (-342.4, -0.1) (-345.5, -0.5) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e8 (-345.5, -0.5) (-356.9, 84.9) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e9 (-356.9, 84.9) (-327.1, 88.9) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e10 (-327.1, 88.9) (-322.9, 86.2) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e11 (-322.9, 86.2) (-325.4, 77.1) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e12 (-325.4, 77.1) (-338.4, 75.4) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e13 (-338.4, 75.4) (-335.6, 53.8) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e14 (-335.6, 53.8) (-309.0, 57.4) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e15 (-309.0, 57.4) (-313.4, 90.6) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e16 (-313.4, 90.6) (-301.4, 92.3) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e17 (-301.4, 92.3) (-301.0, 88.9) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e18 (-301.0, 88.9) (-297.2, 89.4) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e19 (-297.2, 89.4) (-288.4, 23.4) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e20 (-288.4, 23.4) (-285.9, 23.7) thickness 0.45m height 4.45m material stone color "#8c867c"
  wall post_e21 (-285.9, 23.7) (-287.6, 17.5) thickness 0.45m height 4.45m material stone color "#8c867c"
  room post_f1_hall "Postitalo · Main Hall" polygon (-287.6, 17.5) (-286.7, 11.1) (-268.6, 9.8) (-268.0, 5.8) (-273.8, 5.0) (-272.5, -4.5) (-340.6, -13.7) (-342.4, -0.1) (-345.5, -0.5) (-356.9, 84.9) (-327.1, 88.9) (-322.9, 86.2) (-325.4, 77.1) (-338.4, 75.4) (-335.6, 53.8) (-309.0, 57.4) (-313.4, 90.6) (-301.4, 92.3) (-301.0, 88.9) (-297.2, 89.4) (-288.4, 23.4) (-285.9, 23.7) material terrazzo color "#dfdad0" independent
  door post_entry "Postitalo Elielinaukio Entrance" on post_e19 at 32.0m width 4.4m height 3.5m type vestibule wheelchair yes access "yes"
  windows "Postitalo storefront" on post_e5 bay 5.2m width 3.0m height 3.2m color "#383a3c"
  windows "Postitalo storefront" on post_e8 bay 5.6m width 3.2m height 3.2m color "#383a3c"
  windows "Postitalo storefront" on post_e19 bay 5.6m width 3.2m height 3.2m color "#383a3c"
}

roof on postitalo floor post_f1 color "#98a0a6" {
  deck polygon (-287.6, 17.5) (-286.7, 11.1) (-268.6, 9.8) (-268.0, 5.8) (-273.8, 5.0) (-272.5, -4.5) (-340.6, -13.7) (-342.4, -0.1) (-345.5, -0.5) (-356.9, 84.9) (-327.1, 88.9) (-322.9, 86.2) (-325.4, 77.1) (-338.4, 75.4) (-335.6, 53.8) (-309.0, 57.4) (-313.4, 90.6) (-301.4, 92.3) (-301.0, 88.9) (-297.2, 89.4) (-288.4, 23.4) (-285.9, 23.7) eave 21.0m material zinc color "#98a0a6"
}

# =====================================================================
# 12. SANOMATALO (1999, Jan Söderlund & Antti-Matti Siikala)
#     Real OSM footprint (way/122595236) · 9-storey (39.5 m) glass media house
# =====================================================================
building sanomatalo "Sanomatalo" exterior glass source "osm:way/122595236" {
  meta architect "Jan Söderlund & Antti-Matti Siikala"
  meta start_date "1999"
  meta style "Contemporary Glass Curtain-Wall"
  meta address "Töölönlahdenkatu 2, Helsinki"

  part sanoma_upper "Sanomatalo Curtain-Wall Tower L2–L9" polygon (-360.0, 116.7) (-365.4, 158.6) (-357.9, 168.0) (-306.1, 174.7) (-300.7, 166.8) (-296.0, 167.4) (-290.5, 121.9) (-294.9, 121.4) (-300.6, 108.5) (-342.4, 103.0) (-343.7, 113.0) (-352.7, 114.5) (-350.1, 118.0) base 4.8m height 34.7m material glass color "#b4cde0"
}

floor san_f1 "Sanomatalo · Mediatori Atrium" building sanomatalo elevation 0m height 4.8m code "1" {
  wall san_e0 (-360.0, 116.7) (-365.4, 158.6) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e1 (-365.4, 158.6) (-357.9, 168.0) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e2 (-357.9, 168.0) (-306.1, 174.7) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e3 (-306.1, 174.7) (-300.7, 166.8) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e4 (-300.7, 166.8) (-296.0, 167.4) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e5 (-296.0, 167.4) (-290.5, 121.9) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e6 (-290.5, 121.9) (-294.9, 121.4) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e7 (-294.9, 121.4) (-300.6, 108.5) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e8 (-300.6, 108.5) (-342.4, 103.0) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e9 (-342.4, 103.0) (-343.7, 113.0) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e10 (-343.7, 113.0) (-352.7, 114.5) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e11 (-352.7, 114.5) (-350.1, 118.0) thickness 0.42m height 4.65m material glass color "#89a7bc"
  wall san_e12 (-350.1, 118.0) (-360.0, 116.7) thickness 0.42m height 4.65m material glass color "#89a7bc"
  room san_f1_hall "Sanomatalo · Mediatori" polygon (-360.0, 116.7) (-365.4, 158.6) (-357.9, 168.0) (-306.1, 174.7) (-300.7, 166.8) (-296.0, 167.4) (-290.5, 121.9) (-294.9, 121.4) (-300.6, 108.5) (-342.4, 103.0) (-343.7, 113.0) (-352.7, 114.5) (-350.1, 118.0) material terrazzo color "#e3e6ea" independent
}

roof on sanomatalo floor san_f1 color "#a0aeb9" {
  deck polygon (-360.0, 116.7) (-365.4, 158.6) (-357.9, 168.0) (-306.1, 174.7) (-300.7, 166.8) (-296.0, 167.4) (-290.5, 121.9) (-294.9, 121.4) (-300.6, 108.5) (-342.4, 103.0) (-343.7, 113.0) (-352.7, 114.5) (-350.1, 118.0) eave 39.5m material zinc color "#a0aeb9"
}

# =====================================================================
# 13. SOKOS · HOTEL VAAKUNA (1949–1952, Erkki Huttunen)
#     Real OSM footprint (way/122595238) · 10-storey Functionalist landmark on Asema-aukio
# =====================================================================
building sokos "Sokos · Hotel Vaakuna" exterior plaster source "osm:way/122595238" {
  meta architect "Erkki Huttunen"
  meta start_date "1949"
  meta style "Nordic Functionalism"
  meta address "Asema-aukio 2, Helsinki"

  part sokos_upper "Sokos Main Levels 2–8" polygon (-323.1, -45.0) (-263.4, -37.6) (-254.7, -99.4) (-284.3, -122.2) (-331.2, -59.6) (-330.8, -49.2) base 4.8m height 23.2m material plaster color "#e2dacb"
  part sokos_penthouse "Hotel Vaakuna Rooftop Levels 9–10" polygon (-314.0, -50.0) (-272.0, -45.0) (-266.0, -90.0) (-286.0, -106.0) (-320.0, -61.0) base 28.0m height 6.4m material plaster color "#eae3d5"
}

floor sok_f1 "Sokos · Ground Arcade" building sokos elevation 0m height 4.8m code "1" {
  wall sok_e0 (-323.1, -45.0) (-263.4, -37.6) thickness 0.45m height 4.65m material stone color "#817c74"
  wall sok_e1 (-263.4, -37.6) (-254.7, -99.4) thickness 0.45m height 4.65m material stone color "#817c74"
  wall sok_e2 (-254.7, -99.4) (-284.3, -122.2) thickness 0.45m height 4.65m material stone color "#817c74"
  wall sok_e3 (-284.3, -122.2) (-331.2, -59.6) thickness 0.45m height 4.65m material stone color "#817c74"
  wall sok_e4 (-331.2, -59.6) (-330.8, -49.2) thickness 0.45m height 4.65m material stone color "#817c74"
  wall sok_e5 (-330.8, -49.2) (-323.1, -45.0) thickness 0.45m height 4.65m material stone color "#817c74"
  room sok_f1_hall "Sokos Department Store · L1" polygon (-323.1, -45.0) (-263.4, -37.6) (-254.7, -99.4) (-284.3, -122.2) (-331.2, -59.6) (-330.8, -49.2) material terrazzo color "#e3dfd7" independent
  windows "Sokos display window" on sok_e0 bay 5.2m width 3.4m height 3.4m color "#35393d"
  windows "Sokos display window" on sok_e1 bay 5.2m width 3.4m height 3.4m color "#35393d"
  windows "Sokos display window" on sok_e3 bay 5.6m width 3.4m height 3.4m color "#35393d"
}

roof on sokos floor sok_f1 color "#7a8289" {
  deck polygon (-323.1, -45.0) (-263.4, -37.6) (-254.7, -99.4) (-284.3, -122.2) (-331.2, -59.6) (-330.8, -49.2) eave 28.0m material metal color "#7a8289"
}

# =====================================================================
# 14. SEURAHUONEEN TALO (1913, Armas Lindgren)
#     Real OSM footprint (way/1360651371) · 5-storey Jugendstil landmark opposite the Station
# =====================================================================
building seurahuone "Seurahuoneen talo" exterior limestone source "osm:way/1360651371" {
  meta architect "Armas Lindgren"
  meta start_date "1913"
  meta style "Jugendstil / National Romantic"
  meta address "Kaivokatu 12, Helsinki"

  part seura_upper "Seurahuone Upper Levels 2–5" polygon (-215.7, -167.5) (-215.9, -160.5) (-201.3, -153.2) (-203.1, -113.6) (-226.1, -114.5) (-262.2, -141.8) (-263.7, -148.0) (-248.5, -169.2) base 4.4m height 14.6m material stone color "#c9bfb2"
}

floor seu_f1 "Seurahuone · Ground Lobby" building seurahuone elevation 0m height 4.4m code "1" {
  wall seu_e0 (-215.7, -167.5) (-215.9, -160.5) thickness 0.45m height 4.25m material stone color "#857d75"
  wall seu_e1 (-215.9, -160.5) (-201.3, -153.2) thickness 0.45m height 4.25m material stone color "#857d75"
  wall seu_e2 (-201.3, -153.2) (-203.1, -113.6) thickness 0.45m height 4.25m material stone color "#857d75"
  wall seu_e3 (-203.1, -113.6) (-226.1, -114.5) thickness 0.45m height 4.25m material stone color "#857d75"
  wall seu_e4 (-226.1, -114.5) (-262.2, -141.8) thickness 0.45m height 4.25m material stone color "#857d75"
  wall seu_e5 (-262.2, -141.8) (-263.7, -148.0) thickness 0.45m height 4.25m material stone color "#857d75"
  wall seu_e6 (-263.7, -148.0) (-248.5, -169.2) thickness 0.45m height 4.25m material stone color "#857d75"
  wall seu_e7 (-248.5, -169.2) (-215.7, -167.5) thickness 0.45m height 4.25m material stone color "#857d75"
  room seu_f1_hall "Seurahuone · Ground Hall" polygon (-215.7, -167.5) (-215.9, -160.5) (-201.3, -153.2) (-203.1, -113.6) (-226.1, -114.5) (-262.2, -141.8) (-263.7, -148.0) (-248.5, -169.2) material oak color "#ccb696" independent
  windows "Seurahuone arch window" on seu_e3 bay 4.8m width 2.2m height 3.0m color "#3b3a38"
  windows "Seurahuone arch window" on seu_e4 bay 5.0m width 2.2m height 3.0m color "#3b3a38"
}

roof on seurahuone floor seu_f1 color "#596a64" {
  section polygon (-215.7, -167.5) (-201.3, -153.2) (-203.1, -113.6) (-226.1, -114.5) (-263.7, -148.0) (-248.5, -169.2) ridge (-244.0, -152.0) (-214.0, -132.0) eave 19.0m peak 24.4m material copper color "#689484"
}

# =====================================================================
# 15. HELSINKI CENTRAL LIBRARY OODI (2018, ALA Architects)
#     Real OSM footprint (way/596937289) · Timber base + snow-white glass "Book Heaven"
# =====================================================================
building oodi "Helsingin keskustakirjasto Oodi" exterior wood source "osm:way/596937289" {
  meta architect "ALA Architects"
  meta start_date "2018"
  meta style "Contemporary Nordic Timber & Glass"
  meta address "Töölönlahdenkatu 4, Helsinki"

  part oodi_timber "Oodi Sculpted Spruce Volume L2" polygon (-309.4, 214.8) (-329.4, 200.1) (-345.7, 253.8) (-336.8, 349.8) (-305.1, 351.5) (-298.8, 222.4) base 4.8m height 6.6m material wood color "#cca06b"
  part oodi_heaven "Oodi Book Heaven Glass Pavilion L3" polygon (-311.0, 220.0) (-328.0, 208.0) (-342.0, 256.0) (-334.5, 346.0) (-307.5, 347.5) (-301.5, 226.0) base 11.4m height 6.4m material glass color "#d9e7f0"
}

floor oodi_f1 "Oodi · Citizens' Living Room" building oodi elevation 0m height 4.8m code "1" {
  wall oo_e0 (-309.4, 214.8) (-329.4, 200.1) thickness 0.42m height 4.65m material glass color "#9eb9cb"
  wall oo_e1 (-329.4, 200.1) (-345.7, 253.8) thickness 0.42m height 4.65m material glass color "#9eb9cb"
  wall oo_e2 (-345.7, 253.8) (-336.8, 349.8) thickness 0.42m height 4.65m material wood color "#c99b66"
  wall oo_e3 (-336.8, 349.8) (-305.1, 351.5) thickness 0.42m height 4.65m material wood color "#c99b66"
  wall oo_e4 (-305.1, 351.5) (-298.8, 222.4) thickness 0.42m height 4.65m material wood color "#c99b66"
  wall oo_e5 (-298.8, 222.4) (-309.4, 214.8) thickness 0.42m height 4.65m material glass color "#9eb9cb"
  room oodi_f1_hall "Oodi · Lobby & Cinema Hall" polygon (-309.4, 214.8) (-329.4, 200.1) (-345.7, 253.8) (-336.8, 349.8) (-305.1, 351.5) (-298.8, 222.4) material oak color "#ddc8a6" independent
}

roof on oodi floor oodi_f1 color "#edf1f4" {
  deck polygon (-311.0, 220.0) (-328.0, 208.0) (-342.0, 256.0) (-334.5, 346.0) (-307.5, 347.5) (-301.5, 226.0) eave 17.8m material metal color "#f1f4f6"
}

# =====================================================================
# 16. KPMG · TÖÖLÖNLAHDENKATU 3 (2014)
#     Real OSM footprint (way/262601390) · 6-storey faceted glass & stone railway edge block
# =====================================================================
building kpmg "Töölönlahdenkatu 3 · KPMG" exterior glass source "osm:way/262601390" {
  meta start_date "2014"
  meta address "Töölönlahdenkatu 3, Helsinki"

  part kpmg_upper "KPMG Upper Levels 2–6" polygon (-274.6, 342.2) (-270.5, 329.7) (-271.9, 296.1) (-253.1, 270.5) (-265.5, 259.5) (-262.7, 233.7) (-268.4, 219.1) (-256.3, 202.0) (-241.0, 205.5) (-248.6, 355.0) (-263.8, 357.1) base 4.2m height 16.8m material plaster color "#e1e3e5"
}

floor kpmg_f1 "KPMG · Ground" building kpmg elevation 0m height 4.2m code "1" {
  wall kp_e0 (-274.6, 342.2) (-270.5, 329.7) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e1 (-270.5, 329.7) (-271.9, 296.1) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e2 (-271.9, 296.1) (-253.1, 270.5) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e3 (-253.1, 270.5) (-265.5, 259.5) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e4 (-265.5, 259.5) (-262.7, 233.7) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e5 (-262.7, 233.7) (-268.4, 219.1) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e6 (-268.4, 219.1) (-256.3, 202.0) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e7 (-256.3, 202.0) (-241.0, 205.5) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e8 (-241.0, 205.5) (-248.6, 355.0) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e9 (-248.6, 355.0) (-263.8, 357.1) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  wall kp_e10 (-263.8, 357.1) (-274.6, 342.2) thickness 0.42m height 4.05m material glass color "#8aa5b7"
  room kpmg_f1_hall "Töölönlahdenkatu 3 Lobby" polygon (-274.6, 342.2) (-270.5, 329.7) (-271.9, 296.1) (-253.1, 270.5) (-265.5, 259.5) (-262.7, 233.7) (-268.4, 219.1) (-256.3, 202.0) (-241.0, 205.5) (-248.6, 355.0) (-263.8, 357.1) material terrazzo color "#e3e5e8" independent
}

roof on kpmg floor kpmg_f1 color "#848e96" {
  deck polygon (-274.6, 342.2) (-270.5, 329.7) (-271.9, 296.1) (-253.1, 270.5) (-265.5, 259.5) (-262.7, 233.7) (-268.4, 219.1) (-256.3, 202.0) (-241.0, 205.5) (-248.6, 355.0) (-263.8, 357.1) eave 21.0m material metal color "#848e96"
}

# =====================================================================
# 17. AIKATALO (1961, Eliel Muoniovaara)
#     Real OSM footprint (way/289193757) · 10-storey modernist block behind Ateneum
# =====================================================================
building aikatalo "Aikatalo" exterior plaster source "osm:way/289193757" {
  meta start_date "1961"
  meta address "Mikonkatu 8, Helsinki"

  part aika_upper "Aikatalo Upper Levels 2–10" polygon (16.6, -209.2) (13.6, -165.8) (77.4, -162.4) (79.8, -205.9) base 4.4m height 28.6m material plaster color "#d9d4cb"
}

floor aika_f1 "Aikatalo · Ground Arcade" building aikatalo elevation 0m height 4.4m code "1" {
  wall ak_e0 (16.6, -209.2) (13.6, -165.8) thickness 0.45m height 4.25m material stone color "#7e7b76"
  wall ak_e1 (13.6, -165.8) (77.4, -162.4) thickness 0.45m height 4.25m material stone color "#7e7b76"
  wall ak_e2 (77.4, -162.4) (79.8, -205.9) thickness 0.45m height 4.25m material stone color "#7e7b76"
  wall ak_e3 (79.8, -205.9) (16.6, -209.2) thickness 0.45m height 4.25m material stone color "#7e7b76"
  room aika_f1_hall "Aikatalo Arcade" polygon (16.6, -209.2) (13.6, -165.8) (77.4, -162.4) (79.8, -205.9) material terrazzo color "#e0ddd6" independent
  windows "Aikatalo storefront" on ak_e1 bay 5.2m width 3.4m height 3.2m color "#35393d"
  windows "Aikatalo storefront" on ak_e2 bay 5.2m width 3.4m height 3.2m color "#35393d"
}

roof on aikatalo floor aika_f1 color "#98a0a7" {
  deck polygon (16.6, -209.2) (13.6, -165.8) (77.4, -162.4) (79.8, -205.9) eave 33.0m material zinc color "#98a0a7"
}

# =====================================================================
# 18. MIKONKATU 17 · FENNIA NORTH WING (way/135980460)
#     Completes the east frontage of Rautatientori north of Fennia Palace
# =====================================================================
building mikonkatu17 "Mikonkatu 17 · Fennia North" exterior plaster source "osm:way/135980460" {
  meta address "Mikonkatu 17, Helsinki"

  part m17_upper "Mikonkatu 17 Upper Levels 2–5" polygon (121.6, 65.5) (122.1, 58.9) (86.7, 57.0) (85.1, 86.2) (120.6, 88.0) (121.4, 73.8) (105.7, 73.5) (104.0, 68.0) (104.3, 64.3) base 4.2m height 14.2m material plaster color "#e2d6be"
}

floor m17_f1 "Mikonkatu 17 · Ground" building mikonkatu17 elevation 0m height 4.2m code "1" {
  wall m17_e0 (121.6, 65.5) (122.1, 58.9) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e1 (122.1, 58.9) (86.7, 57.0) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e2 (86.7, 57.0) (85.1, 86.2) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e3 (85.1, 86.2) (120.6, 88.0) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e4 (120.6, 88.0) (121.4, 73.8) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e5 (121.4, 73.8) (105.7, 73.5) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e6 (105.7, 73.5) (104.0, 68.0) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e7 (104.0, 68.0) (104.3, 64.3) thickness 0.45m height 4.05m material stone color "#857e75"
  wall m17_e8 (104.3, 64.3) (121.6, 65.5) thickness 0.45m height 4.05m material stone color "#857e75"
  room m17_f1_hall "Mikonkatu 17 Hall" polygon (121.6, 65.5) (122.1, 58.9) (86.7, 57.0) (85.1, 86.2) (120.6, 88.0) (121.4, 73.8) (105.7, 73.5) (104.0, 68.0) (104.3, 64.3) material oak color "#ccb593" independent
  windows "Mikonkatu 17 bay" on m17_e2 bay 4.8m width 2.4m height 3.0m color "#3b3a38"
}

roof on mikonkatu17 floor m17_f1 color "#687279" {
  section polygon (86.7, 57.0) (85.1, 86.2) (120.6, 88.0) (122.1, 58.9) ridge (95.0, 72.0) (112.0, 72.8) eave 18.4m peak 21.8m material zinc color "#687279"
}

# =====================================================================
# 19. MIKONKATU 18 (way/22328138)
#     5-storey historic block framing Rautatientori east of Kansallisteatteri
# =====================================================================
building mikonkatu18 "Mikonkatu 18" exterior plaster source "osm:way/22328138" {
  meta address "Mikonkatu 18, Helsinki"

  part m18_upper "Mikonkatu 18 Upper Levels 2–5" polygon (69.0, 130.7) (70.8, 100.5) (34.6, 98.5) (32.9, 128.5) (45.6, 129.3) (46.7, 111.5) (58.1, 112.2) (57.0, 130.0) base 4.0m height 13.8m material plaster color "#dbc49e"
}

floor m18_f1 "Mikonkatu 18 · Ground" building mikonkatu18 elevation 0m height 4.0m code "1" {
  wall m18_e0 (69.0, 130.7) (70.8, 100.5) thickness 0.45m height 3.85m material stone color "#857d74"
  wall m18_e1 (70.8, 100.5) (34.6, 98.5) thickness 0.45m height 3.85m material stone color "#857d74"
  wall m18_e2 (34.6, 98.5) (32.9, 128.5) thickness 0.45m height 3.85m material stone color "#857d74"
  wall m18_e3 (32.9, 128.5) (45.6, 129.3) thickness 0.45m height 3.85m material stone color "#857d74"
  wall m18_e4 (45.6, 129.3) (46.7, 111.5) thickness 0.45m height 3.85m material stone color "#857d74"
  wall m18_e5 (46.7, 111.5) (58.1, 112.2) thickness 0.45m height 3.85m material stone color "#857d74"
  wall m18_e6 (58.1, 112.2) (57.0, 130.0) thickness 0.45m height 3.85m material stone color "#857d74"
  wall m18_e7 (57.0, 130.0) (69.0, 130.7) thickness 0.45m height 3.85m material stone color "#857d74"
  room m18_f1_hall "Mikonkatu 18 Ground" polygon (69.0, 130.7) (70.8, 100.5) (34.6, 98.5) (32.9, 128.5) (45.6, 129.3) (46.7, 111.5) (58.1, 112.2) (57.0, 130.0) material oak color "#ccb593" independent
  windows "Mikonkatu 18 facade" on m18_e1 bay 4.8m width 2.0m height 2.8m color "#3b3a38"
}

roof on mikonkatu18 floor m18_f1 color "#735a4b" {
  deck polygon (69.0, 130.7) (70.8, 100.5) (34.6, 98.5) (32.9, 128.5) (45.6, 129.3) (46.7, 111.5) (58.1, 112.2) (57.0, 130.0) eave 17.8m material metal color "#735a4b"
}

# =====================================================================
# 20. MIKONKATU 23 (relation/1689594)
#     6-storey historic courtyard block NE of Rautatientori
# =====================================================================
building mikonkatu23 "Mikonkatu 23" exterior plaster source "osm:relation/1689594" {
  meta address "Mikonkatu 23, Helsinki"

  part m23_upper "Mikonkatu 23 Upper Levels 2–6" polygon (142.3, 104.5) (84.9, 101.1) (82.1, 162.6) (98.0, 163.5) (98.8, 153.3) (134.5, 155.5) (137.4, 134.9) (119.2, 134.1) (120.2, 118.1) (141.5, 119.4) base 4.2m height 17.4m material plaster color "#d9c2a3"
}

floor m23_f1 "Mikonkatu 23 · Ground" building mikonkatu23 elevation 0m height 4.2m code "1" {
  wall m23_e0 (142.3, 104.5) (84.9, 101.1) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e1 (84.9, 101.1) (82.1, 162.6) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e2 (82.1, 162.6) (98.0, 163.5) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e3 (98.0, 163.5) (98.8, 153.3) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e4 (98.8, 153.3) (134.5, 155.5) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e5 (134.5, 155.5) (137.4, 134.9) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e6 (137.4, 134.9) (119.2, 134.1) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e7 (119.2, 134.1) (120.2, 118.1) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e8 (120.2, 118.1) (141.5, 119.4) thickness 0.45m height 4.05m material stone color "#857d74"
  wall m23_e9 (141.5, 119.4) (142.3, 104.5) thickness 0.45m height 4.05m material stone color "#857d74"
  room m23_f1_hall "Mikonkatu 23 Commercial Hall" polygon (142.3, 104.5) (84.9, 101.1) (82.1, 162.6) (98.0, 163.5) (98.8, 153.3) (134.5, 155.5) (137.4, 134.9) (119.2, 134.1) (120.2, 118.1) (141.5, 119.4) material oak color "#ccb593" independent
  windows "Mikonkatu 23 storefront" on m23_e1 bay 5.2m width 2.6m height 3.0m color "#3b3a38"
}

roof on mikonkatu23 floor m23_f1 color "#6a7278" {
  deck polygon (142.3, 104.5) (84.9, 101.1) (82.1, 162.6) (98.0, 163.5) (98.8, 153.3) (134.5, 155.5) (137.4, 134.9) (119.2, 134.1) (120.2, 118.1) (141.5, 119.4) eave 21.6m material metal color "#6a7278"
}

# =====================================================================
# 21. MIKONKATU 13 (relation/1688821)
#     7-storey brick & plaster block framing Kaivokatu SE corner
# =====================================================================
building mikonkatu13 "Mikonkatu 13" exterior brick source "osm:relation/1688821" {
  meta address "Mikonkatu 13, Helsinki"

  part m13_upper "Mikonkatu 13 Upper Levels 2–7" polygon (159.9, -87.9) (94.8, -91.3) (93.5, -57.0) (153.0, -21.5) (157.3, -27.7) base 4.4m height 20.6m material brick color "#c79e82"
}

floor m13_f1 "Mikonkatu 13 · Ground" building mikonkatu13 elevation 0m height 4.4m code "1" {
  wall m13_e0 (159.9, -87.9) (94.8, -91.3) thickness 0.45m height 4.25m material stone color "#827a72"
  wall m13_e1 (94.8, -91.3) (93.5, -57.0) thickness 0.45m height 4.25m material stone color "#827a72"
  wall m13_e2 (93.5, -57.0) (153.0, -21.5) thickness 0.45m height 4.25m material stone color "#827a72"
  wall m13_e3 (153.0, -21.5) (157.3, -27.7) thickness 0.45m height 4.25m material stone color "#827a72"
  wall m13_e4 (157.3, -27.7) (159.9, -87.9) thickness 0.45m height 4.25m material stone color "#827a72"
  room m13_f1_hall "Mikonkatu 13 Arcade" polygon (159.9, -87.9) (94.8, -91.3) (93.5, -57.0) (153.0, -21.5) (157.3, -27.7) material terrazzo color "#e0ddd6" independent
  windows "Mikonkatu 13 storefront" on m13_e1 bay 5.0m width 2.8m height 3.2m color "#383a3c"
  windows "Mikonkatu 13 storefront" on m13_e2 bay 5.6m width 2.8m height 3.2m color "#383a3c"
}

roof on mikonkatu13 floor m13_f1 color "#848d94" {
  section polygon (159.9, -87.9) (94.8, -91.3) (93.5, -57.0) (153.0, -21.5) (157.3, -27.7) ridge (106.0, -72.0) (148.0, -54.0) eave 25.0m peak 28.4m material zinc color "#848d94"
}

# =====================================================================
# SHARED URBAN SQUARE — RAUTATIENTORI (RAILWAY SQUARE PLAZA)
# =====================================================================
site {
  room rautatientori_square "Rautatientori · Railway Square" polygon (-64.0, -20.0) (-64.0, 76.0) (72.0, 76.0) (72.0, -20.0) kind parcel material paving color "#d5cfc4" independent

  # Four-sided illuminated clock faces on Helsinki Central Station's 48.5 m Clock Tower
  fixture clock st_clock_e "Station Clock East" at (-75.5, -19.2) size 3.0m x 0.45m height 3.0m base 37.8m rotation 90 color "#f8f4ea"
  fixture clock st_clock_s "Station Clock South" at (-79.8, -23.4) size 3.0m x 0.45m height 3.0m base 37.8m rotation 0 color "#f8f4ea"
  fixture clock st_clock_w "Station Clock West" at (-83.7, -19.4) size 3.0m x 0.45m height 3.0m base 37.8m rotation -90 color "#f8f4ea"
  fixture clock st_clock_n "Station Clock North" at (-79.4, -15.2) size 3.0m x 0.45m height 3.0m base 37.8m rotation 180 color "#f8f4ea"

  # Emil Wikström's iconic 4 Lantern Bearers (Lyhdynkantajat) flanking Helsinki Central Station's Kaivokatu Arch
  fixture column lyhty_w1 "Lantern Bearer Pier W1" at (-136.5, -53.2) size 1.15m x 1.15m height 6.4m color "#c39985"
  fixture column lyhty_w2 "Lantern Bearer Pier W2" at (-133.5, -53.2) size 1.15m x 1.15m height 6.4m color "#c39985"
  fixture column lyhty_e1 "Lantern Bearer Pier E1" at (-122.5, -53.2) size 1.15m x 1.15m height 6.4m color "#c39985"
  fixture column lyhty_e2 "Lantern Bearer Pier E2" at (-119.5, -53.2) size 1.15m x 1.15m height 6.4m color "#c39985"
  fixture lamp lyhty_lamp_w1 "Lantern Globe W1" at (-136.5, -54.0) size 0.75m x 0.75m height 4.8m
  fixture lamp lyhty_lamp_w2 "Lantern Globe W2" at (-133.5, -54.0) size 0.75m x 0.75m height 4.8m
  fixture lamp lyhty_lamp_e1 "Lantern Globe E1" at (-122.5, -54.0) size 0.75m x 0.75m height 4.8m
  fixture lamp lyhty_lamp_e2 "Lantern Globe E2" at (-119.5, -54.0) size 0.75m x 0.75m height 4.8m
  fixture sign st_sign "RAUTATIEASEMA" at (-128.0, -53.0) size 9.2m x 0.25m height 0.95m base 6.8m rotation 0 color "#f6f2e8"

  # Architectural entrance canopies & signage framing Rautatientori
  fixture canopy at_canopy "Ateneum Portico Canopy" at (13.7, -102.6) size 9.0m x 3.2m height 0.42m base 4.7m rotation 182 color "#33302c"
  fixture sign at_sign "ATENEUM" at (13.7, -101.2) size 6.2m x 0.22m height 0.85m base 5.2m rotation 182 color "#f6f2e8"
  fixture canopy fen_canopy "Fennia Entrance Canopy" at (85.8, 37.5) size 6.8m x 2.6m height 0.38m base 3.7m rotation 93 color "#2f2c28"
  fixture sign fen_sign "FENNIA" at (84.6, 37.5) size 4.8m x 0.2m height 0.72m base 4.15m rotation 93 color "#f6f2e8"

  # Mature Helsinki linden & elm promenades, streetlamps, granite benches & Aleksis Kivi memorial
  fixture tree sq_tree_1 "Square Elm" at (-48.0, 68.0) size 7.5m x 7.5m height 12.5m
  fixture tree sq_tree_2 "Square Elm" at (-30.0, 72.0) size 7.2m x 7.2m height 12.0m
  fixture tree sq_tree_3 "Square Elm" at (-14.0, 74.0) size 6.8m x 6.8m height 11.5m
  fixture tree sq_tree_4 "Square Elm" at (24.0, 74.0) size 7.0m x 7.0m height 11.8m
  fixture tree sq_tree_5 "Square Elm" at (40.0, 72.0) size 7.4m x 7.4m height 12.2m
  fixture tree sq_tree_6 "Square Elm" at (56.0, 66.0) size 7.0m x 7.0m height 11.5m
  fixture tree sq_tree_7 "West Promenade Linden" at (-58.0, 44.0) size 6.5m x 6.5m height 11.0m
  fixture tree sq_tree_8 "West Promenade Linden" at (-58.0, 12.0) size 6.5m x 6.5m height 11.0m
  fixture tree sq_tree_9 "East Promenade Linden" at (64.0, 42.0) size 6.5m x 6.5m height 11.0m
  fixture tree sq_tree_10 "East Promenade Linden" at (64.0, 10.0) size 6.5m x 6.5m height 11.0m
  fixture tree sq_tree_11 "Kaivokatu Linden" at (-48.0, -72.0) size 7.0m x 7.0m height 11.2m
  fixture tree sq_tree_12 "Kaivokatu Linden" at (62.0, -78.0) size 7.2m x 7.2m height 11.8m
  fixture tree sq_tree_13 "Elielinaukio Birch" at (-208.0, 48.0) size 6.4m x 6.4m height 10.8m
  fixture tree sq_tree_14 "Elielinaukio Birch" at (-208.0, 72.0) size 6.8m x 6.8m height 11.2m
  fixture lamp sq_lamp_1 "Square Lamp" at (-50.0, 26.0) size 0.6m x 0.6m height 5.4m
  fixture lamp sq_lamp_2 "Square Lamp" at (-50.0, -4.0) size 0.6m x 0.6m height 5.4m
  fixture lamp sq_lamp_3 "Square Lamp" at (56.0, 26.0) size 0.6m x 0.6m height 5.4m
  fixture lamp sq_lamp_4 "Square Lamp" at (56.0, -4.0) size 0.6m x 0.6m height 5.4m
  fixture lamp sq_lamp_5 "Square Lamp" at (-12.0, 56.0) size 0.6m x 0.6m height 5.4m
  fixture lamp sq_lamp_6 "Square Lamp" at (20.0, 56.0) size 0.6m x 0.6m height 5.4m
  fixture lamp sq_lamp_7 "Kaivokatu Lamp" at (14.0, -86.0) size 0.6m x 0.6m height 5.4m
  fixture lamp sq_lamp_8 "Kaivokatu Lamp" at (-96.0, -72.0) size 0.6m x 0.6m height 5.4m
  fixture sofa sq_bench_1 "Plaza Bench" at (-24.0, 52.0) size 3.2m x 0.9m height 0.8m color "#6e5642"
  fixture sofa sq_bench_2 "Plaza Bench" at (32.0, 52.0) size 3.2m x 0.9m height 0.8m color "#6e5642"
  fixture column kivi_base "Aleksis Kivi Memorial Terrace" at (4.5, 74.5) size 4.4m x 4.4m height 0.85m color "#7e766e"
  fixture column kivi_plinth "Aleksis Kivi Memorial Plinth" at (4.5, 74.5) size 2.2m x 2.2m height 3.8m color "#5f5851"
}

# Connect Rautatientori urban square to surrounding landmark buildings
portal rautatientori_square <-> st_f1_hall via st_main_arch attests confirmed
portal rautatientori_square <-> st_f1_hall via st_east_arch attests confirmed
portal rautatientori_square <-> ste_f1_hall via ste_main_entry attests confirmed
portal rautatientori_square <-> th_f1_hall via th_main_arch attests confirmed
portal rautatientori_square <-> at_f1_hall via at_main_entry attests confirmed
portal rautatientori_square <-> fen_f1_hall via fen_revolving attests confirmed
portal rautatientori_square <-> mik_f1_hall via mik_entry attests confirmed
portal rautatientori_square <-> cc_f1_hall via cc_main_entry attests confirmed
portal rautatientori_square <-> kv_f1_hall via kv_entry attests confirmed
portal rautatientori_square <-> vlt_f1_hall via vlt_entry attests confirmed
portal rautatientori_square <-> post_f1_hall via post_entry attests confirmed
`;

export function createCentralHelsinkiDsl(): ProjectDocument {
  const result = compileDsl(CENTRAL_HELSINKI_DSL, { projectId: CENTRAL_HELSINKI_ID });
  if (!result.ok) {
    const first = result.diagnostics.find(d => d.severity === 'error');
    throw new Error(`Central Helsinki DSL failed to compile: ${first?.message ?? 'unknown error'}`);
  }
  return result.project;
}
