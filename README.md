# Future17HDT — Offline Agroforestry Recommendation System (Horta da Terra)

> **Documentation & Methodology** The submitted framework PDF reflects an early-stage draft that described the software, please refer to this `README` and the live Cloudflare Pages deployment for our finalized production system.

## Core Features

* **Offline-First Architecture:** All species data, environmental baselines, and scoring rules ship in a static client bundle (`seed.json`),
* allowing full functionality in rural areas with intermittent or zero connectivity.
* **Location & Microclimate Selection:** Includes preloaded environmental baselines (temperature, rainfall, and ~5.5km resolution SoilGrids data)
*  for Pará and surrounding areas,
  with on-screen overrides when local plot conditions differ.
* **Transparent Rule-Based Compatibility Scoring:** Evaluates 35 native and commercial PANC (non-conventional edible plant) and support species against local environmental parameters, displaying a compatibility score and plain-language explanation for every recommendation.
* **Multi-Layer Agroforestry Guild Builder:** Supports 3-, 4-, and 5-layer (plus custom) guild configurations across ground, lower mid-layer, mid-layer, and canopy strata, applying companion-planting bonuses (e.g., companion bonus or soil healer bonus) and surfacing spacing or pathogen rotation warnings.
* **Offline Farm Records & File Export:** Lets users save built guilds, rate plots (1–5), log per-plant notes and harvest records in local browser storage, and export records as portable files to share with agronomists or technicians via WhatsApp or USB.
* **Bilingual Interface (`PT / EN`):** Supports switching between Brazilian Portuguese and English across the UI. *(Note: Underlying raw agronomic dataset fields are queued for full localization in a future update.)*

## Tech Stack & Data Sources

* **Frontend:** Svelte, TypeScript, Progressive Web App (Service Worker + local browser persistence)
* **Data & Bundling:** Static offline JSON (`seed.json`) compiled from normalized agronomic spreadsheets and regional environmental datasets
* **Primary Sources:**
  * agronomic literature (Embrapa, FAO Ecocrop, Plants For A Future)
  * SoilGrids (downsampled from native 250 m to ~5.5 km grid resolution for offline bundle efficiency) & NASA POWER (regional climate baselines) (`Backend/build_climate_soil_v2.ipynb`)
  * Embrapa Western Pará Homegarden Survey (5,323 regional records for contextual reference)

## How the Recommender System Works

The recommendation engine (`src/lib/recommender.ts`) uses a transparent, rule-based scoring system that runs entirely offline on `seed.json`.
1. Site Compatibility Scoring (0–100)
* **Climate & Soil Matching:** Compares site inputs (soil pH, annual rainfall, and temperature) against each species' documented ranges—awarding **+25 pts** for optimal matches, **+15 pts** within tolerance bounds (or when literature data is missing, so gaps aren't penalized), and **-15 pts** when outside tolerance. When a species lacks documented absolute limits, the engine applies dataset-derived fallback buffers (`±1.0` pH, `-500 / +1,200 mm` rainfall, and `-7 / +6 °C` temperature) calculated as the median spread between optimal (`opt`) and absolute (`abs`) bounds across the documented species..
* **Drainage & Floodplain Rules:** On wet/várzea sites, flood-tolerant crops gain **+10 pts**, while strictly well-drained species lose **-20 pts** due to root-rot risk.
* **Agroforestry Role & Companion Bonuses:** Nitrogen-fixing and heavy-biomass "soil healers" earn **+10 pts**, and PANC species earn **+5 pts** when prioritized. If a primary anchor crop (such as *açaí*) is selected, recommended companions gain **+10 pts** while incompatible antagonists lose **-20 pts**.

2. Multi-Layer Guild Assembly & Field Validation
* **Layer Assignment:** Locks the primary crop into its vertical stratum (`emergent`, `canopy`, `mid`, `lower_mid`, or `ground`) and fills the remaining active layers with the highest-scoring non-antagonist species, automatically ensuring at least one soil-healing species is included.
* **System Checks & Blueprint:** Flags missing functional roles (soil healers, cash crops, or PANCs), incompatible neighbor pairs, shade/sunlight mismatches across canopy layers, and succession gaps, while outputting practical field spacing guidelines (3–5 m main tree lines, 2–3 m mid-layer, and 1–2 m alley beds).


  ## Updating the Dataset

All species profiles, environmental baselines, and companion relationships are bundled in `horta-app/src/lib/data/seed.json`. Because the recommender reads directly from this file, updating the app's agronomic knowledge requires no changes to the scoring engine.

* **Updating via Source Spreadsheets:** Edit the research spreadsheets (`Backend/data/Horta_da_Terra_Crops_standardized_updated.csv`) (e.g., adding new PANC species, adjusting optimal/absolute temperature, rainfall, or pH bounds, or updating companion/antagonist notes), then re-run the preprocessing script (`build_seed.py`) to regenerate `seed.json`.
* **Direct Edits:** For quick fixes (such as updating a single species' harvest notes or tolerance range), edit the corresponding entry directly in `horta-app/src/lib/data/seed.json`.
* **Publishing Changes:** Once `seed.json` is updated, rebuild the static bundle (`npm run build`) and push to the repository to trigger a fresh Cloudflare Pages deployment.
