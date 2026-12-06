<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { addPlot, app, deleteGuild, deletePlot, logForm, refresh, saveObservation, SEED } from '$lib/state.svelte';
	import { t } from '$lib/i18n.svelte';
	import { db, uid } from '$lib/db';
	import type { GuildRatingValue, SavedGuild } from '$lib/types';
	import { RECORD_KINDS } from '$lib/ui';
	const needsQty = $derived(logForm.kind === 'harvest');
	const selectedGuildId = $derived(page.url.searchParams.get('guild') ?? '');
	let selectedPlotId = $state('');
	const selectedGuild = $derived(app.guilds.find((guild) => guild.id === selectedGuildId) ?? null);
	const guildRatings = $derived(selectedGuild?.ratings ?? []);
	const selectedGuildSpecies = $derived(
		SEED.species.filter((species) =>
			species.id === selectedGuild?.selectedPlantId ||
			Object.values(selectedGuild?.slots ?? {}).includes(species.id)
		)
	);
	const selectedGuildPlots = $derived(app.plots.filter((plot) => plot.guild_id === selectedGuildId));
	const selectedGuildPlot = $derived(selectedGuildPlots.find((plot) => plot.id === selectedPlotId) ?? null);
	let guildRatingDraft = $state<GuildRatingValue | null>(null);
	let guildRatingMessage = $state('');
	let guildPlotName = $state('');
	let guildPlotMessage = $state('');
	let deleteMessage = $state('');

	$effect(() => {
		if (!selectedGuild) {
			selectedPlotId = '';
		} else if (!selectedGuildPlots.some((plot) => plot.id === selectedPlotId)) {
			selectedPlotId = selectedGuildPlots[0]?.id ?? '';
		}
		logForm.plot = selectedPlotId;
	});

	$effect(() => {
		if (logForm.species && !selectedGuildSpecies.some((species) => species.id === logForm.species)) {
			logForm.species = '';
		}
	});

	function chooseGuild(id: string) {
		guildRatingDraft = null;
		guildRatingMessage = '';
		guildPlotName = '';
		guildPlotMessage = '';
		deleteMessage = '';
		selectedPlotId = '';
		void goto(id ? `/registrar?guild=${encodeURIComponent(id)}` : '/registrar');
	}
	function chooseRecordKind(kind: string) {
		if (logForm.kind === kind) return;
		logForm.kind = kind;
		logForm.qty = '';
		logForm.note = '';
		logForm.photo = null;
		logForm.sev = null;
	}
	async function createGuildPlot() {
		const name = guildPlotName.trim();
		if (!name) {
			guildPlotMessage = t('log.guildPlotNameRequired');
			return;
		}
		const guild = selectedGuild;
		if (!guild) return;
		try {
			const plot = await addPlot(name, guild.id);
			selectedPlotId = plot.id;
			guildPlotName = '';
			guildPlotMessage = t('log.guildPlotCreated', { name });
		} catch (error) {
			console.error('Failed to create plot for saved guild', error);
			guildPlotMessage = t('log.guildPlotCreateError');
		}
	}
	async function removeSelectedGuild() {
		const guild = selectedGuild;
		if (!guild || !confirm(t('log.confirmDeleteGuild', { name: guild.name }))) return;
		try {
			await deleteGuild(guild.id);
			await goto('/registrar');
		} catch (error) {
			console.error('Failed to delete saved guild and its plots', error);
			deleteMessage = t('log.deleteError');
		}
	}
	async function removeSelectedPlot() {
		const plot = selectedGuildPlot;
		if (!plot || !confirm(t('log.confirmDeletePlot', { name: plot.name }))) return;
		try {
			await deletePlot(plot.id);
			selectedPlotId = '';
			deleteMessage = t('log.plotDeleted');
		} catch (error) {
			console.error('Failed to delete plot and its records', error);
			deleteMessage = t('log.deleteError');
		}
	}
	async function saveGuildRating() {
		const value = guildRatingDraft;
		const guild = selectedGuild;
		if (value === null || !guild) return;

		const now = new Date().toISOString();
		const updated: SavedGuild = {
			id: guild.id,
			name: guild.name,
			locationName: guild.locationName,
			climate: { ...guild.climate },
			preferPancs: guild.preferPancs,
			selectedPlantId: guild.selectedPlantId,
			mode: guild.mode,
			activeLayers: [...guild.activeLayers],
			slots: { ...guild.slots },
			notes: (guild.notes ?? []).map((note) => ({
				id: note.id,
				created_at: note.created_at,
				text: note.text,
			})),
			ratings: [
				...(guild.ratings ?? []).map((rating) => ({
					id: rating.id,
					created_at: rating.created_at,
					value: rating.value,
				})),
				{ id: uid(), created_at: now, value },
			],
			created_at: guild.created_at,
			updated_at: now,
		};
		try {
			await db.put('guild', updated);
			await refresh();
			guildRatingDraft = null;
			guildRatingMessage = t('log.guildRatingSaved');
		} catch (error) {
			console.error('Failed to save guild rating locally', error);
			guildRatingMessage = t('log.guildRatingError');
		}
	}
	async function save() {
		if (!logForm.plot) return alert(t('log.pickPlot'));
		if (logForm.kind === 'plant_problem' && !logForm.note.trim()) return alert(t('log.problemRequired'));
		await saveObservation();
		goto('/sincronizar');
	}
	function pickPhoto(e: Event) { logForm.photo = (e.target as HTMLInputElement).files?.[0] ?? null; }
