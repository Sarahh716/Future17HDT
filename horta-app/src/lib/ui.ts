import type { Species } from './types';
import { i18n } from './i18n.svelte';
export const LAYER_ICON: Record<string, string> = { ground: '🌱', lower_mid: '🥬', mid: '🌿', canopy: '🌳' };
const SP_ICON: Record<string, string> = { Banana: '🍌', 'Açaí': '🌴', Cacau: '🍫', Mandioca: '🥔', Jaca: '🍈', Graviola: '🍈', 'Castanha-do-Brasil': '🌰', Jambu: '🌼', 'Ingá': '🫘', 'Feijão-guandu': '🫘' };
export const icon = (s: Species) => SP_ICON[s.common_name_pt] ?? LAYER_ICON[s.layer_id] ?? '🌱';
export function formatRange(min: number | null, max: number | null, unit: string, maxFractionDigits = 0, minFractionDigits = 0): string {
	if (min === null && max === null) return '—';
	const locale = i18n.lang === 'pt' ? 'pt-BR' : 'en-US';
	const format = (value: number) => new Intl.NumberFormat(locale, {
		minimumFractionDigits: minFractionDigits,
		maximumFractionDigits: maxFractionDigits
	}).format(value);
	const suffix = unit ? ` ${unit}` : '';
	if (min === null) return max === null ? '—' : `≤ ${format(max)}${suffix}`;
	if (max === null) return `≥ ${format(min)}${suffix}`;
	return `${format(min)}–${format(max)}${suffix}`;
}
// [id, emoji]; labels come from i18n (kind.<id>, role.<id>)
export const KINDS: [string, string][] = [['harvest', '🧺'], ['plant_problem', '⚠️'], ['survival', '🌱'], ['pest_disease', '🐛'], ['weather_event', '⛈️'], ['soil', '🟤'], ['note', '📝']];
export const RECORD_KINDS: [string, string][] = [['harvest', '🧺'], ['plant_problem', '⚠️']];
export const ROLES: [string, string][] = [['farmer', '🧑‍🌾'], ['technician', '🧑‍🔬'], ['manager', '📊'], ['educator', '🎓']];
export const evClass = (e: string) => (e === 'hypothesis' ? 'hyp' : e === 'data_gap' ? '' : 'ok');
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
export function speak(t: string) {
	if (!canSpeak()) return;
	speechSynthesis.cancel();
	const u = new SpeechSynthesisUtterance(t);
	u.lang = i18n.lang === 'pt' ? 'pt-BR' : 'en-US';
	speechSynthesis.speak(u);
}
