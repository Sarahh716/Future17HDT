<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import ParaMap from '$lib/ParaMap.svelte';
  import {
    getOptionsForLayer,
    evaluateGuild,
    rankSpeciesForSite,
    type LayerId,
    type SiteInput,
    type ScoredSpecies,
  } from '$lib/recommender';
  import { lookupLocation, PARA_PRESETS, type ClimateSoil } from '$lib/geo';
  import { L, t } from '$lib/i18n.svelte';
  import { db, uid } from '$lib/db';
  import { refresh } from '$lib/state.svelte';
  import type { SavedGuild } from '$lib/types';

  const LAYERS: { id: LayerId; labelKey: string }[] = [
    { id: 'emergent', labelKey: 'guild.layer.emergent' },
    { id: 'canopy', labelKey: 'guild.layer.canopy' },
    { id: 'mid', labelKey: 'guild.layer.mid' },
    { id: 'lower_mid', labelKey: 'guild.layer.lower_mid' },
    { id: 'ground', labelKey: 'guild.layer.ground' },
  ];

  const GUILD_PRESETS: Record<'5' | '4' | '3', { labelKey: string; layers: LayerId[] }> = {
    '5': { labelKey: 'guild.preset.5', layers: ['emergent', 'canopy', 'mid', 'lower_mid', 'ground'] },
    '4': { labelKey: 'guild.preset.4', layers: ['canopy', 'mid', 'lower_mid', 'ground'] },
    '3': { labelKey: 'guild.preset.3', layers: ['mid', 'lower_mid', 'ground'] },
  };

  // Svelte 5 reactive state
  let step = $state<1 | 2 | 3>(1);
  let locationName = $state(PARA_PRESETS[0].name);
  let geoStatus = $state('');
  let climate = $state<ClimateSoil | null>(null);
  let climateRequestId = 0;

  let preferPancs = $state(true);
  let selectedPlantId = $state<string | null>(null);
  let customSlots = $state<Record<LayerId, ScoredSpecies | null> | null>(null);
  let guildMode = $state<'5' | '4' | '3' | 'custom' | null>(null);
  let activeLayers = $state<LayerId[]>([]);
  let saveMessage = $state('');
  let savingGuild = $state(false);

  // Derived site input
  let site = $derived<SiteInput>({
    tempC: climate?.tempC,
    rainMm: climate?.rainMm,
    soilPh: climate?.soilPh,
    drainage: climate?.drainage,
    preferPancs,
    primaryCashCropId: selectedPlantId ?? undefined,
  });

  // Compatible plants for Step 2 (no companion bonus yet)
  let compatiblePlants = $derived(rankSpeciesForSite({ ...site, primaryCashCropId: undefined }));
  let inspectedPlant = $derived(
    compatiblePlants.find((p) => p.species.id === selectedPlantId) ?? compatiblePlants[0] ?? null
  );

  // Main plant for Step 3
  let mainPlant = $derived(
    rankSpeciesForSite(site).find((p) => p.species.id === (selectedPlantId ?? inspectedPlant?.species.id)) ?? null
  );

  function emptySlotsWithMain(): Record<LayerId, ScoredSpecies | null> {
    const slots: Record<LayerId, ScoredSpecies | null> = {
      emergent: null,
      canopy: null,
      mid: null,
      lower_mid: null,
      ground: null,
    };
    if (mainPlant) slots[mainPlant.species.layer_id] = mainPlant;
    return slots;
  }

  let guild = $derived(evaluateGuild(customSlots ?? emptySlotsWithMain()));

  // Main plant's layer always first
  let visibleLayers = $derived.by(() => {
    const mainLayerId = mainPlant?.species.layer_id;
    const list = LAYERS.filter((l) => activeLayers.includes(l.id) || l.id === mainLayerId);
    return mainLayerId
      ? [...list.filter((l) => l.id === mainLayerId), ...list.filter((l) => l.id !== mainLayerId)]
      : list;
  });

  let hiddenLayers = $derived(
    LAYERS.filter((l) => !activeLayers.includes(l.id) && l.id !== mainPlant?.species.layer_id)
  );

  onMount(() => {
    void updateClimate(PARA_PRESETS[0].lat, PARA_PRESETS[0].lon);
  });

  async function updateClimate(
    lat: number,
    lon: number,
    successMessage = '',
    nextLocationName?: string
  ): Promise<void> {
    const requestId = ++climateRequestId;
    geoStatus = t('guild.location.dataLoading');
    try {
      const nextClimate = await lookupLocation(lat, lon);
      if (requestId !== climateRequestId) return;
      climate = nextClimate;
      if (nextLocationName) locationName = nextLocationName;
      customSlots = null;
      geoStatus = successMessage;
    } catch (error) {
      if (requestId !== climateRequestId) return;
      console.error('Failed to load local climate and soil data', error);
      geoStatus = t('guild.location.dataError');
    }
  }

  function useMyGps() {
    if (!navigator.geolocation) {
      geoStatus = t('guild.location.gpsUnsupported');
      return;
    }
    geoStatus = t('guild.location.gpsLoading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const name = t('guild.location.gpsName', { lat: latitude.toFixed(2), lon: longitude.toFixed(2) });
        void updateClimate(latitude, longitude, t('guild.location.gpsLoaded'), name);
      },
      () => {
        geoStatus = t('guild.location.gpsDenied');
      }
    );
  }

  function pickPlant(id: string) {
    selectedPlantId = id;
    customSlots = null;
    guildMode = null;
  }

  async function saveGuild() {
    if (!climate || !selectedPlantId || !guildMode || savingGuild) return;

    const now = new Date().toISOString();
    const slots: SavedGuild['slots'] = {
      emergent: null,
      canopy: null,
      mid: null,
      lower_mid: null,
      ground: null,
    };
    for (const layer of LAYERS) {
      slots[layer.id] = guild.slots[layer.id]?.species.id ?? null;
    }

    const saved: SavedGuild = {
      id: uid(),
      name: t('guild.savedName', {
        plant: mainPlant?.species.common_name_pt ?? t('nav.guild'),
        location: locationName,
      }),
      locationName,
      climate: { ...climate },
      preferPancs,
      selectedPlantId,
      mode: guildMode,
      activeLayers: [...activeLayers],
      slots,
      notes: [],
      ratings: [],
      created_at: now,
      updated_at: now,
    };

    savingGuild = true;
    try {
      await db.put('guild', saved);
      await refresh();
    } catch (error) {
      console.error('Failed to save guild locally', error);
      saveMessage = t('guild.saveError');
      savingGuild = false;
      return;
    }
    savingGuild = false;
    await goto(`/registrar?guild=${encodeURIComponent(saved.id)}`);
  }

  function chooseGuildMode(mode: '5' | '4' | '3' | 'custom') {
    guildMode = mode;
    customSlots = emptySlotsWithMain();
    if (mode === 'custom') {
      activeLayers = mainPlant ? [mainPlant.species.layer_id] : [];
    } else {
      activeLayers = [...GUILD_PRESETS[mode].layers];
    }
  }

  function swapSlot(layer: LayerId, speciesId: string) {
    const options = getOptionsForLayer(layer, site);
    const chosen = speciesId ? (options.find((o) => o.species.id === speciesId) ?? null) : null;
    customSlots = { ...guild.slots, [layer]: chosen };
  }

  function addLayer(layer: LayerId) {
    if (!activeLayers.includes(layer)) {
      activeLayers = [...activeLayers, layer];
    }
  }

  function removeLayer(layer: LayerId) {
    activeLayers = activeLayers.filter((id) => id !== layer);
    customSlots = { ...guild.slots, [layer]: null };
  }

  function metricStatus(status: string) {
    return t(status === 'optimal' ? 'guild.metric.optimal'
      : status === 'tolerated' ? 'guild.metric.tolerated'
      : status === 'out' ? 'guild.metric.out'
      : 'ev.data_gap');
  }

  function warningText(warning: string) {
    if (warning.includes('No nitrogen-fixer')) return t('guild.warning.healer');
    if (warning.includes('No primary cash crop')) return t('guild.warning.cash');
    if (warning.includes('No PANC')) return t('guild.warning.panc');
    if (warning.startsWith('Avoid planting')) return t('guild.warning.avoid');
    return warning;
  }

  function blueprintText() {
    const name = (layer: LayerId) => guild.slots[layer]?.species.common_name_pt ?? '—';
    return [
      `${t('guild.layer.emergent')} / ${t('guild.layer.canopy')}: ${name('emergent')} + ${name('canopy')}`,
      `${t('guild.layer.mid')}: ${name('mid')}`,
      `${t('guild.layer.lower_mid')} / ${t('guild.layer.ground')}: ${name('lower_mid')} + ${name('ground')}`,
    ];
  }
