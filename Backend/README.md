# Backend data

- `homegarden_data.db` — original survey (Santarém / Belterra / Mojuí dos Campos; table `Dados_disponiveis_EN`, 5,323 rows). Untouched. (`main_table` is empty.)
- `schema.sql` — app database (SQLite, maps to Postgres): species, layers, relations, transparent rules, sites/plots/observations,
  consent-gated community knowledge, `homegarden_survey` (aggregated from the file above), sync log.
- `build_seed.py` — `python3 -I build_seed.py [path-to-crops.csv] [out dir] [homegarden_data.db]` → writes `hdt.db` here and updates `horta-app/src/lib/data/seed.json` in place by default. Supplying an `out dir` writes both generated files there. The crop CSV is the source for portfolio species; survey candidates remain separate.
- The generated seed preserves the CSV's full `Intercrop`, `Companion Plants`, and `Trees` text for plant profiles; normalized relation rows remain available for pairing logic.
- `hdt.db` — generated output (33 portfolio species, 14 rules, 175 surveyed species, 21 matched to the portfolio).
- `build_climate_soil_v2.ipynb`, Google Colab notebook that builds power_cache.json (NASA POWER climate) and soil_grid.json (SoilGrids pH) for horta-app/data/

Survey matching: exact species, plus genus-only survey rows (Eryngium, Talinum, Inga), plus two fixes (survey "Hibiscus sabdafira" = roselle;
"Spilanthes oleraceae" = jambu). The survey is occurrence/context data from another region — not yield or performance evidence.
