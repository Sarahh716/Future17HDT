<script lang="ts">
	import { page } from '$app/state';
	import { SEED } from '$lib/state.svelte';
	import { L, t, tr } from '$lib/i18n.svelte';
	import { formatRange, icon } from '$lib/ui';
	const s = $derived(SEED.species.find((x) => x.id === page.params.id));
	const layer = $derived(SEED.layers.find((l) => l.id === s?.layer_id));
	const relationGroups = $derived(s ? [
		{ key: 'enc.trees', text: s.trees_notes },
		{ key: 'enc.companions', text: s.companion_notes },
		{ key: 'enc.intercrop', text: s.intercrop_notes }
	].filter((group) => group.text) : []);
	const surveyMatches = $derived(s ? SEED.survey_matches.filter((match) => match.species_id === s.id) : []);
	const light = $derived(s ? L(s, 'light') : null);
	const soil = $derived(s ? L(s, 'soil') : null);
	const harvest = $derived(s ? L(s, 'harvest_notes') : null);
	const yieldNotes = $derived(s ? L(s, 'yield_notes') : null);
	const missingCsvValues = $derived(s ? (
		(s.opt_temp_min === null && s.opt_temp_max === null) ||
		(s.opt_rain_min === null && s.opt_rain_max === null) ||
		!light || !soil
	) : false);
</script>

{#if !s}
	<p>{t('plant.notfound')}</p>
{:else}
	<section class="plant-profile">
		<div class="plant-profile-header">
			<div class="plant-profile-icon">{icon(s)}</div>
			<div>
				<h2>{s.common_name_pt}</h2>
				<div class="plant-profile-scientific">{s.scientific_name}</div>
				<div class="encyclopedia-tags">
					{#if layer}<span class="tag">{L(layer, 'name')}</span>{/if}
					{#if s.is_panc}<span class="tag" title={t('enc.pancDesc')}>PANC</span>{/if}
					{#if s.grown_by_hdt}<span class="tag ok">{t('tag.grows')}</span>{/if}
				</div>
			</div>
		</div>

		<div class="card plant-profile-card">
			<h3>{t('enc.overview')}</h3>
			<dl class="plant-detail-facts">
				<div><dt>🌡️ {t('enc.optTemp')}</dt><dd>{formatRange(s.opt_temp_min, s.opt_temp_max, t('enc.unit.temp'), 1)}</dd></div>
				<div><dt>🌧️ {t('enc.annualRain')}</dt><dd>{formatRange(s.opt_rain_min, s.opt_rain_max, t('enc.unit.rain'))}</dd></div>
				<div><dt>🧪 {t('enc.optPh')}</dt><dd>{formatRange(s.soil_ph_min, s.soil_ph_max, '', 1, 1)}</dd></div>
				{#if s.drainage_requirement}
					<div><dt>💧 {t('enc.drainage')}</dt><dd>{tr('drainage', s.drainage_requirement)}</dd></div>
				{/if}
				{#if harvest}
					<div><dt>🧺 {t('enc.harvest')}</dt><dd>{harvest}</dd></div>
				{/if}
				{#if yieldNotes}
					<div><dt>📦 {t('enc.yield')}</dt><dd>{yieldNotes}</dd></div>
				{/if}
			</dl>
			{#if missingCsvValues}<p class="note plant-source-note">{t('enc.missingSource')}</p>{/if}
		</div>

		<div class="plant-condition-grid">
			<section class="card plant-info-card">
				<h3>☀️ {t('enc.idealLight')}</h3>
				<p>{light ?? '—'}</p>
			</section>
			<section class="card plant-info-card">
				<h3>🟤 {t('enc.idealSoil')}</h3>
				<p>{soil ?? '—'}</p>
			</section>
		</div>

		<div class="plant-detail-grid">
			{#if s.layout_notes}
				<section class="card plant-info-card">
					<h3>{t('enc.layout')}</h3>
					<p>{s.layout_notes}</p>
				</section>
			{/if}
			{#if s.pathogens_notes}
				<section class="card plant-info-card">
					<h3>{t('enc.pathogens')}</h3>
					<p>{s.pathogens_notes}</p>
				</section>
			{/if}
			{#each relationGroups as group (group.key)}
				<section class="card plant-info-card">
					<h3>{t(group.key)}</h3>
					<p>{group.text}</p>
				</section>
			{/each}
		</div>

		<section class="card plant-info-card">
			<h3>{t('survey.title')}</h3>
			{#if surveyMatches.length}
				{#each surveyMatches as match (match.scientific_name)}
					<p>{t('survey.line', {
						n: match.n_records,
						m: match.n_municipalities,
						origin: tr('origin', match.origin),
						use: tr('use', match.use)
					})}</p>
				{/each}
			{:else}
				<p>{t('survey.empty')}</p>
			{/if}
			<p class="note">{t('survey.note')}</p>
		</section>
	</section>
{/if}
