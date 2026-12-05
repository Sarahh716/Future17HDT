<script lang="ts">
	import { app, syncNow } from '$lib/state.svelte';
	import { t } from '$lib/i18n.svelte';
	const pend = $derived(app.obs.filter((o) => !o.synced));
	let msgKey = $state('');
	async function send() { msgKey = (await syncNow()) ?? ''; }
	function exportJson() {
		const plots = app.plots.map((plot) => ({
			id: plot.id,
			site_id: plot.site_id,
			guild_id: plot.guild_id,
			name: plot.name,
			updated_at: plot.updated_at,
		}));
		const observations = app.obs.map(({ photo_blob, ...observation }) => observation);
		const data = {
			device_id: app.deviceId,
			plots,
			guilds: app.guilds.map((guild) => ({
				id: guild.id,
				name: guild.name,
				locationName: guild.locationName,
				climate: { ...guild.climate },
				preferPancs: guild.preferPancs,
				selectedPlantId: guild.selectedPlantId,
				mode: guild.mode,
				activeLayers: [...guild.activeLayers],
				slots: { ...guild.slots },
				notes: (guild.notes ?? []).map((note) => ({ id: note.id, created_at: note.created_at, text: note.text })),
				ratings: (guild.ratings ?? []).map((rating) => ({
					id: rating.id,
					created_at: rating.created_at,
					value: rating.value,
				})),
				plots: plots
					.filter((plot) => plot.guild_id === guild.id)
					.map((plot) => ({
						...plot,
						observations: observations.filter((observation) => observation.plot_id === plot.id),
					})),
				created_at: guild.created_at,
				updated_at: guild.updated_at,
			})),
			observations,
		};
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
		a.download = 'hdt-registros.json'; a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}
</script>

<div class="card">
	<h3>{app.online ? t('sync.online') : t('sync.offline')}</h3>
	<p>{#if pend.length}{@html t('sync.pending', { n: pend.length })}{:else}{t('sync.done')}{/if}</p>
	<button class="primary" disabled={!pend.length} onclick={send}>{t('sync.send')}</button>
	<p class="note">{msgKey ? t(msgKey) : ''}</p>
</div>
<div class="card">
	<h3>{t('sync.longTitle')}</h3>
	<p class="note">{t('sync.longText')}</p>
	<button class="ghost" onclick={exportJson}>{t('sync.export')}</button>
</div>
