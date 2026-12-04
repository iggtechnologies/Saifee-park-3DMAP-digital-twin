# Technical Reconstruction Report — Saifee Park & Surroundings (Anjuman-e-Ezzi, Marol, Map 1)

**Sources analysed (only):** `ColonyMAP.pdf` (schematic zone map, scale bar "50 m") and `street_view.png` (single cropped street-level image).

**Conventions used in this report**
- **[OBS]** = directly observed on the supplied files.
- **[EST]** = estimate/inference; must be verified.
- Positions use a **normalized map-sheet frame**: origin (0,0) at top-left of the map frame, X → right (east on map, per compass rose), Y ↓ down (south). Range 0–1. These are *approximate eyeball values on the schematic*, not survey data.
- Compass rose on the map shows N at top; the map is therefore treated as north-up [OBS].

---

## 1. Area overview

| Item | Detail |
|---|---|
| Title [OBS] | "ANJUMAN E EZZI – MAROL – MAP 1 (SAIFEE PARK & SURROUNDINGS)" |
| Type [OBS] | Colour-coded schematic/administrative zone map, not a survey or cadastral drawing |
| Scale bar [OBS] | "Scale: 50 m" bar present at bottom-right, but its drawn length is small and the map is visibly distorted/stylised → scale is unreliable |
| Orientation [OBS] | Compass rose bottom-right (N up, E right) |
| Locality [OBS] | Marol (text: "Towards Marol Pipeline Road", "Towards Marol Maroshi Road") |
| Dominant theme [OBS] | A set of residential/community building clusters grouped into **six colour-coded zones**, arranged around Saifee Park, Saifee Masjid and Al Jamea tus Saifiyah |

**Zones (legend by colour/label) [OBS]**

| Zone | Colour | Rough location on sheet |
|---|---|---|
| EZZI | Pink | Large area, east/right half (≈ x 0.53–0.95, y 0.07–0.92) |
| JAMALI | Grey | Centre, between Zainee/Fatemi and Ezzi |
| FATEMI | Orange/yellow | Centre-bottom, along Saifee Masjid road |
| ZAINEE | Light blue | Centre-left, along road to Marol Pipeline Road |
| BURHANI | Purple | Top-left |
| SAIFEE | Periwinkle/blue-lilac | Bottom-left |
| BADRI | Green | Far bottom-left |

(That is seven labelled zones, not six.)

**Inset image [OBS]:** A rendered/photographic image of a large multi-block building complex labelled **"AL JAMEA TUS SAIFIYAH"** is placed on the top-left/centre of the sheet. This is a pasted image, **not a map footprint** — it must not be used for footprint geometry.

---

## 2. Road network and intersections

All roads are drawn as **thick orange lines** [OBS]. Names exist only for some segments; many are unnamed.

### 2.1 Named / labelled roads and directional exits [OBS]

| Road / label | Where it appears | Notes |
|---|---|---|
| **Hasanat High School** (road label) | Diagonal road rising from centre-left (near Zainee/Old Jamali) to upper right (towards Ezzi zone top) | Label is along the road; text suggests a school nearby but **no school building footprint is drawn** |
| **Shiv Sena Gali** | Short road between Safavi (above) and Tashyeed (below), running roughly W–E | Joins central N–S road and Ezzi |
| **Shiv Sena X Lane** | Short diagonal lane rising N from Shiv Sena Gali junction toward Hasanat High School road | Label rotated along lane |
| **Al Duvairat** (text on Fatemi strip) | Along the road leading to Saifee Park Gate | Appears as part of Fatemi building strip text; ambiguity whether it's a building name or road name (see §3) |
| **Pipeline-side road** | Orange road at left-centre going to "Towards Marol Pipeline Road" | Arrow at lower-left of Zainee |
| **Towards Shivaji Nagar** | Arrow at top (≈ x 0.37, y 0.14) | Exit from the Burhani/Jamea corner |
| **Towards Marol Maroshi Road** | Arrow at top-right (≈ x 0.93, y 0.14) | Exit from NE corner of Ezzi loop |
| **Towards Jalaram** | Arrow at bottom-right (≈ x 0.83, y 0.90) | Exit at SE end |
| **Towards St. John** | Arrow at bottom (≈ x 0.50, y 0.90) | Exit at bottom-centre-left |
| **Towards Marol Pipeline Road** | Arrow at left (≈ x 0.19, y 0.53) | Exit at west |