</script>

<section class="card">
	<h2>{t('log.guildsTitle')}</h2>
	<p class="note">{t('log.guildsLocalOnly')}</p>
	{#if app.guilds.length === 0}
		<p>{t('log.guildsEmpty')}</p>
	{:else}
		<label for="saved-guild">{t('log.chooseGuild')}</label>
		<select id="saved-guild" value={selectedGuildId} onchange={(e) => chooseGuild(e.currentTarget.value)}>
			<option value="">{t('log.guildPlaceholder')}</option>
			{#each app.guilds as guild (guild.id)}
				<option value={guild.id}>{guild.name} — {new Date(guild.created_at).toLocaleDateString()}</option>
			{/each}
		</select>
	{/if}

	{#if selectedGuild}
		<div class="row" style="justify-content:space-between">
			<h3>{selectedGuild.name}</h3>
			<button class="ghost" onclick={removeSelectedGuild}>{t('log.deleteGuild')}</button>
		</div>
		<p class="note" aria-live="polite">{deleteMessage}</p>
		<details class="record-details">
			<summary>{t('log.guildDetails')}</summary>
			<p class="note">
				{selectedGuild.locationName} · {selectedGuild.climate.tempC}°C · {selectedGuild.climate.rainMm} mm/yr · pH {selectedGuild.climate.soilPh}
			</p>
			<ul>
				{#each Object.entries(selectedGuild.slots) as [layerId, speciesId] (layerId)}
					{@const species = speciesId ? SEED.species.find((plant) => plant.id === speciesId) : null}
					{#if species}<li>{t(`guild.layer.${layerId}`)}: {species.common_name_pt}</li>{/if}
				{/each}
			</ul>
			{#if selectedGuild.notes?.length}
				<h4>{t('log.guildPreviousNotes')}</h4>
				<ol>
					{#each (selectedGuild.notes ?? []).slice().reverse() as note (note.id)}
						<li><time datetime={note.created_at}>{new Date(note.created_at).toLocaleString()}</time> — {note.text}</li>
					{/each}
				</ol>
			{/if}
		</details>
		<fieldset class="record-choice">
			<legend>{t('log.guildRatingPrompt')}</legend>
			<p class="note">{t('log.guildRatingHelp')}</p>
			<div class="guild-rating-scale">
				{#each [1, 2, 3, 4, 5] as score (score)}
					<button
						class:on={guildRatingDraft === score}
						aria-label={t('log.guildRatingChoice', { score, label: t(`log.guildRating.${score}`) })}
						aria-pressed={guildRatingDraft === score}
						onclick={() => (guildRatingDraft = score as GuildRatingValue)}
					>{score}</button>
				{/each}
			</div>
			<button class="primary" onclick={saveGuildRating} disabled={guildRatingDraft === null}>{t('log.saveGuildRating')}</button>
			<p class="note" aria-live="polite">{guildRatingMessage}</p>
		</fieldset>
		{#if guildRatings.length}
			<details class="record-details">
				<summary>{t('log.guildRatingHistory')}</summary>
				<ol>
					{#each guildRatings.slice().reverse() as rating (rating.id)}
						<li>
							<time datetime={rating.created_at}>{new Date(rating.created_at).toLocaleString()}</time>
							— {rating.value}/5 ({t(`log.guildRating.${rating.value}`)})
						</li>
					{/each}
				</ol>
			</details>
		{/if}
		<h4>{t('log.guildPlots')}</h4>
		{#if !selectedGuildPlots.length}
			<p>{t('log.guildPlotsEmpty')}</p>
		{/if}
		<label for="guild-plot-name">{t('log.guildPlotName')}</label>
		<div class="guild-plot-create">
			<input id="guild-plot-name" bind:value={guildPlotName} />
			<button class="ghost" onclick={createGuildPlot}>{t('log.createGuildPlot')}</button>
		</div>
		<p class="note" aria-live="polite">{guildPlotMessage}</p>
		{#if selectedGuildPlots.length}
			<label for="guild-plot-select">{t('log.chooseGuildPlot')}</label>
			<div class="guild-plot-select">
				<select id="guild-plot-select" bind:value={selectedPlotId}>
					{#each selectedGuildPlots as plot (plot.id)}
						<option value={plot.id}>{plot.name}</option>
					{/each}
				</select>
				<button class="ghost" onclick={removeSelectedPlot}>{t('log.deletePlot')}</button>
			</div>
		{/if}
	{/if}
</section>

{#if selectedGuildPlot}
<section class="card record-form">
	<h3>{t('log.plot')}: {selectedGuildPlot.name}</h3>
	<p class="note">{t('log.kindPurpose')}</p>
	<fieldset class="record-choice">
		<legend>{t('log.what')}</legend>
		<div class="row">
			{#each RECORD_KINDS as [k, i] (k)}<button class="chip big" class:on={logForm.kind === k} aria-pressed={logForm.kind === k} onclick={() => chooseRecordKind(k)}><span class="ic">{i}</span>{t('kind.' + k)}</button>{/each}
		</div>
	</fieldset>
	<p class="note">{t(`kindHelp.${logForm.kind}`)}</p>
	<div class="record-fields">
		<div>
			<label for="sp">{t('log.species')}</label>
			<select id="sp" bind:value={logForm.species}>
				<option value="">{t('log.none')}</option>
				{#each selectedGuildSpecies as s (s.id)}<option value={s.id}>{s.common_name_pt}</option>{/each}
			</select>
		</div>
		{#if needsQty}
			<div>
				<label for="qty">{t('log.qty')}</label>
				<div class="row" style="flex-wrap:nowrap">
					<input id="qty" type="number" inputmode="decimal" bind:value={logForm.qty} />
					<!-- value stays the stable id (kg/g/unid./maços) so saved records don't depend on the UI language -->
					<select style="width:110px" bind:value={logForm.unit}>{#each ['kg', 'g', 'unid.', 'maços'] as u (u)}<option value={u}>{t('unit.' + u)}</option>{/each}</select>
				</div>
			</div>
		{/if}
	</div>
	{#if logForm.kind === 'plant_problem'}
		<label for="note">{t('log.problemPrompt')}</label>
		<textarea id="note" rows="3" bind:value={logForm.note}></textarea>
		<label for="photo">{t('log.photo')}</label>
		<input id="photo" type="file" accept="image/*" capture="environment" onchange={pickPhoto} />
	{/if}
	<button class="primary" onclick={save}>{t('log.save')}</button>
</section>
{:else if selectedGuild}
<p class="note">{t('log.chooseOrCreateGuildPlot')}</p>
{/if}
