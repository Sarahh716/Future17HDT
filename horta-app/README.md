# horta-app — Horta da Terra field app (SvelteKit, offline-first, PT-BR)

Converted from the `sv create` *library* template to an app: `adapter-static` (SPA, `index.html` fallback), `ssr = false`,
`src/service-worker/index.ts` precaches the whole app so it opens with no connection. No new runtime dependencies.

```sh
npm install      # package.json changed; package-lock.json will be regenerated (use install, not ci, the first time)
npm run dev
npm run build && npm run preview
```

Routes: `/` home · `/guild` · `/plantas` · `/plantas/[id]` · `/registrar` · `/sincronizar` · `/planejar` · `/painel` · `/explorar`.
Data: `src/lib/data/seed.json` is **generated** in place by `Backend/build_seed.py` — don't edit by hand.
Local storage: IndexedDB (`src/lib/db.ts`) stores plots, observations, and saved guilds. Create plots inside a saved guild from
**Record**. Record harvest amounts or describe a plant problem; each record is attached to a plant and plot in its guild. Guilds
can also have a dated 1–5 rating history. Records remain on this device; JSON export nests plots and their observations under
each guild and includes ratings, plus flat plot/observation arrays for sharing with a technician. `/api/sync` doesn't exist
yet, so the Sync button fails gracefully.

> Status: `npm run build` succeeds. `npm run check` currently reports existing type errors in `src/lib/ParaMap.svelte` and
> `src/service-worker/index.ts`. The rule engine (`src/lib/plan.ts`) was tested against the seed.