### 2.2 Road geometry (schematic) [OBS]

1. **Ezzi outer ring road:** a closed-ish loop forming the boundary of the pink Ezzi zone — starts at NE exit (Towards Marol Maroshi Road), runs down the east edge, along the bottom (Gurunanak side, towards Jalaram), curves to the SW (towards St. John), and runs up the west side (the central N–S spine) to the north.
2. **Central N–S spine road:** runs from Hasanat High School road (north) down past Shiv Sena Gali, along the west edge of Jamali/Ezzi, to Saifee Park Gate area, then SW toward St. John.
3. **Diagonal arterial (Hasanat High School road):** runs from Zainee/Old Jamali area NE to the top of Ezzi, then curves to the NE exit. It also connects NW to the Burhani/Jamea corner ("Towards Shivaji Nagar").
4. **Saifee Masjid road:** runs from the Saifee Park Gate (right) toward the SW through Fatemi (Ghurfat, Maskan, Shikkat, Al Duvairat) and onward to Saifee/Badri zones, ending near "Burj Burhan".
5. **Southwest branch:** a road from the Fatemi/Saifee road junction running SW along the Saifee zone (Al Taheri, Mohammedi) and Badri zone.
6. **Saifee Park Gate loop:** a small teardrop/loop road at the park gate, enclosing a small area within the Ezzi pink zone (see §7).
7. **Burhani-side road:** a road along the purple zone, from the diagonal arterial NW then N to the "Towards Shivaji Nagar" arrow.
8. **Inner Ezzi bazaar roads:** two bazaar labels ("Bazaar Area 1", "Bazaar Area 2") sit in the pink zone, but **no individual internal streets are drawn** inside the pink region.

### 2.3 Key intersections (normalized, approximate) [EST on OBS geometry]

| ID | Intersection | Approx (x, y) | Evidence |
|---|---|---|---|
| I1 | Hasanat High School road × central N–S spine (north end, near Safavi/Old Jamali) | (0.48, 0.33) | Roads meet at grey zone top-left |
| I2 | Shiv Sena Gali × Shiv Sena X Lane × central spine (upper) | (0.60, 0.38) | Three short lines meet |
| I3 | Shiv Sena Gali × central spine | (0.55, 0.42) | Gali meets spine |
| I4 | Central spine × Saifee Masjid road (Saifee Park Gate) | (0.55, 0.72) | Arrow labelled "SAIFEE PARK GATE" |
| I5 | Ezzi ring road / NE junction with Marol Maroshi exit | (0.89, 0.14) | Arrow |
| I6 | Bottom-left junction (towards St. John) | (0.50, 0.88) | Arrow |
| I7 | Bottom-right junction (towards Jalaram) | (0.83, 0.90) | Arrow |
| I8 | Burhani corner × arterial | (0.39, 0.34) | Road turns NW toward Shivaji Nagar |
| I9 | Zainee-side junction (towards Pipeline Road) | (0.20, 0.52) | Arrow |
| I10 | Saifee Masjid road × SW branch road (near Mohammedi/Al Taheri) | (0.28, 0.69) | Orange roads meet |

**Limitation:** Number of lanes, road widths, medians, junction radii and one-way status are **not shown**. Road line thickness is a graphic style, not a width.

---

## 3. Complete building and landmark inventory

Each entry: visible name, zone, approximate position (normalized), map evidence, footprint description, confidence.

Confidence key: **High** = clearly labelled + footprint visible; **Medium** = label visible, footprint partially clear; **Low** = label ambiguous or footprint inferred.

### 3.1 BURHANI zone (purple, top-left)

