<script lang="ts">
	import { page } from '$app/state';
	import { SEED } from '$lib/state.svelte';
	import { L, t, tr } from '$lib/i18n.svelte';
	import { formatRange, icon, LAYER_ICON } from '$lib/ui';
	const layer = $derived(page.url.searchParams.get('camada') ?? SEED.layers[0].id);
	let search = $state('');
	let filter = $state<'all' | 'panc' | 'hdt'>('all');
	const normalizedSearch = $derived(search.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
	const list = $derived(SEED.species.filter((s) => {
		const matchesLayer = s.layer_id === layer;
		const matchesFilter = filter === 'all' || (filter === 'panc' ? s.is_panc === 1 : s.grown_by_hdt === 1);
		const haystack = `${s.common_name_pt} ${s.scientific_name ?? ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
		return matchesLayer && matchesFilter && (!normalizedSearch || haystack.includes(normalizedSearch));
	}));
</script>

<section class="encyclopedia">
	<h2>{t('enc.title')}</h2>
	<label for="plant-search" class="sr-only">{t('enc.search')}</label>
	<input id="plant-search" class="encyclopedia-search" type="search" bind:value={search} placeholder={t('enc.search')} />

	<div class="encyclopedia-filters">
		<button class="chip" class:on={filter === 'all'} onclick={() => filter = 'all'}>{t('common.all')}</button>
		<button class="chip" class:on={filter === 'panc'} onclick={() => filter = 'panc'}>🌿 {t('enc.panc')}</button>
		<button class="chip" class:on={filter === 'hdt'} onclick={() => filter = 'hdt'}>🏡 {t('enc.hdt')}</button>
	</div>

	<div class="row encyclopedia-layers">
		{#each SEED.layers as l (l.id)}
			<a class="chip big" class:on={l.id === layer} href="/plantas?camada={l.id}"><span class="ic">{LAYER_ICON[l.id]}</span>{L(l, 'name')}</a>
		{/each}
	</div>

	<p class="encyclopedia-count">{t('enc.count', { n: list.length })}</p>
	{#if list.length === 0}
		<div class="card encyclopedia-empty">{t('enc.empty')}</div>
	{:else}
		<div class="encyclopedia-grid">
			{#each list as s (s.id)}
				<a class="encyclopedia-card" href="/plantas/{s.id}">
					<div class="encyclopedia-card-heading">
						<div class="encyclopedia-card-icon">{icon(s)}</div>
						<div>
							<h3>{s.common_name_pt}</h3>
							<div class="sci">{s.scientific_name}</div>
							<div class="encyclopedia-tags">
								{#if s.is_panc}<span class="tag" title={t('enc.pancDesc')}>PANC</span>{/if}
								{#if s.grown_by_hdt}<span class="tag ok">{t('tag.grows')}</span>{/if}
							</div>
						</div>
					</div>
					<dl class="plant-quick-facts">
						<div><dt>🌡️ {t('enc.optTemp')}</dt><dd>{formatRange(s.opt_temp_min, s.opt_temp_max, t('enc.unit.temp'), 1)}</dd></div>
						<div><dt>🌧️ {t('enc.annualRain')}</dt><dd>{formatRange(s.opt_rain_min, s.opt_rain_max, t('enc.unit.rain'))}</dd></div>
						<div><dt>🧪 {t('enc.optPh')}</dt><dd>{formatRange(s.soil_ph_min, s.soil_ph_max, '', 1, 1)}</dd></div>
					</dl>
					{#if s.drainage_requirement}
						<div class="plant-drainage">💧 {tr('drainage', s.drainage_requirement)}</div>
					{/if}
				</a>
			{/each}
		</div>
	{/if}
</section>