</script>

<main class="guild-builder">
  <h1>{t('guild.title')}</h1>
  {#if !climate}
    <p class="guild-status">{geoStatus || t('guild.location.dataLoading')}</p>
  {:else}

  <!-- Stepper -->
  <div class="guild-stepper">
    <button onclick={() => (step = 1)} class="guild-step" class:active={step === 1}>
      1. {t('guild.step.location')}
    </button>
    <button onclick={() => (step = 2)} class="guild-step" class:active={step === 2}>
      2. {t('guild.step.plant')} ({compatiblePlants.length})
    </button>
    <button onclick={() => (step = 3)} class="guild-step" class:active={step === 3}>
      3. {t('nav.guild')}
    </button>
  </div>

  <!-- STEP 1: LOCATION & PARÁ MAP -->
  {#if step === 1}
    <section>
      <div class="guild-heading-row">
        <h2>{t('guild.location.title')}</h2>
        <button onclick={useMyGps} class="gps-button">
          {t('guild.location.gps')}
        </button>
      </div>
      {#if geoStatus}<p class="guild-status">{geoStatus}</p>{/if}

      <div class="guild-location-grid">
        <!-- Interactive Leaflet Satellite/Street Map -->
        <ParaMap
          lat={climate.lat}
          lon={climate.lon}
          onSelect={(newLat, newLon, label) => {
            const name = label ?? t('guild.location.custom', { lat: newLat.toFixed(2), lon: newLon.toFixed(2) });
            void updateClimate(newLat, newLon, '', name);
          }}
        />

        <!-- Auto-loaded Climate & Soil Card -->
        <div class="guild-location-card">
          <h3>{locationName}</h3>
          <p class="guild-meta">
            {t('guild.location.lat')} {climate.lat}, {t('guild.location.lon')} {climate.lon} • {t('guild.location.elev')} {climate.elevationM} m
          </p>

          <div class="guild-controls">
            <label>{t('guild.location.temp')}: <input type="number" step="0.1" bind:value={climate.tempC} oninput={() => (customSlots = null)} /></label>
            <label>{t('guild.location.rain')}: <input type="number" bind:value={climate.rainMm} oninput={() => (customSlots = null)} /></label>
            <label>{t('guild.location.ph')}: <input type="number" step="0.1" bind:value={climate.soilPh} oninput={() => (customSlots = null)} /></label>
            <label>
              {t('guild.location.drainage')}:
              <select bind:value={climate.drainage} onchange={() => (customSlots = null)}>
                <option value="well_drained">{t('guild.location.well')}</option>
                <option value="wet">{t('guild.location.wet')}</option>
              </select>
            </label>
            <label>
              <input type="checkbox" bind:checked={preferPancs} onchange={() => (customSlots = null)} />
              {t('guild.location.prioritize')}
            </label>
          </div>

          <button
            onclick={() => (step = 2)}
            class="guild-primary-button"
          >
            {t('guild.location.next', { n: compatiblePlants.length })}
          </button>
        </div>
      </div>
    </section>

  <!-- STEP 2: CHOOSE MAIN PLANT & INSPECT INFO -->
  {:else if step === 2}
    <section>
      <h2>{t('guild.choose.title')}</h2>
      <p class="guild-subtitle">{t('guild.choose.subtitle', { n: compatiblePlants.length, name: locationName, temp: climate.tempC, rain: climate.rainMm, ph: climate.soilPh })}</p>

      <div class="guild-plant-grid">
        <!-- Clickable Plant List -->
        <div class="guild-plant-list">
          {#each compatiblePlants as item}
            {@const active = inspectedPlant?.species.id === item.species.id}
            <button
              onclick={() => pickPlant(item.species.id)}
              class="guild-plant-button"
              class:active
            >
              <div class="guild-plant-row">
                <strong>{item.species.common_name_pt}</strong>
                <span class="guild-score">{t('guild.score')}: {item.score}</span>
              </div>
              <div class="guild-plant-summary">
                {item.species.layer_id} • {item.species.role_in_system ?? '—'}
                {#if item.species.is_panc === 1} • 🌿 PANC{/if}
              </div>
            </button>
          {/each}
        </div>

        <!-- Selected Plant Info Card -->
        {#if inspectedPlant}
          {@const sp = inspectedPlant.species}
          <div class="guild-plant-card">
            <h3>{sp.common_name_pt}</h3>
            <p class="guild-scientific">{sp.scientific_name ?? '—'}</p>

            <div class="guild-tags">
              <span class="guild-tag guild-tag-cyan">{t('f.layer')}: {t('guild.layer.' + sp.layer_id)}</span>
              {#if sp.succession_stage}<span class="guild-tag guild-tag-purple">{sp.succession_stage}</span>{/if}
              {#if sp.role_in_system}<span class="guild-tag guild-tag-orange">{sp.role_in_system}</span>{/if}
              {#if sp.is_panc === 1}<span class="guild-tag guild-tag-green">🌿 PANC</span>{/if}
            </div>

            <div class="guild-details">
              <div><strong>{t('f.harvest')}:</strong> {L(sp, 'harvest_notes') ?? '—'}</div>
              <div><strong>{t('guild.layout')}:</strong> {sp.layout_notes ?? '—'}</div>
              <div><strong>{t('guild.shade')}:</strong> {sp.shade_tolerance ?? '—'}</div>

              {#each inspectedPlant.metrics as m}
                <div>
                  <strong>{m.label === 'Rain' ? t('guild.location.rain') : m.label === 'Temperature' ? t('guild.location.temp') : t('guild.location.ph')}:</strong>
                  {t('guild.metric.optimal')} {m.range} · {m.siteVal} →
                  <span class:guild-metric-optimal={m.status === 'optimal'} class:guild-metric-out={m.status === 'out'} class:guild-metric-other={m.status !== 'optimal' && m.status !== 'out'}>
                    {metricStatus(m.status)} {m.pts > 0 ? `+${m.pts}` : `−${Math.abs(m.pts)}`}
                  </span>
                </div>
              {/each}

              {#if inspectedPlant.penalties?.length > 0}
  <div class="guild-alert">
    {inspectedPlant.penalties.join(' • ')}
  </div>
{/if}

              <!-- Green Bonus Breakdown -->
              {#if inspectedPlant.reasons?.length > 0}
                <div class="guild-bonus">
                  <strong>{t('guild.siteBonuses')}:</strong> {inspectedPlant.reasons.join(' • ')}
                </div>
              {/if}
            </div>

            <button
              onclick={() => {
                selectedPlantId = sp.id;
                customSlots = null;
                guildMode = null;
                step = 3;
              }}
              class="guild-primary-button"
            >
              {t('guild.buildAround', { name: sp.common_name_pt })}
            </button>
          </div>
        {/if}
      </div>
    </section>

  <!-- STEP 3: BUILD GUILD & BLUEPRINT -->
  {:else}
    <section>
      <h2>{t('guild.build.title')}</h2>

      <!-- 1. Choose Guild Type First -->
      <div class="guild-modes">
        {#each (['3', '4', '5'] as const) as mode}
          <button
            onclick={() => chooseGuildMode(mode)}
            class="guild-mode-button"
            class:active={guildMode === mode}
          >
            {t(GUILD_PRESETS[mode].labelKey)}
          </button>
        {/each}
        <button
          onclick={() => chooseGuildMode('custom')}
          class="guild-mode-button"
          class:active={guildMode === 'custom'}
        >
          {t('guild.custom')}
        </button>
      </div>

      {#if !guildMode}
        <p class="guild-subtitle">{t('guild.customPrompt', { name: mainPlant?.species.common_name_pt ?? t('guild.step.plant') })}</p>
      {:else}
        {#if guild.warnings.length > 0}
          <div class="guild-warnings">
            {#each guild.warnings as w}
              <p>⚠️ {warningText(w)}</p>
            {/each}
          </div>
        {/if}

        <!-- Layer Cards (Main Plant is always first) -->
        <div class="guild-layers">
          {#each visibleLayers as layer}
            {@const options = getOptionsForLayer(layer.id, site)}
            {@const selected = guild.slots[layer.id]}
            {@const isMain = layer.id === mainPlant?.species.layer_id}

            <div class="guild-layer-card" class:main={isMain}>
              <div class="guild-layer-row">
                <strong>{t(layer.labelKey)}</strong>
                {#if isMain}
                  <span class="guild-main-badge">
                    🔒 {t('guild.step.plant')}
                  </span>
                {:else if guildMode === 'custom'}
                  <button
                    onclick={() => removeLayer(layer.id)}
                    class="guild-remove-button"
                  >
                    ✕ {t('guild.remove')}
                  </button>
                {/if}
              </div>

              {#if isMain && selected}
                <div class="guild-main-species">
                  {selected.species.common_name_pt} ({selected.species.role_in_system ?? '—'})                   — {t('guild.score')}: {selected.score}
                </div>
              {:else}
                <select
                  value={selected?.species.id ?? ''}
                  onchange={(e) => swapSlot(layer.id, e.currentTarget.value)}
                >
                  <option value="">— {t('guild.choosePlant')} —</option>
                  {#each options as opt}
                    <option value={opt.species.id}>
                      {opt.species.common_name_pt} ({opt.species.role_in_system ?? '—'}) — {t('guild.score')}: {opt.score}
                    </option>
                  {/each}
                </select>
              {/if}

              {#if selected}
                <small>
                  {selected.species.scientific_name} | {selected.species.succession_stage ?? '—'}
                  {#if selected.reasons.length} • {selected.reasons.join(', ')}{/if}
                </small>
              {/if}
            </div>
          {/each}
        </div>

        <!-- Custom Mode Only: Add Layers -->
        {#if guildMode === 'custom' && hiddenLayers.length > 0}
          <div class="guild-hidden-layers">
            {#each hiddenLayers as layer}
              <button
                onclick={() => addLayer(layer.id)}
                class="guild-add-button"
              >
                + {t('guild.add', { name: t(layer.labelKey) })}
              </button>
            {/each}
          </div>
        {/if}

        <div class="guild-blueprint">
          <h3>{t('guild.blueprint')}</h3>
          <ul>
            {#each blueprintText() as line}
              <li>{line}</li>
            {/each}
          </ul>
        </div>

        <section>
          <button class="guild-primary-button" onclick={saveGuild} disabled={savingGuild}>
            {t(savingGuild ? 'guild.saving' : 'guild.saveToRecords')}
          </button>
          <p class="note" aria-live="polite">{saveMessage}</p>
        </section>
      {/if}
    </section>
  {/if}
  {/if}
</main>