| # | Name [OBS] | Position (x, y) | Map evidence | Footprint description | Confidence |
|---|---|---|---|---|---|
| B1 | Maimoon | (0.31, 0.21) | Text at upper end of purple strip | Slightly darker rectangle, angled with strip | Medium |
| B2 | Gabajiwala | (0.28, 0.25) | Text on purple strip | Darker rectangular block, angled | Medium |
| B3 | New Taheri | (0.23, 0.27) | Text on strip | Darker block, angled | Medium |
| B4 | New Jamali | (0.20, 0.31) | Text on strip | Darker block at left end | Medium |
| B5 | Hatimi | (0.26, 0.37) | Text on lower purple strip | Darker block | Medium |
| B6 | Burhani | (0.30, 0.38) | Text on lower strip | Darker block | Medium |
| B7 | Mufaddal | (0.35, 0.39) | Text | Darker block | Medium |
| B8 | Nafees | (0.39, 0.41) | Text, near arterial | Darker block | Medium |

The purple zone is a **rotated parallelogram**; the footprints are faint darker shapes at an angle consistent with the zone.

### 3.2 ZAINEE zone (light blue, left-centre)

| # | Name | Position | Evidence | Footprint | Confidence |
|---|---|---|---|---|---|
| Z1 | Qutbi | (0.28, 0.40) | Text at top of blue zone | Small darker block | Medium |
| Z2 | Shamik | (0.33, 0.46) | Text | Darker block | Medium |
| Z3 | Al Burhan | (0.38, 0.45) | Text | Darker block, larger | Medium |
| Z4 | Zainee | (0.25, 0.52) | Text, bottom-left of zone, rotated | Largest darker block in zone | Medium |

### 3.3 JAMALI zone (grey, centre)

| # | Name | Position | Evidence | Footprint | Confidence |
|---|---|---|---|---|---|
| J1 | Old Jamali | (0.42, 0.39) | Text | Darker rectangle | Medium |
| J2 | Fatema | (0.43, 0.47) | Text | Darker block | Medium |
| J3 | Rafea | (0.48, 0.48) | Text | Darker block | Medium |
| J4 | Safavi | (0.55, 0.34) | Text, upper right grey block | Darker rectangle in a sub-block bounded by roads | Medium |
| J5 | Tashyeed | (0.58, 0.46) | Text, lower right grey block | Darker rectangle in a sub-block | Medium |

Grey zone is subdivided: a left cluster (Old Jamali, Fatema, Rafea) and a right pair of sub-blocks separated by Shiv Sena Gali (Safavi above, Tashyeed below).

### 3.4 FATEMI zone (orange/yellow, centre-bottom)

| # | Name | Position | Evidence | Footprint | Confidence |
|---|---|---|---|---|---|
| F1 | Mubarak | (0.51, 0.59) | Text, in upper block above Saifee Masjid road | Yellow region (no distinct darker footprint) | Medium |
| F2 | Ghurfat | (0.31, 0.64) | Text on yellow strip | Elongated strip segment | Low–Medium |
| F3 | Maskan | (0.38, 0.65) | Text | Strip segment | Low–Medium |
| F4 | Shikkat | (0.45, 0.67) | Text | Strip segment | Low–Medium |
| F5 | Al Duvairat | (0.51, 0.67) | Text at east end of strip, near gate | Strip segment; could be a building or street name | Low |

### 3.5 SAIFEE zone (periwinkle, bottom-left)

| # | Name | Position | Evidence | Footprint | Confidence |
|---|---|---|---|---|---|
| S1 | Yamani | (0.23, 0.60) | Text, rotated | Darker block in upper part of zone | Medium |
| S2 | Mohammedi | (0.28, 0.69) | Text, rotated | Darker block | Medium |
| S3 | Al Taheri | (0.23, 0.76) | Text, rotated | Darker block | Medium |

### 3.6 BADRI zone (green, far bottom-left)

| # | Name | Position | Evidence | Footprint | Confidence |
|---|---|---|---|---|---|
| Bd1 | Fakhri | (0.12, 0.67) | Text, rotated | Darker block | Medium |
| Bd2 | Saifee | (0.10, 0.74) | Text, rotated | Darker block | Medium |
| Bd3 | Burj Burhan | (0.17, 0.80) | Text near bottom tip of green zone | Darker block at tip | Medium |

### 3.7 EZZI zone (pink, east) — landmarks rather than buildings

| # | Name [OBS] | Position | Evidence | Footprint | Confidence |
|---|---|---|---|---|---|
| E1 | S.P. Tutorail (sic) | (0.72, 0.28) | Rotated text near NW of Ezzi | **No footprint drawn**; text only | Low |
| E2 | Bhd. Frankie Video | (0.80, 0.20) | Rotated text | Text only (a faint lighter square exists near (0.85, 0.20) but linkage is uncertain) | Low |
| E3 | Opp. Frankie Video | (0.88, 0.18) | Rotated text | Text only; faint lighter square near (0.88, 0.26) | Low |
| E4 | Decent Tailor | (0.67, 0.43) | Text | Text only | Low |
| E5 | Kohinoor Bakery | (0.78, 0.43) | Text | Text only | Low |
| E6 | Opp. Al Muffadal | (0.67, 0.53) | Text | Text only; "Al Muffadal" itself is not drawn as a building here | Low |
| E7 | Bazaar Area 1 | (0.68, 0.70) | Rotated text | Open zone label (area, not building) | Medium (as label) |
| E8 | Bazaar Area 2 | (0.75, 0.75) | Rotated text | Open zone label | Medium (as label) |
| E9 | Gurunanak | (0.76, 0.86) | Text at bottom | Text only; likely a landmark (name suggests a religious/community site, **not confirmed by map**) | Low |

Several small lighter-pink squares are scattered in Ezzi (approx. (0.76, 0.19), (0.85, 0.25), (0.80, 0.58), (0.88, 0.67), (0.69, 0.77), (0.62, 0.64)) [OBS]. They are **unlabelled**; likely stylised building/plot markers but not confirmed.

### 3.8 Other landmarks and structures

| # | Name | Position | Evidence | Footprint | Confidence |
|---|---|---|---|---|---|
| L1 | Al Jamea tus Saifiyah | (0.34, 0.23) | Text + pasted rendered image of multi-block complex | Image only; **map footprint not drawn** | Medium (identity), Low (footprint) |
| L2 | Hasanat High School | (0.50, 0.30) | Road-aligned text | **No building drawn** | Low |
| L3 | Saifee Masjid | (0.43, 0.59) | Green label + domed/minaret image above Fatemi strip | Pasted image, not footprint | Medium |
| L4 | Saifee Park Gate | (0.56, 0.73) | Red label + arrow | Point marker at junction | High (as point) |
| L5 | Decent Tailor / Kohinoor Bakery / S.P. Tutorail / Frankie Video | see Ezzi | Commercial text labels | Text only | Low |

---

## 4. Mosque and important structures

### 4.1 Saifee Masjid [OBS]
- A green label "SAIFEE MASJID" sits on the **north side of the Saifee Masjid road** (Fatemi strip), between the Zainee/Jamali clusters (north-west) and Mubarak (east).
- Above the label is a pasted **image of a masjid**, showing a domed/arched structure with at least one minaret-like element visible. The image is a thumbnail illustration; it is cropped, low-resolution and **cannot be used for facade reconstruction**.
- The masjid sits in the gap between the grey (Jamali) and orange/blue zones, approximately (0.43, 0.59) normalized.
- **No site boundary, courtyard, ablution area or footprint is drawn.**

### 4.2 Al Jamea tus Saifiyah [OBS]
- Pasted rendered image of a large educational campus: multiple mid/high-rise blocks, a round/domed element near the lower centre, greenery and sports/courtyard space.
- Located top-left/centre of sheet, overlapping the blank space between Burhani (purple) and the arterial.
- Image is **perspective/aerial and not a plan**; it must not be used to infer footprint or number of storeys.
- The map's schematic position beside the arterial is the only location evidence.

### 4.3 Saifee Park [OBS]
- Named in title and "Saifee Park Gate" marker only.
- **No park boundary, trees, paths or play areas are drawn.** The only physical cue is the teardrop-shaped loop road next to the gate.

### 4.4 Other important structures
- **Hasanat High School:** road label only.
- **Gurunanak:** label at bottom of Ezzi; nature of structure unknown.
- **Burj Burhan:** label at the tip of Badri; may be a tower or building (name suggests, not proven).

---

## 5. Relative position of every identified landmark

Directions are on the north-up map sheet. Reference anchor: **Saifee Park Gate (0.56, 0.73)**.

### 5.1 Relative to Saifee Park Gate
| Landmark | Direction / relation |
|---|---|
| Saifee Masjid | NW, immediately beyond the gate along the road (≈ 0.13 sheet-units west, 0.14 north) |
| Mubarak | N / NNW, directly above the gate, across the road |
| Al Duvairat | W, adjacent along the Saifee Masjid road |
| Shikkat, Maskan, Ghurfat | Progressively further W/SW along the same road |
| Bazaar Area 1 | E/SE, just outside the teardrop loop |
| Bazaar Area 2 | SE |
| Gurunanak | SE (far, near bottom edge) |
| Tashyeed | N/NE |
| Rafea, Fatema | NW |
| Opp. Al Muffadal | NE |

### 5.2 Zone-to-zone adjacency [OBS]
- **Burhani** (top-left) ↔ adjoins **Zainee** along the arterial; Al Jamea image sits to its east/north-east.
- **Zainee** ↔ adjoins **Jamali** to the east (Old Jamali, Fatema, Rafea) and **Saifee/Yamani** to the south-west.
- **Jamali** ↔ adjoins **Ezzi** to the east across the central spine, **Fatemi** to the south.
- **Fatemi** ↔ strip along Saifee Masjid road; adjoins **Saifee** zone (Mohammedi) to the SW.
- **Saifee** ↔ adjoins **Badri** to the SW; Badri is at the far bottom-left.
- **Ezzi** ↔ occupies the whole east side, framed by the ring road.

### 5.3 Ordering along key axes
- **West→East along the Saifee Masjid road:** Burj Burhan (tip) → Al Taheri / Mohammedi → Ghurfat → Maskan → Shikkat → Al Duvairat → Saifee Park Gate.
- **North→South along the central spine:** Hasanat High School road junction → Safavi (E side) / Old Jamali (W side) → Shiv Sena Gali junction → Tashyeed / Rafea → Mubarak → Saifee Park Gate → towards St. John.
- **North→South in Ezzi (east):** Marol Maroshi exit → S.P. Tutorail → Frankie Video (behind/opp.) → Decent Tailor / Kohinoor Bakery → Opp. Al Muffadal → Bazaar Area 1 → Bazaar Area 2 → Gurunanak → Jalaram exit.

---

## 6. Footprints and dimensions

### 6.1 What is observed
- Building footprints in coloured zones are **stylised darker rectangles/parallelograms** aligned with each zone's local orientation (purple and blue/periwinkle/green zones are rotated roughly 30–45° from the sheet axes).
- Ezzi has **no drawn footprints**, only text labels and a few faint lighter squares.
- Fatemi buildings appear as a **continuous elongated strip** broken only by text; individual building boundaries are not discernible.
- Roads are line strokes only; **no road widths, kerbs or footpaths** are drawn.

### 6.2 Dimensions
**No real-world dimensions can be derived.** Reasons:
1. The scale bar ("50 m") is graphical and the map is clearly distorted (non-uniform scaling, rotated zones, stylised bubbles).
2. The map is schematic, with no dimensioning, grid, north-referenced survey marks or coordinates.
3. No building heights or storeys are given anywhere.

### 6.3 What may be recorded for modelling (relative only)
| Item | Value | Status |
|---|---|---|
| Sheet aspect ratio | ≈ 1233 × 951 px page (≈ 1.30 : 1) as rendered | [OBS] (from rendering) |
| Footprint positions | normalized sheet coordinates (see §3) | [EST] |
| Footprint sizes | relative to sheet only, e.g., "Zainee block ≈ largest in blue zone" | [EST] qualitative |
| Heights | **Unknown** | — |

A *provisional* use of the 50 m scale bar is acceptable **only as a placeholder** in Blender and must be flagged as unverified.

---

## 7. Parking, open areas and walkways

| Feature | Evidence | Status |
|---|---|---|
| Saifee Park Gate loop | Teardrop-shaped road loop beside the gate, enclosing a small pink pocket | [OBS] geometry; function unknown (could be turn-around, drop-off, parking or open space) |
| Bazaar Area 1 / 2 | Labels in large pink area, no streets/stalls drawn | [OBS] label; likely open commercial/market areas [EST] |
| Open pink areas in Ezzi | Large unfilled pink regions between lighter squares | [OBS]; unclear whether open ground, buildings or plots |
| Area near Al Jamea image | White/blank space between purple zone and arterial | [OBS] blank; unknown use |
| Parking | **None marked** | Not observed |
| Walkways/footpaths | **None marked** | Not observed |
| Park (green space) | **None drawn** despite the name "Saifee Park" | Not observed |

---

## 8. Blender reconstruction plan

Goal: a **schematic, clearly-labelled blockout**, not a faithful replica. Heights and facades remain placeholders until data arrive (see §9).

### 8.1 Project setup
1. Units: Metric, scene scale 1.0. Create collections: `00_Reference`, `01_Roads`, `02_Zones`, `03_Buildings`, `04_Landmarks`, `05_OpenAreas`, `06_Labels`, `99_Placeholders`.
2. Import `ColonyMAP.pdf` page as an image (render to PNG at ≥ 4000 px wide). Add it as a **Reference Image / textured plane** on the XY plane, **north = +Y**. Lock it.
3. Add a custom property `scale_status = "UNVERIFIED"` on the reference plane; resize the plane so the "50 m" bar equals 50 BU *only as a provisional step*. Keep a second copy at neutral scale for easy re-calibration.
4. Set up a second reference empty for `street_view.png`, not placed in the world until its location is verified.

### 8.2 Roads
1. Trace each orange road centreline with **Bezier curves** (one curve per road segment; name them using the labels, e.g., `road_ShivSenaGali`, `road_SaifeeMasjid`, `road_EzziRing_E`).
2. Mark intersections I1–I10 (§2.3) with empties named `INT_xx`.
3. Convert curves to meshes via a **placeholder width** (e.g., a Geometry Nodes "Curve to Mesh" with a profile width exposed as a single global variable `ROAD_W`). Use 1 neutral value for all roads until widths are surveyed.
4. Add exit-direction empties (arrows) for the five "Towards …" markers.
5. Keep roads at Z = 0; add `ROAD_Z_OFFSET` as a tweakable value for later kerb/footpath work.

### 8.3 Zones
1. Trace each colour zone as a flat polygon (planes, Z = −0.01 so they sit under roads), name `zone_Ezzi`, `zone_Jamali`, etc., and assign one material per zone matching the map colour.
2. These double as selection masks and a visual legend.

### 8.4 Buildings (blockout)
1. For every named building in §3.1–3.6, trace the darker footprint on the reference and extrude it to a **uniform placeholder height** (e.g., 1 unit, custom property `height_status = "PLACEHOLDER"`).
2. Naming: `bldg_<Zone>_<Name>` (e.g., `bldg_Jamali_Tashyeed`).
3. Custom properties per object: `zone`, `name_on_map`, `confidence`, `footprint_source` (`traced` / `inferred_from_zone`).
4. For Fatemi (strip) and Ezzi (no footprints), create **zone-level proxy volumes** and mark `footprint_source = "inferred"`. Do **not** subdivide into individual buildings without further data.
5. Use a distinct colour/vertex group for low-confidence objects so uncertainty is visible in the viewport.

### 8.5 Landmarks
1. **Saifee Masjid:** a single clearly-labelled placeholder block at the label position, plus an empty marking the intended minaret location; no domes, arches or detailing.
2. **Al Jamea tus Saifiyah:** a placeholder block group (single massing volume) at the label location; tag `footprint_status = "UNKNOWN"`.
3. **Saifee Park Gate:** an empty + small gate-marker mesh at the junction.
4. Ezzi commercial labels (Frankie Video, Kohinoor Bakery, Decent Tailor, S.P. Tutorail, Gurunanak, Hasanat High School, Burj Burhan): **point empties with text objects only**, not volumes, until addresses/footprints are known.

### 8.6 Open areas
- Create flat planes for `Bazaar Area 1/2` and the gate-loop pocket, material "OpenArea_Unverified". No parking, trees or footpaths until data exist.

### 8.7 Labels and QA
1. Add text objects on a dedicated collection, face-camera optional, using exact map spellings (including "Tutorail" flagged as a likely typo).
2. Create a **Top orthographic QA camera** and overlay the reference at 50 % opacity to check traced geometry.
3. Add a `report_table` spreadsheet export (name, zone, normalized x/y, confidence) from custom properties via a small Python script.

### 8.8 Staged deliverables
| Stage | Output | Dependency |
|---|---|---|
| 1 | Roads + zones + labels | Reference image only |
| 2 | Blockout buildings at placeholder height | Stage 1 |
| 3 | Re-scaled/aligned model | Georeferencing / scale control (§9) |
| 4 | Real heights, footpaths, parking, facades | Survey/imagery data (§9) |

---

## 9. Additional data needed for accuracy

**Georeferencing and scale**
- Survey or cadastral plan, or at least 3–4 ground control points (known lat/long) to anchor the map. Also true north.
- A reliable measured scale (e.g., a measured distance between two named points).
- Satellite/orthophoto imagery (high-resolution) to correct schematic distortions.

**Geometry**
- Real road widths, footpath widths, kerb lines, junction radii, one-way directions.
- Building footprints (municipal GIS, OSM, or digitised from imagery), including exact Fatemi and Ezzi building divisions.
- Building heights/storeys, roof types, setbacks, podium/basement info.
- Saifee Masjid site plan (courtyard, minaret location, boundary); Al Jamea tus Saifiyah site plan.
- Saifee Park boundary, entrances, trees, paths, play/open spaces.

**Function and naming**
- Confirm whether "Al Duvairat", "Opp. Al Muffadal", "Gurunanak", "Burj Burhan" and "Hasanat High School" are buildings, roads or area labels.
- Confirm spelling ("S.P. Tutorail", "Frankie Video").
- Parking areas, loading zones and walkways.

**Visual material**
- Multi-angle street-level photographs per building, with camera location and direction, for facade modelling.
- For the street-view image: location, camera heading and capture date (see §10).

---

## 10. Uncertainties and limitations

### 10.1 Map-based
1. **Schematic, not survey:** distances, angles, and proportions are distorted; the printed 50 m scale bar cannot be trusted.
2. **Zone shapes ≠ building footprints:** coloured regions are administrative groupings; darker shapes within them are stylised.
3. **Text-only items:** many Ezzi labels (shops, tutorial, bakery, video shops) have no footprint, so their exact position and size are unknown.
4. **Ambiguous labels:** "Al Duvairat" (Fatemi strip), "Opp. Al Muffadal", "Gurunanak", "Burj Burhan", "Hasanat High School" could be roads, buildings or reference labels.
5. **Pasted images** (Al Jamea tus Saifiyah, Saifee Masjid) are illustrations, not drawings — no footprint, height or facade can be extracted.
6. **Roads:** no widths, lane counts, kerbs or footpaths; uniform orange line style.
7. **Normalized coordinates** in this report are visual estimates (±~0.02–0.03 of sheet width) and are for modelling convenience only.
8. **Possible text-recognition issues:** spelling is taken from the supplied text; typos (e.g., "Tutorail") are preserved as observed.

### 10.2 Street-view image (`street_view.png`)
**Observed:**
- A cropped, low-resolution image showing a **cream/light-coloured multi-storey building** with: a decorative crenellated/dentilled parapet along the roofline; at least two storeys; round-arched windows on the upper level (several narrow arched windows grouped), and large arched openings on the ground level (partially visible, lower left and lower right); a large tree in the left foreground and dense foliage at the right.
- Small watermark-like text (Google-style) on the upper right — suggesting a street-view-style capture, but provenance is not confirmed.

**Not determinable:**
- **Which building this is.** No signage, address, house number, or map-matching cue is visible, and the image has no location/heading metadata. It is **not** identified with any building in the map inventory (neither the mosque nor Al Jamea, nor any named block).
- Facade detail beyond the visible arches/parapet; materials; building height; number of bays; entrances.
- The image is cropped and partially occluded by trees, so overall proportions are unreliable.

**Use in Blender:** keep as a **reference-only** image under `00_Reference`; do not apply it to any specific building until a location/heading is verified.

### 10.3 Overall confidence
| Aspect | Confidence |
|---|---|
| Names and zones of buildings | High–Medium (text legible) |
| Relative adjacency / ordering | Medium–High |
| Normalized positions | Medium–Low |
| Footprint shapes | Low–Medium (stylised) |
| Dimensions/heights | **None available** |
| Street-view building identity | **Unknown** |

---

*End of report.*